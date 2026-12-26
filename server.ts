import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  attendance,
  courses,
  dailyPractices,
  enrollments,
  exams,
  inquiries,
  liveClasses,
  modules,
  payments,
  practiceAttempts,
  resources,
  roles,
  submissions,
  users,
} from './src/db/schema.ts';
import { loadAppUser, requireAuth, requireRole, type AuthRequest } from './src/middleware/auth.ts';
import { isSafeHttpUrl } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || 'dhaneshviswanath@gmail.com').toLowerCase();

const app = express();
app.set('trust proxy', 1);

// Capture raw body for webhook HMAC verification while parsing JSON
app.use(
  express.json({
    limit: '2mb',
    verify: (req: express.Request & { rawBody?: Buffer }, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

// Helper to ensure role rows exist and fetch ID
async function getRoleId(roleName: string): Promise<number> {
  const existing = await db.select().from(roles).where(eq(roles.name, roleName)).limit(1);
  if (existing[0]) return existing[0].id;
  const inserted = await db
    .insert(roles)
    .values({ name: roleName, description: `${roleName} role` })
    .onConflictDoNothing()
    .returning();
  if (inserted[0]) return inserted[0].id;
  const retry = await db.select().from(roles).where(eq(roles.name, roleName)).limit(1);
  return retry[0].id;
}

// ---------------------------------------------------------------------------
// Public Routes
// ---------------------------------------------------------------------------

app.get('/api/public/overview', async (_req, res) => {
  try {
    const courseRows = await db
      .select()
      .from(courses)
      .where(eq(courses.isPublished, true))
      .orderBy(courses.sortOrder);

    const moduleRows = await db.select({ id: modules.id, courseId: modules.courseId, title: modules.title, levelCode: modules.levelCode }).from(modules);
    const resourceRows = await db
      .select({ id: resources.id, courseId: resources.courseId, resourceType: resources.resourceType })
      .from(resources);

    const enrichedCourses = courseRows.map((c) => ({
      ...c,
      moduleCount: moduleRows.filter((m) => m.courseId === c.id).length,
      resourceCount: resourceRows.filter((r) => r.courseId === c.id).length,
    }));

    const studentCountResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, 'student'));

    res.json({
      courses: enrichedCourses,
      studentCount: studentCountResult[0]?.count ?? 0,
      sampleModules: moduleRows.slice(0, 6),
    });
  } catch (error) {
    console.error('Error loading public overview:', error);
    res.status(500).json({ error: 'Unable to load courses right now. Please try again shortly.' });
  }
});

app.post('/api/public/inquiries', async (req, res) => {
  try {
    const { name, email, phone, levelInterest, message } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide your name and a valid email address.' });
      return;
    }
    if (typeof message !== 'string' || message.trim().length < 5) {
      res.status(400).json({ error: 'Please share a brief message about your French learning goals.' });
      return;
    }

    const [created] = await db
      .insert(inquiries)
      .values({
        name: name.trim().slice(0, 120),
        email: email.trim().toLowerCase().slice(0, 160),
        phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : '',
        levelInterest: typeof levelInterest === 'string' ? levelInterest.trim().slice(0, 80) : 'Beginner A1/A2',
        message: message.trim().slice(0, 1500),
      })
      .returning();

    res.status(201).json({ inquiry: created });
  } catch (error) {
    console.error('Failed to save inquiry:', error);
    res.status(500).json({ error: 'Failed to submit inquiry. Please try again.' });
  }
});

// ---------------------------------------------------------------------------
// Auth Sync & Profile
// ---------------------------------------------------------------------------

app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.firebaseUser!;
    const email = (firebaseUser.email || '').toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Authenticated account must include an email address.' });
      return;
    }

    const requestedRole = req.body?.requestedRole === 'teacher' ? 'teacher' : 'student';
    const providedName =
      typeof req.body?.fullName === 'string' && req.body.fullName.trim()
        ? req.body.fullName.trim().slice(0, 120)
        : firebaseUser.name || email.split('@')[0];

    const existingRows = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const isAdminEmail = email === ADMIN_EMAIL;

    let userRecord = existingRows[0];

    if (!userRecord) {
      // Check if an existing seeded/email user matches
      const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (byEmail[0]) {
        const finalRole = isAdminEmail ? 'admin' : byEmail[0].role;
        const roleId = await getRoleId(finalRole);
        const [updated] = await db
          .update(users)
          .set({
            uid: firebaseUser.uid,
            fullName: byEmail[0].fullName || providedName,
            avatarUrl: firebaseUser.picture || byEmail[0].avatarUrl,
            role: finalRole,
            roleId,
            status: isAdminEmail ? 'approved' : byEmail[0].status,
          })
          .where(eq(users.id, byEmail[0].id))
          .returning();
        userRecord = updated;
      } else {
        const assignedRole = isAdminEmail ? 'admin' : requestedRole;
        const assignedStatus = isAdminEmail
          ? 'approved'
          : assignedRole === 'teacher'
            ? 'pending'
            : 'approved';
        const roleId = await getRoleId(assignedRole);

        const [inserted] = await db
          .insert(users)
          .values({
            uid: firebaseUser.uid,
            email,
            fullName: providedName,
            avatarUrl: firebaseUser.picture || null,
            roleId,
            role: assignedRole,
            status: assignedStatus,
            batchName: assignedRole === 'student' ? 'Batch Alpha' : 'Unassigned',
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { email },
          })
          .returning();
        userRecord = inserted;
      }
    } else if (isAdminEmail && userRecord.role !== 'admin') {
      const adminRoleId = await getRoleId('admin');
      const [promoted] = await db
        .update(users)
        .set({ role: 'admin', roleId: adminRoleId, status: 'approved' })
        .where(eq(users.id, userRecord.id))
        .returning();
      userRecord = promoted;
    }

    const myEnrollments = await db
      .select({ courseId: enrollments.courseId })
      .from(enrollments)
      .where(and(eq(enrollments.userId, userRecord.id), eq(enrollments.status, 'active')));

    res.json({
      user: {
        ...userRecord,
        enrolledCourseIds: myEnrollments.map((e) => e.courseId),
      },
    });
  } catch (error) {
    console.error('Auth sync error:', error);
    res.status(500).json({ error: 'Unable to sync account profile right now.' });
  }
});

