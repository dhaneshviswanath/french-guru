import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(), // 'admin' | 'teacher' | 'student'
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  avatarUrl: text('avatar_url'),
  roleId: integer('role_id')
    .references(() => roles.id)
    .notNull(),
  role: text('role').notNull().default('student'), // 'admin' | 'teacher' | 'student'
  status: text('status').notNull().default('approved'), // 'approved' | 'pending' | 'rejected'
  batchName: text('batch_name').default('Unassigned'),
  phone: text('phone'),
  streakCount: integer('streak_count').notNull().default(0),
  lastPracticeDate: text('last_practice_date'), // YYYY-MM-DD
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const courses = pgTable('courses', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  levelCode: text('level_code').notNull(), // 'A1/A2' | 'B1/B2' | 'DELF/DALF'
  tierLabel: text('tier_label').notNull(),
  description: text('description').notNull(),
  syllabusSummary: text('syllabus_summary').notNull(),
  priceMonthlyCents: integer('price_monthly_cents').notNull(),
  priceCourseCents: integer('price_course_cents').notNull(),
  currency: text('currency').notNull().default('USD'),
  durationWeeks: integer('duration_weeks').notNull().default(12),
  featuresJson: jsonb('features_json').$type<string[]>().notNull().default([]),
  imageUrl: text('image_url').notNull(),
  isPublished: boolean('is_published').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const modules = pgTable('modules', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  levelCode: text('level_code').notNull(), // 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  description: text('description').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const resources = pgTable('resources', {
  id: serial('id').primaryKey(),
  moduleId: integer('module_id')
    .references(() => modules.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: integer('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  resourceType: text('resource_type').notNull(), // 'pdf' | 'video' | 'notes' | 'audio'
  levelCode: text('level_code').notNull(),
  contentUrl: text('content_url').notNull(),
  contentBody: text('content_body').notNull().default(''),
  durationMinutes: integer('duration_minutes').notNull().default(15),
  isPreview: boolean('is_preview').notNull().default(false),
  uploadedBy: integer('uploaded_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const enrollments = pgTable(
  'enrollments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    planType: text('plan_type').notNull().default('monthly'), // 'monthly' | 'full_course'
    status: text('status').notNull().default('active'), // 'active' | 'expired'
    progressPercent: integer('progress_percent').notNull().default(0),
    completedResourceIds: jsonb('completed_resource_ids').$type<number[]>().notNull().default([]),
    enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at'),
  },
  (table) => [uniqueIndex('enrollments_user_course_idx').on(table.userId, table.courseId)],
);

export interface PracticeQuestion {
  id: string;
  prompt: string;
  frenchTerm?: string;
  englishMeaning?: string;
  options?: string[];
  answer: string;
  hint?: string;
}

export const dailyPractices = pgTable('daily_practices', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  levelCode: text('level_code').notNull(), // 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  practiceType: text('practice_type').notNull(), // 'flashcards' | 'fill_blank' | 'quiz'
  scheduledDate: text('scheduled_date').notNull(), // YYYY-MM-DD
  description: text('description').notNull().default(''),
  questionsJson: jsonb('questions_json').$type<PracticeQuestion[]>().notNull().default([]),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const practiceAttempts = pgTable('practice_attempts', {
  id: serial('id').primaryKey(),
  practiceId: integer('practice_id')
    .references(() => dailyPractices.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  score: integer('score').notNull(),
  total: integer('total').notNull(),
  answersJson: jsonb('answers_json').$type<Record<string, string>>().notNull().default({}),
  wrongWordsJson: jsonb('wrong_words_json').$type<Array<{ term: string; meaning: string }>>().notNull().default([]),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});

export interface ExamQuestion {
  id: string;
  prompt: string;
  type: 'mcq' | 'written' | 'speaking';
  options?: string[];
  answer?: string;
  points: number;
}

export const exams = pgTable('exams', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  levelCode: text('level_code').notNull(),
  description: text('description').notNull(),
  dueDate: text('due_date').notNull(), // YYYY-MM-DD
  maxScore: integer('max_score').notNull().default(100),
  questionsJson: jsonb('questions_json').$type<ExamQuestion[]>().notNull().default([]),
  isPublished: boolean('is_published').notNull().default(true),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const submissions = pgTable('submissions', {
  id: serial('id').primaryKey(),
  examId: integer('exam_id')
    .references(() => exams.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  answersText: text('answers_text').notNull(),
  audioNoteLabel: text('audio_note_label'),
  score: integer('score'),
  feedback: text('feedback'),
  status: text('status').notNull().default('submitted'), // 'submitted' | 'graded'
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  gradedAt: timestamp('graded_at'),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: integer('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  amountCents: integer('amount_cents').notNull(),
  currency: text('currency').notNull().default('USD'),
  paymentMethod: text('payment_method').notNull(), // 'card' | 'upi'
  provider: text('provider').notNull(), // 'stripe' | 'razorpay'
  providerRef: text('provider_ref').notNull(),
  planType: text('plan_type').notNull(), // 'monthly' | 'full_course'
  status: text('status').notNull().default('paid'), // 'paid' | 'pending' | 'failed'
  invoiceNumber: text('invoice_number').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const liveClasses = pgTable('live_classes', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  teacherId: integer('teacher_id').references(() => users.id),
  title: text('title').notNull(),
  levelCode: text('level_code').notNull(),
  scheduledAt: timestamp('scheduled_at').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(60),
  meetingUrl: text('meeting_url').notNull(),
  batchName: text('batch_name').notNull().default('Batch Alpha'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendance = pgTable(
  'attendance',
  {
    id: serial('id').primaryKey(),
    liveClassId: integer('live_class_id')
      .references(() => liveClasses.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('present'), // 'present' | 'absent' | 'late'
    markedAt: timestamp('marked_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('attendance_class_student_idx').on(table.liveClassId, table.studentId)],
);

export const inquiries = pgTable('inquiries', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').default(''),
  levelInterest: text('level_interest').notNull().default('Beginner A1/A2'),
  message: text('message').notNull(),
  status: text('status').notNull().default('new'), // 'new' | 'contacted'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rolesRelations = relations(roles, ({ many }) => ({
  users: many(users),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  roleRecord: one(roles, {
    fields: [users.roleId],
    references: [roles.id],
  }),
  enrollments: many(enrollments),
  submissions: many(submissions),
  payments: many(payments),
}));

export const coursesRelations = relations(courses, ({ many }) => ({
  modules: many(modules),
  resources: many(resources),
  exams: many(exams),
  enrollments: many(enrollments),
  liveClasses: many(liveClasses),
}));

export const modulesRelations = relations(modules, ({ one, many }) => ({
  course: one(courses, {
    fields: [modules.courseId],
    references: [courses.id],
  }),
  resources: many(resources),
}));
