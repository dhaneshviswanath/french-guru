export type UserRole = 'admin' | 'teacher' | 'student';
export type ApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roleId: number;
  role: UserRole;
  status: ApprovalStatus;
  batchName: string | null;
  streakCount: number;
  lastPracticeDate: string | null;
  createdAt?: string;
  enrolledCourseIds?: number[];
}

export interface CourseItem {
  id: number;
  slug: string;
  title: string;
  levelCode: string;
  tierLabel: string;
  description: string;
  syllabusSummary: string;
  priceMonthlyCents: number;
  priceCourseCents: number;
  currency: string;
  durationWeeks: number;
  featuresJson: string[];
  imageUrl: string;
  isPublished: boolean;
  sortOrder: number;
  moduleCount?: number;
  resourceCount?: number;
}

export interface ModuleItem {
  id: number;
  courseId: number;
  title: string;
  levelCode: string;
  description: string;
  sortOrder: number;
  courseTitle?: string;
}

export interface ResourceItem {
  id: number;
  moduleId: number;
  courseId: number;
  title: string;
  resourceType: 'pdf' | 'video' | 'notes' | 'audio';
  levelCode: string;
  contentUrl?: string;
  contentBody?: string;
  durationMinutes: number;
  isPreview: boolean;
  unlocked?: boolean;
  moduleTitle?: string;
  courseTitle?: string;
  createdAt?: string;
}

export interface PracticeQuestion {
  id: string;
  prompt: string;
  frenchTerm?: string;
  englishMeaning?: string;
  options?: string[];
  answer: string;
  hint?: string;
}

export interface DailyPracticeItem {
  id: number;
  title: string;
  levelCode: string;
  practiceType: 'flashcards' | 'fill_blank' | 'quiz';
  scheduledDate: string;
  description: string;
  questionsJson: PracticeQuestion[];
  attemptCount?: number;
  bestScore?: number;
  totalQuestions?: number;
}

export interface ExamQuestion {
  id: string;
  prompt: string;
  type: 'mcq' | 'written' | 'speaking';
  options?: string[];
  answer?: string;
  points: number;
}

export interface ExamItem {
  id: number;
  courseId: number;
  courseTitle?: string;
  title: string;
  levelCode: string;
  description: string;
  dueDate: string;
  maxScore: number;
  questionsJson: ExamQuestion[];
  isPublished: boolean;
}

export interface SubmissionItem {
  id: number;
  examId: number;
  examTitle?: string;
  examLevel?: string;
  maxScore?: number;
  userId: number;
  studentName?: string;
  studentEmail?: string;
  answersText: string;
  audioNoteLabel?: string | null;
  score: number | null;
  feedback: string | null;
  status: 'submitted' | 'graded';
  submittedAt: string;
  gradedAt: string | null;
}

export interface PaymentItem {
  id: number;
  userId: number;
  userName?: string;
  userEmail?: string;
  courseId: number;
  courseTitle?: string;
  amountCents: number;
  currency: string;
  paymentMethod: 'card' | 'upi';
  provider: string;
  providerRef: string;
  planType: 'monthly' | 'full_course';
  status: 'paid' | 'pending' | 'failed';
  invoiceNumber: string;
  createdAt: string;
}

export interface LiveClassItem {
  id: number;
  courseId: number;
  courseTitle?: string;
  teacherId: number | null;
  teacherName?: string | null;
  title: string;
  levelCode: string;
  scheduledAt: string;
  durationMinutes: number;
  meetingUrl: string;
  batchName: string;
  myAttendanceStatus?: string | null;
}

export interface EnrollmentItem {
  id: number;
  courseId: number;
  courseTitle: string;
  levelCode: string;
  planType: 'monthly' | 'full_course';
  status: string;
  progressPercent: number;
  completedResourceIds: number[];
  enrolledAt: string;
  imageUrl?: string;
}

export interface InquiryItem {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  levelInterest: string;
  message: string;
  status: string;
  createdAt: string;
}

export function formatMoney(cents: number, currency = 'USD'): string {
  const value = cents / 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: value % 1 === 0 ? 0 : 2,
    }).format(value);
  } catch {
    return `$${value.toFixed(0)}`;
  }
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