app.get('/api/me', requireAuth, loadAppUser, async (req: AuthRequest, res) => {
  try {
    const me = req.appUser!;
    const myEnrollments = await db
      .select({ courseId: enrollments.courseId })
      .from(enrollments)
      .where(and(eq(enrollments.userId, me.id), eq(enrollments.status, 'active')));
    res.json({
      user: {
        ...me,
        enrolledCourseIds: myEnrollments.map((e) => e.courseId),
      },
    });
  } catch (error) {
    console.error('Failed to load profile:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

// ---------------------------------------------------------------------------
// Student Learning Hub, Daily Practice, Exams & Protected Media
// ---------------------------------------------------------------------------

app.get('/api/student/dashboard', requireAuth, loadAppUser, async (req: AuthRequest, res) => {
  try {
    const me = req.appUser!;
    const isStaff = me.role === 'admin' || (me.role === 'teacher' && me.status === 'approved');

    const [
      allCourses,
      allModules,
      allResources,
      myEnrollments,
      allPractices,
      myAttempts,
      allExams,
      mySubmissions,
      allLiveClasses,
      myAttendance,
      myPayments,
    ] = await Promise.all([
      db.select().from(courses).orderBy(courses.sortOrder),
      db.select().from(modules).orderBy(modules.sortOrder),
      db.select().from(resources).orderBy(resources.id),
      db.select().from(enrollments).where(eq(enrollments.userId, me.id)),
      db.select().from(dailyPractices).orderBy(desc(dailyPractices.scheduledDate), desc(dailyPractices.id)),
      db.select().from(practiceAttempts).where(eq(practiceAttempts.userId, me.id)).orderBy(desc(practiceAttempts.completedAt)),
      db.select().from(exams).where(eq(exams.isPublished, true)).orderBy(exams.dueDate),
      db.select().from(submissions).where(eq(submissions.userId, me.id)).orderBy(desc(submissions.submittedAt)),
      db.select().from(liveClasses).orderBy(liveClasses.scheduledAt),
      db.select().from(attendance).where(eq(attendance.studentId, me.id)),
      db.select().from(payments).where(eq(payments.userId, me.id)).orderBy(desc(payments.createdAt)),
    ]);

    const enrolledIds = new Set(myEnrollments.filter((e) => e.status === 'active').map((e) => e.courseId));
    const courseMap = new Map(allCourses.map((c) => [c.id, c]));
    const moduleMap = new Map(allModules.map((m) => [m.id, m]));

    // Only expose protected URLs/bodies to enrolled students, staff, or preview lessons
    const safeResources = allResources.map((r) => {
      const unlocked = isStaff || r.isPreview || enrolledIds.has(r.courseId);
      return {
        id: r.id,
        moduleId: r.moduleId,
        courseId: r.courseId,
        title: r.title,
        resourceType: r.resourceType,
        levelCode: r.levelCode,
        durationMinutes: r.durationMinutes,
        isPreview: r.isPreview,
        unlocked,
        moduleTitle: moduleMap.get(r.moduleId)?.title ?? '',
        courseTitle: courseMap.get(r.courseId)?.title ?? '',
      };
    });

    const enrichedEnrollments = myEnrollments.map((e) => ({
      ...e,
      courseTitle: courseMap.get(e.courseId)?.title ?? 'French Course',
      levelCode: courseMap.get(e.courseId)?.levelCode ?? '',
      imageUrl: courseMap.get(e.courseId)?.imageUrl ?? '',
    }));

    const enrichedPractices = allPractices.map((p) => {
      const attempts = myAttempts.filter((a) => a.practiceId === p.id);
      const best = attempts.reduce((acc, cur) => (cur.score > acc ? cur.score : acc), 0);
      return {
        ...p,
        attemptCount: attempts.length,
        bestScore: attempts.length ? best : undefined,
        totalQuestions: p.questionsJson.length,
      };
    });

    // Aggregate missed vocabulary for spaced repetition resurfacing
    const missedVocabMap = new Map<string, { term: string; meaning: string; count: number }>();
    for (const attempt of myAttempts) {
      for (const word of attempt.wrongWordsJson ?? []) {
        const key = word.term.toLowerCase();
        const existing = missedVocabMap.get(key);
        if (existing) existing.count += 1;
        else missedVocabMap.set(key, { term: word.term, meaning: word.meaning, count: 1 });
      }
    }

    const enrichedExams = allExams.map((ex) => ({
      ...ex,
      courseTitle: courseMap.get(ex.courseId)?.title ?? '',
    }));

    const examMap = new Map(allExams.map((ex) => [ex.id, ex]));
    const enrichedSubmissions = mySubmissions.map((s) => ({
      ...s,
      examTitle: examMap.get(s.examId)?.title ?? '',
      examLevel: examMap.get(s.examId)?.levelCode ?? '',
      maxScore: examMap.get(s.examId)?.maxScore ?? 100,
    }));

    const teacherRows = await db
      .select({ id: users.id, fullName: users.fullName })
      .from(users)
      .where(inArray(users.role, ['admin', 'teacher']));
    const teacherMap = new Map(teacherRows.map((t) => [t.id, t.fullName]));
    const attMap = new Map(myAttendance.map((a) => [a.liveClassId, a.status]));

    const enrichedClasses = allLiveClasses.map((lc) => ({
      ...lc,
      courseTitle: courseMap.get(lc.courseId)?.title ?? '',
      teacherName: lc.teacherId ? teacherMap.get(lc.teacherId) ?? 'Instructor' : 'Instructor',
      myAttendanceStatus: attMap.get(lc.id) ?? null,
    }));

    const enrichedPayments = myPayments.map((p) => ({
      ...p,
      courseTitle: courseMap.get(p.courseId)?.title ?? 'French Course',
      userName: me.fullName,
      userEmail: me.email,
    }));

    res.json({
      courses: allCourses,
      modules: allModules,
      resources: safeResources,
      enrollments: enrichedEnrollments,
      dailyPractices: enrichedPractices,
      missedVocabulary: Array.from(missedVocabMap.values()),
      exams: enrichedExams,
      submissions: enrichedSubmissions,
      liveClasses: enrichedClasses,
      payments: enrichedPayments,
    });
  } catch (error) {
    console.error('Failed to load student dashboard:', error);
    res.status(500).json({ error: 'Unable to load dashboard data.' });
  }
});

// Protected media access endpoint
app.get('/api/resources/:id/access', requireAuth, loadAppUser, async (req: AuthRequest, res) => {
  try {
    const resourceId = Number(req.params.id);
    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      res.status(400).json({ error: 'Invalid resource ID.' });
      return;
    }

    const found = await db.select().from(resources).where(eq(resources.id, resourceId)).limit(1);
    const resource = found[0];
    if (!resource) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }

    const me = req.appUser!;
    const isStaff = me.role === 'admin' || (me.role === 'teacher' && me.status === 'approved');
    if (!isStaff && !resource.isPreview) {
      const enrolled = await db
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.userId, me.id),
            eq(enrollments.courseId, resource.courseId),
            eq(enrollments.status, 'active'),
          ),
        )
        .limit(1);

      if (!enrolled[0]) {
        res.status(403).json({ error: 'Enroll in this course to unlock this lesson material.' });
        return;
      }
    }

    res.json({ resource });
  } catch (error) {
    console.error('Protected resource error:', error);
    res.status(500).json({ error: 'Unable to access resource.' });
  }
});

app.patch('/api/student/progress', requireAuth, loadAppUser, async (req: AuthRequest, res) => {
  try {
    const { courseId, resourceId } = req.body ?? {};
    const cId = Number(courseId);
    const rId = Number(resourceId);
    if (!Number.isInteger(cId) || !Number.isInteger(rId)) {
      res.status(400).json({ error: 'Invalid course or resource identifier.' });
      return;
    }

    const enrollmentRows = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, req.appUser!.id), eq(enrollments.courseId, cId)))
      .limit(1);

    if (!enrollmentRows[0]) {
      res.status(404).json({ error: 'Enrollment not found for this course.' });
      return;
    }

    const courseResources = await db
      .select({ id: resources.id })
      .from(resources)
      .where(eq(resources.courseId, cId));

    const completedSet = new Set(enrollmentRows[0].completedResourceIds ?? []);
    if (completedSet.has(rId)) completedSet.delete(rId);
    else completedSet.add(rId);

    const completedList = Array.from(completedSet);
    const pct = courseResources.length
      ? Math.min(100, Math.round((completedList.length / courseResources.length) * 100))
      : 0;

    const [updated] = await db
      .update(enrollments)
      .set({ completedResourceIds: completedList, progressPercent: pct })
      .where(eq(enrollments.id, enrollmentRows[0].id))
      .returning();

    res.json({ enrollment: updated });
  } catch (error) {
    console.error('Progress update error:', error);
    res.status(500).json({ error: 'Unable to update course progress.' });
  }
});

app.post('/api/student/daily-practice/:id/submit', requireAuth, loadAppUser, async (req: AuthRequest, res) => {
  try {
    const practiceId = Number(req.params.id);
    if (!Number.isInteger(practiceId) || practiceId <= 0) {
      res.status(400).json({ error: 'Invalid practice session ID.' });
      return;
    }

    const found = await db
      .select()
      .from(dailyPractices)
      .where(eq(dailyPractices.id, practiceId))
      .limit(1);
    const practice = found[0];
    if (!practice) {
      res.status(404).json({ error: 'Daily practice session not found.' });
      return;
    }

    const answers = (req.body?.answers ?? {}) as Record<string, string>;
    let score = 0;
    const wrongWords: Array<{ term: string; meaning: string }> = [];
    const feedback = practice.questionsJson.map((q) => {
      const userAnswer = String(answers[q.id] ?? '').trim();
      const expected = q.answer.trim();
      const isCorrect =
        practice.practiceType === 'flashcards'
          ? userAnswer.toLowerCase() === 'knew' || userAnswer.toLowerCase() === expected.toLowerCase()
          : userAnswer.toLowerCase() === expected.toLowerCase();

      if (isCorrect) {
        score += 1;
      } else {
        wrongWords.push({
          term: q.frenchTerm || q.answer,
          meaning: q.englishMeaning || q.prompt,
        });
      }
      return { id: q.id, isCorrect, expected, userAnswer };
    });

    const total = practice.questionsJson.length || 1;
    const [attempt] = await db
      .insert(practiceAttempts)
      .values({
        practiceId,
        userId: req.appUser!.id,
        score,
        total,
        answersJson: answers,
        wrongWordsJson: wrongWords,
      })
      .returning();

    // Update daily streak
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const me = req.appUser!;
    let newStreak = me.streakCount;
    if (me.lastPracticeDate === today) {
      newStreak = Math.max(me.streakCount, 1);
    } else if (me.lastPracticeDate === yesterday) {
      newStreak = me.streakCount + 1;
    } else {
      newStreak = 1;
    }

    await db
      .update(users)
      .set({ streakCount: newStreak, lastPracticeDate: today })
      .where(eq(users.id, me.id));

    res.json({ attempt, feedback, score, total, streakCount: newStreak, wrongWords });
  } catch (error) {
    console.error('Daily practice submit error:', error);
    res.status(500).json({ error: 'Unable to submit practice answers.' });
  }
});

app.post('/api/student/exams/:id/submit', requireAuth, loadAppUser, async (req: AuthRequest, res) => {
  try {
    const examId = Number(req.params.id);
    const answersText = typeof req.body?.answersText === 'string' ? req.body.answersText.trim() : '';
    const audioNoteLabel =
      typeof req.body?.audioNoteLabel === 'string' && req.body.audioNoteLabel.trim()
        ? req.body.audioNoteLabel.trim().slice(0, 160)
        : null;

    if (!Number.isInteger(examId) || examId <= 0) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    if (answersText.length < 5) {
      res.status(400).json({ error: 'Please write your exam response before submitting.' });
      return;
    }

    const foundExam = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
    if (!foundExam[0]) {
      res.status(404).json({ error: 'Exam not found.' });
      return;
    }

    const [created] = await db
      .insert(submissions)
      .values({
        examId,
        userId: req.appUser!.id,
        answersText: answersText.slice(0, 8000),
        audioNoteLabel,
        status: 'submitted',
      })
      .returning();

    res.status(201).json({ submission: created });
  } catch (error) {
    console.error('Exam submission error:', error);
    res.status(500).json({ error: 'Failed to submit exam response.' });
  }
});

// ---------------------------------------------------------------------------
// Checkout & Payment Webhooks (Stripe / Razorpay)
// ---------------------------------------------------------------------------

app.post('/api/checkout/complete', requireAuth, loadAppUser, async (req: AuthRequest, res) => {
  try {
    const { courseId, planType, paymentMethod, provider } = req.body ?? {};
    const cId = Number(courseId);
    if (!Number.isInteger(cId) || cId <= 0) {
      res.status(400).json({ error: 'Please select a valid course.' });
      return;
    }
    const validPlan = planType === 'full_course' ? 'full_course' : 'monthly';
    const validMethod = paymentMethod === 'upi' ? 'upi' : 'card';
    const validProvider = provider === 'razorpay' ? 'razorpay' : 'stripe';

    const courseRows = await db.select().from(courses).where(eq(courses.id, cId)).limit(1);
    const course = courseRows[0];
    if (!course) {
      res.status(404).json({ error: 'Selected course does not exist.' });
      return;
    }

    const amountCents =
      validPlan === 'full_course' ? course.priceCourseCents : course.priceMonthlyCents;
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const invoiceNumber = `FG-${new Date().getFullYear()}-${suffix}`;
    const providerRef = `${validProvider === 'razorpay' ? 'pay_rzp' : 'pi_str'}_${crypto
      .randomBytes(4)
      .toString('hex')}`;

    const [payment] = await db
      .insert(payments)
      .values({
        userId: req.appUser!.id,
        courseId: course.id,
        amountCents,
        currency: course.currency,
        paymentMethod: validMethod,
        provider: validProvider,
        providerRef,
        planType: validPlan,
        status: 'paid',
        invoiceNumber,
      })
      .returning();

    const expiresAt =
      validPlan === 'monthly'
        ? new Date(Date.now() + 31 * 86400000)
        : new Date(Date.now() + 365 * 86400000);

    await db
      .insert(enrollments)
      .values({
        userId: req.appUser!.id,
        courseId: course.id,
        planType: validPlan,
        status: 'active',
        progressPercent: 0,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: [enrollments.userId, enrollments.courseId],
        set: { planType: validPlan, status: 'active', expiresAt },
      });

    res.status(201).json({
      payment: {
        ...payment,
        courseTitle: course.title,
        userName: req.appUser!.fullName,
        userEmail: req.appUser!.email,
      },
      unlockedCourseId: course.id,
    });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ error: 'Unable to complete payment. Please try again.' });
  }
});

// Stripe Webhook endpoint with HMAC signature verification when configured
app.post('/api/webhooks/stripe', (req: express.Request & { rawBody?: Buffer }, res) => {
  const secret = process.env['STRIPE_WEBHOOK_SECRET'];
  if (!secret) {
    res.status(503).json({ error: 'Stripe webhook secret not configured.' });
    return;
  }
  const signature = req.headers['stripe-signature'];
  if (typeof signature !== 'string' || !req.rawBody) {
    res.status(400).json({ error: 'Missing Stripe signature.' });
    return;
  }
  const parts = Object.fromEntries(signature.split(',').map((p) => p.split('=')));
  const payload = `${parts.t}.${req.rawBody.toString('utf8')}`;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  if (
    !parts.v1 ||
    expected.length !== parts.v1.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1))
  ) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }
  res.json({ received: true });
});

// Razorpay Webhook endpoint with HMAC signature verification when configured
app.post('/api/webhooks/razorpay', (req: express.Request & { rawBody?: Buffer }, res) => {
  const secret = process.env['RAZORPAY_WEBHOOK_SECRET'];
  if (!secret) {
    res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
    return;
  }
  const signature = req.headers['x-razorpay-signature'];
  if (typeof signature !== 'string' || !req.rawBody) {
    res.status(400).json({ error: 'Missing Razorpay signature.' });
    return;
  }
  const expected = crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
  if (
    expected.length !== signature.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  ) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }
  res.json({ received: true });
});

// ---------------------------------------------------------------------------
// Admin & Teacher Dashboard Routes
// ---------------------------------------------------------------------------

app.get(
  '/api/admin/overview',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (_req: AuthRequest, res) => {
    try {
      const [
        allUsers,
        allCourses,
        allModules,
        allResources,
        allPractices,
        allExams,
        allSubmissions,
        allPayments,
        allClasses,
        allInquiries,
      ] = await Promise.all([
        db.select().from(users).orderBy(desc(users.createdAt)),
        db.select().from(courses).orderBy(courses.sortOrder),
        db.select().from(modules).orderBy(modules.courseId, modules.sortOrder),
        db.select().from(resources).orderBy(desc(resources.createdAt)),
        db.select().from(dailyPractices).orderBy(desc(dailyPractices.scheduledDate), desc(dailyPractices.id)),
        db.select().from(exams).orderBy(desc(exams.createdAt)),
        db.select().from(submissions).orderBy(desc(submissions.submittedAt)),
        db.select().from(payments).orderBy(desc(payments.createdAt)),
        db.select().from(liveClasses).orderBy(liveClasses.scheduledAt),
        db.select().from(inquiries).orderBy(desc(inquiries.createdAt)),
      ]);

      const userMap = new Map(allUsers.map((u) => [u.id, u]));
      const courseMap = new Map(allCourses.map((c) => [c.id, c]));
      const moduleMap = new Map(allModules.map((m) => [m.id, m]));
      const examMap = new Map(allExams.map((e) => [e.id, e]));

      const totalRevenueCents = allPayments
        .filter((p) => p.status === 'paid')
        .reduce((sum, p) => sum + p.amountCents, 0);

      const pendingTeachers = allUsers.filter((u) => u.role === 'teacher' && u.status === 'pending');
      const totalStudents = allUsers.filter((u) => u.role === 'student').length;
      const activeSubscriptions = allPayments.filter(
        (p) => p.status === 'paid' && p.planType === 'monthly',
      ).length;
      const pendingInvoices = allPayments.filter((p) => p.status !== 'paid').length;

      // Monthly revenue breakdown by course for chart
      const revenueByCourse = allCourses.map((c) => ({
        name: c.levelCode,
        revenue:
          allPayments
            .filter((p) => p.courseId === c.id && p.status === 'paid')
            .reduce((sum, p) => sum + p.amountCents, 0) / 100,
      }));

      res.json({
        stats: {
          totalRevenueCents,
          totalStudents,
          pendingTeachersCount: pendingTeachers.length,
          activeSubscriptions,
          pendingInvoices,
          ungradedSubmissions: allSubmissions.filter((s) => s.status === 'submitted').length,
        },
        revenueByCourse,
        users: allUsers,
        courses: allCourses,
        modules: allModules.map((m) => ({ ...m, courseTitle: courseMap.get(m.courseId)?.title ?? '' })),
        resources: allResources.map((r) => ({
          ...r,
          moduleTitle: moduleMap.get(r.moduleId)?.title ?? '',
          courseTitle: courseMap.get(r.courseId)?.title ?? '',
        })),
        dailyPractices: allPractices,
        exams: allExams.map((ex) => ({ ...ex, courseTitle: courseMap.get(ex.courseId)?.title ?? '' })),
        submissions: allSubmissions.map((s) => ({
          ...s,
          examTitle: examMap.get(s.examId)?.title ?? '',
          examLevel: examMap.get(s.examId)?.levelCode ?? '',
          maxScore: examMap.get(s.examId)?.maxScore ?? 100,
          studentName: userMap.get(s.userId)?.fullName ?? 'Student',
          studentEmail: userMap.get(s.userId)?.email ?? '',
        })),
        payments: allPayments.map((p) => ({
          ...p,
          userName: userMap.get(p.userId)?.fullName ?? 'Student',
          userEmail: userMap.get(p.userId)?.email ?? '',
          courseTitle: courseMap.get(p.courseId)?.title ?? '',
        })),
        liveClasses: allClasses.map((lc) => ({
          ...lc,
          courseTitle: courseMap.get(lc.courseId)?.title ?? '',
          teacherName: lc.teacherId ? userMap.get(lc.teacherId)?.fullName ?? 'Instructor' : 'Instructor',
        })),
        inquiries: allInquiries,
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({ error: 'Unable to load management dashboard.' });
    }
  },
);

app.patch(
  '/api/admin/users/:id/status',
  requireAuth,
  loadAppUser,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const targetId = Number(req.params.id);
      if (!Number.isInteger(targetId) || targetId <= 0) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      const updates: { status?: string; batchName?: string } = {};
      if (['approved', 'pending', 'rejected'].includes(req.body?.status)) {
        updates.status = req.body.status;
      }
      if (typeof req.body?.batchName === 'string' && req.body.batchName.trim()) {
        updates.batchName = req.body.batchName.trim().slice(0, 60);
      }

      if (!Object.keys(updates).length) {
        res.status(400).json({ error: 'No valid update fields supplied.' });
        return;
      }

      const [updated] = await db.update(users).set(updates).where(eq(users.id, targetId)).returning();
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user: updated });
    } catch (error) {
      console.error('Failed to update user status:', error);
      res.status(500).json({ error: 'Unable to update user.' });
    }
  },
);

app.post(
  '/api/admin/modules',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    try {
      const { courseId, title, levelCode, description } = req.body ?? {};
      const cId = Number(courseId);
      if (!Number.isInteger(cId) || typeof title !== 'string' || !title.trim()) {
        res.status(400).json({ error: 'Course and module title are required.' });
        return;
      }
      const [created] = await db
        .insert(modules)
        .values({
          courseId: cId,
          title: title.trim().slice(0, 140),
          levelCode: typeof levelCode === 'string' ? levelCode.slice(0, 12) : 'A1',
          description: typeof description === 'string' ? description.trim().slice(0, 600) : '',
        })
        .returning();
      res.status(201).json({ module: created });
    } catch (error) {
      console.error('Create module error:', error);
      res.status(500).json({ error: 'Failed to create module.' });
    }
  },
);

app.post(
  '/api/admin/resources',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    try {
      const {
        moduleId,
        courseId,
        title,
        resourceType,
        levelCode,
        contentUrl,
        contentBody,
        durationMinutes,
        isPreview,
      } = req.body ?? {};

      const mId = Number(moduleId);
      const cId = Number(courseId);
      if (!Number.isInteger(mId) || !Number.isInteger(cId) || typeof title !== 'string' || !title.trim()) {
        res.status(400).json({ error: 'Module, course, and resource title are required.' });
        return;
      }
      const safeType = ['pdf', 'video', 'notes', 'audio'].includes(resourceType) ? resourceType : 'notes';
      const urlString =
        typeof contentUrl === 'string' && contentUrl.trim()
          ? contentUrl.trim()
          : 'https://frenchguru.edu/protected/study-material';

      if (!isSafeHttpUrl(urlString)) {
        res.status(400).json({ error: 'Resource URL must begin with http:// or https://.' });
        return;
      }

      const [created] = await db
        .insert(resources)
        .values({
          moduleId: mId,
          courseId: cId,
          title: title.trim().slice(0, 160),
          resourceType: safeType,
          levelCode: typeof levelCode === 'string' ? levelCode.slice(0, 12) : 'A1',
          contentUrl: urlString.slice(0, 500),
          contentBody: typeof contentBody === 'string' ? contentBody.trim().slice(0, 5000) : '',
          durationMinutes: Math.max(1, Math.min(300, Number(durationMinutes) || 15)),
          isPreview: Boolean(isPreview),
          uploadedBy: req.appUser!.id,
        })
        .returning();

      res.status(201).json({ resource: created });
    } catch (error) {
      console.error('Create resource error:', error);
      res.status(500).json({ error: 'Failed to save resource.' });
    }
  },
);

app.delete(
  '/api/admin/resources/:id',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid resource ID.' });
        return;
      }
      await db.delete(resources).where(eq(resources.id, id));
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete resource error:', error);
      res.status(500).json({ error: 'Failed to delete resource.' });
    }
  },
);

app.post(
  '/api/admin/daily-practice',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    try {
      const { title, levelCode, practiceType, scheduledDate, description, questions } = req.body ?? {};
      if (typeof title !== 'string' || !title.trim() || !Array.isArray(questions) || !questions.length) {
        res.status(400).json({ error: 'Title and at least one practice question are required.' });
        return;
      }
      const safeType = ['flashcards', 'fill_blank', 'quiz'].includes(practiceType) ? practiceType : 'quiz';
      const [created] = await db
        .insert(dailyPractices)
        .values({
          title: title.trim().slice(0, 140),
          levelCode: typeof levelCode === 'string' ? levelCode.slice(0, 10) : 'A1',
          practiceType: safeType,
          scheduledDate:
            typeof scheduledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)
              ? scheduledDate
              : new Date().toISOString().slice(0, 10),
          description: typeof description === 'string' ? description.trim().slice(0, 400) : '',
          questionsJson: questions.slice(0, 20),
          createdBy: req.appUser!.id,
        })
        .returning();

      res.status(201).json({ practice: created });
    } catch (error) {
      console.error('Create daily practice error:', error);
      res.status(500).json({ error: 'Failed to create daily practice.' });
    }
  },
);

app.delete(
  '/api/admin/daily-practice/:id',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid practice ID.' });
        return;
      }
      await db.delete(dailyPractices).where(eq(dailyPractices.id, id));
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete daily practice error:', error);
      res.status(500).json({ error: 'Failed to delete practice session.' });
    }
  },
);

app.post(
  '/api/admin/exams',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    try {
      const { courseId, title, levelCode, description, dueDate, maxScore } = req.body ?? {};
      const cId = Number(courseId);
      if (!Number.isInteger(cId) || typeof title !== 'string' || !title.trim()) {
        res.status(400).json({ error: 'Course and exam title are required.' });
        return;
      }
      const [created] = await db
        .insert(exams)
        .values({
          courseId: cId,
          title: title.trim().slice(0, 160),
          levelCode: typeof levelCode === 'string' ? levelCode.slice(0, 12) : 'A1',
          description: typeof description === 'string' ? description.trim().slice(0, 800) : '',
          dueDate:
            typeof dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
              ? dueDate
              : new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
          maxScore: Math.max(10, Math.min(200, Number(maxScore) || 100)),
          questionsJson: [
            {
              id: 'task-1',
              prompt: typeof description === 'string' ? description.trim() : title.trim(),
              type: 'written',
              points: Math.max(10, Math.min(200, Number(maxScore) || 100)),
            },
          ],
          createdBy: req.appUser!.id,
        })
        .returning();
      res.status(201).json({ exam: created });
    } catch (error) {
      console.error('Create exam error:', error);
      res.status(500).json({ error: 'Failed to create exam.' });
    }
  },
);

app.patch(
  '/api/admin/submissions/:id/grade',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const score = Number(req.body?.score);
      const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback.trim().slice(0, 2000) : '';
      if (!Number.isInteger(id) || !Number.isFinite(score) || score < 0 || score > 200) {
        res.status(400).json({ error: 'Provide a valid numeric score.' });
        return;
      }

      const [updated] = await db
        .update(submissions)
        .set({ score: Math.round(score), feedback, status: 'graded', gradedAt: new Date() })
        .where(eq(submissions.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      res.json({ submission: updated });
    } catch (error) {
      console.error('Grade submission error:', error);
      res.status(500).json({ error: 'Failed to publish grade.' });
    }
  },
);

app.post(
  '/api/admin/live-classes',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    try {
      const { courseId, title, levelCode, scheduledAt, durationMinutes, meetingUrl, batchName } =
        req.body ?? {};
      const cId = Number(courseId);
      if (!Number.isInteger(cId) || typeof title !== 'string' || !title.trim()) {
        res.status(400).json({ error: 'Course and session title are required.' });
        return;
      }
      const urlString = typeof meetingUrl === 'string' ? meetingUrl.trim() : '';
      if (!isSafeHttpUrl(urlString)) {
        res.status(400).json({ error: 'Meeting link must be a valid https:// Zoom or Google Meet URL.' });
        return;
      }
      const when = scheduledAt ? new Date(scheduledAt) : new Date(Date.now() + 86400000);
      if (Number.isNaN(when.getTime())) {
        res.status(400).json({ error: 'Invalid schedule date.' });
        return;
      }

      const [created] = await db
        .insert(liveClasses)
        .values({
          courseId: cId,
          teacherId: req.appUser!.id,
          title: title.trim().slice(0, 140),
          levelCode: typeof levelCode === 'string' ? levelCode.slice(0, 12) : 'A1',
          scheduledAt: when,
          durationMinutes: Math.max(15, Math.min(240, Number(durationMinutes) || 60)),
          meetingUrl: urlString.slice(0, 400),
          batchName: typeof batchName === 'string' && batchName.trim() ? batchName.trim().slice(0, 60) : 'Batch Alpha',
        })
        .returning();

      res.status(201).json({ liveClass: created });
    } catch (error) {
      console.error('Create live class error:', error);
      res.status(500).json({ error: 'Failed to schedule live class.' });
    }
  },
);

app.post(
  '/api/admin/attendance',
  requireAuth,
  loadAppUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    try {
      const { liveClassId, studentId, status } = req.body ?? {};
      const lcId = Number(liveClassId);
      const sId = Number(studentId);
      const safeStatus = ['present', 'absent', 'late'].includes(status) ? status : 'present';
      if (!Number.isInteger(lcId) || !Number.isInteger(sId)) {
        res.status(400).json({ error: 'Valid class and student IDs are required.' });
        return;
      }
      const [record] = await db
        .insert(attendance)
        .values({ liveClassId: lcId, studentId: sId, status: safeStatus })
        .onConflictDoUpdate({
          target: [attendance.liveClassId, attendance.studentId],
          set: { status: safeStatus, markedAt: new Date() },
        })
        .returning();
      res.json({ attendance: record });
    } catch (error) {
      console.error('Mark attendance error:', error);
      res.status(500).json({ error: 'Failed to save attendance.' });
    }
  },
);

// ---------------------------------------------------------------------------
// Frontend Serving (Vite dev middleware or static dist)
// ---------------------------------------------------------------------------

async function startServer() {
  const port = Number(process.env['PORT']) || 3000;

  if (process.env['NODE_ENV'] === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`French Guru server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
