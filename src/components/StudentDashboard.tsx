import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Flame,
  Award,
  Calendar,
  BookMarked,
  CreditCard,
  LogOut,
  Menu,
  X,
  Lock,
  PlayCircle,
  FileText,
  Headphones,
  CheckCircle2,
  Download,
  ExternalLink,
  Mic,
  Square,
  PanelLeftClose,
  PanelLeftOpen,
  Home,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { CONJUGATION_VERBS } from '../data/frenchContent.ts';
import { downloadCertificatePdf, downloadInvoicePdf } from '../lib/pdf.ts';
import {
  formatMoney,
  type CourseItem,
  type DailyPracticeItem,
  type EnrollmentItem,
  type ExamItem,
  type LiveClassItem,
  type ModuleItem,
  type PaymentItem,
  type ResourceItem,
  type SubmissionItem,
  type UserProfile,
} from '../types.ts';

interface StudentDashboardProps {
  user: UserProfile;
  onUserUpdated: (updated: Partial<UserProfile>) => void;
  onSignOut: () => void;
  onBackHome: () => void;
  onOpenCheckout: (course: CourseItem) => void;
  onSwitchToAdmin?: () => void;
  refreshSignal?: number;
}

type Tab = 'hub' | 'practice' | 'results' | 'schedule' | 'grammar' | 'billing';

interface StudentData {
  courses: CourseItem[];
  modules: ModuleItem[];
  resources: ResourceItem[];
  enrollments: EnrollmentItem[];
  dailyPractices: DailyPracticeItem[];
  missedVocabulary: Array<{ term: string; meaning: string; count: number }>;
  exams: ExamItem[];
  submissions: SubmissionItem[];
  liveClasses: LiveClassItem[];
  payments: PaymentItem[];
}

export function StudentDashboard({
  user,
  onUserUpdated,
  onSignOut,
  onBackHome,
  onOpenCheckout,
  onSwitchToAdmin,
  refreshSignal = 0,
}: StudentDashboardProps) {
  const [tab, setTab] = useState<Tab>('hub');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Resource Viewer
  const [activeResource, setActiveResource] = useState<ResourceItem | null>(null);
  const [resourceLoading, setResourceLoading] = useState(false);
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<number | 'all'>('all');

  // Daily Practice Runner
  const [activePractice, setActivePractice] = useState<DailyPracticeItem | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string>>({});
  const [flippedCard, setFlippedCard] = useState<Record<string, boolean>>({});
  const [practiceResult, setPracticeResult] = useState<{
    score: number;
    total: number;
    streakCount: number;
    feedback: Array<{ id: string; isCorrect: boolean; expected: string; userAnswer: string }>;
  } | null>(null);
  const [submittingPractice, setSubmittingPractice] = useState(false);

  // Exam Submission & Voice Note
  const [selectedExam, setSelectedExam] = useState<ExamItem | null>(null);
  const [examAnswer, setExamAnswer] = useState('');
  const [audioNoteLabel, setAudioNoteLabel] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [submittingExam, setSubmittingExam] = useState(false);

  // Grammar cheat-sheet selection
  const [activeVerb, setActiveVerb] = useState(CONJUGATION_VERBS[0].infinitive);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/student/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load student dashboard.');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshSignal]);

  const openProtectedResource = async (resItem: ResourceItem) => {
    if (!resItem.unlocked) {
      const course = data?.courses.find((c) => c.id === resItem.courseId);
      if (course) onOpenCheckout(course);
      return;
    }
    setResourceLoading(true);
    try {
      const res = await authFetch(`/api/resources/${resItem.id}/access`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Access denied.');
      setActiveResource(json.resource);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open lesson.');
    } finally {
      setResourceLoading(false);
    }
  };

  const toggleLessonComplete = async (courseId: number, resourceId: number) => {
    try {
      const res = await authFetch('/api/student/progress', {
        method: 'PATCH',
        body: JSON.stringify({ courseId, resourceId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update progress.');
      setData((prev) =>
        prev
          ? {
              ...prev,
              enrollments: prev.enrollments.map((e) =>
                e.courseId === courseId
                  ? {
                      ...e,
                      progressPercent: json.enrollment.progressPercent,
                      completedResourceIds: json.enrollment.completedResourceIds,
                    }
                  : e,
              ),
            }
          : prev,
      );
      showToast('Course progress saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Progress update failed.');
    }
  };

  const submitPractice = async () => {
    if (!activePractice) return;
    setSubmittingPractice(true);
    try {
      const res = await authFetch(`/api/student/daily-practice/${activePractice.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: practiceAnswers }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to grade practice.');
      setPracticeResult(json);
      onUserUpdated({ streakCount: json.streakCount });
      showToast(`Practice graded! ${json.score}/${json.total} correct.`);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission error.');
    } finally {
      setSubmittingPractice(false);
    }
  };

  const toggleRecording = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(URL.createObjectURL(blob));
        setAudioNoteLabel(`speaking-note-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.webm`);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      showToast('Microphone permission is required to record speaking notes.');
    }
  };

  const submitExam = async () => {
    if (!selectedExam) return;
    setSubmittingExam(true);
    try {
      const res = await authFetch(`/api/student/exams/${selectedExam.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answersText: examAnswer, audioNoteLabel }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not submit exam.');
      setSelectedExam(null);
      setExamAnswer('');
      setAudioNoteLabel(null);
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(null);
      }
      showToast('Exam submitted for teacher review.');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit exam.');
    } finally {
      setSubmittingExam(false);
    }
  };

  const navItems: Array<{ id: Tab; label: string; icon: typeof BookOpen }> = [
    { id: 'hub', label: 'Learning Hub', icon: BookOpen },
    { id: 'practice', label: 'Daily Practice', icon: Flame },
    { id: 'results', label: 'Results & Exams', icon: Award },
    { id: 'schedule', label: 'Live Schedule', icon: Calendar },
    { id: 'grammar', label: 'Conjugation Lab', icon: BookMarked },
    { id: 'billing', label: 'Invoices & Plans', icon: CreditCard },
  ];

  const resourceIcon = (type: string) => {
    if (type === 'video') return <PlayCircle className="h-4 w-4 text-[#1E3A8A]" />;
    if (type === 'audio') return <Headphones className="h-4 w-4 text-[#1E3A8A]" />;
    return <FileText className="h-4 w-4 text-[#1E3A8A]" />;
  };

  const enrolledIds = new Set((data?.enrollments ?? []).map((e) => e.courseId));
  const filteredResources = (data?.resources ?? []).filter((r) =>
    selectedCourseFilter === 'all' ? true : r.courseId === selectedCourseFilter,
  );
  const currentVerb = CONJUGATION_VERBS.find((v) => v.infinitive === activeVerb) ?? CONJUGATION_VERBS[0];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          {!collapsed && (
            <button
              type="button"
              onClick={onBackHome}
              className="font-display truncate text-base font-semibold text-[#1E3A8A] whitespace-nowrap"
            >
              French Guru by Akhil
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label="Toggle sidebar"
            className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:inline-flex"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileNav(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMobileNav(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF4FF] text-[#1E3A8A]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1 border-t border-slate-200 p-3">
        {onSwitchToAdmin && (
          <button
            type="button"
            onClick={onSwitchToAdmin}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF4FF]"
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Instructor Console</span>}
          </button>
        )}
        <button
          type="button"
          onClick={onBackHome}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <Home className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Public Website</span>}
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-[#EF4444]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200 transition-all duration-200 lg:block ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNav && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 border-r border-slate-200 shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-900/40" onClick={() => setMobileNav(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNav(true)}
              aria-label="Open menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm text-slate-500">
              <span>Student Portal</span>
              <span className="mx-2" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900">
                {navItems.find((n) => n.id === tab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs shrink-0">
            <div className="flex items-center gap-1.5 font-medium text-slate-700">
              <Flame className="h-4 w-4 text-[#EF4444]" />
              <span className="font-mono-num">{user.streakCount} day streak</span>
            </div>
            <span className="hidden text-slate-400 sm:inline" aria-hidden="true">·</span>
            <span className="hidden font-medium text-slate-900 sm:inline">{user.fullName}</span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
          {toast && (
            <div className="mb-6 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-900 px-4 py-3 text-xs font-medium text-white">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
              <div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
              {error}
            </div>
          ) : !data ? null : (
            <>
              {/* TAB: Learning Hub */}
              {tab === 'hub' && (
                <div className="space-y-8">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                      <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                        Bonjour, {user.fullName.split(' ')[0]}
                      </h1>
                      <p className="mt-1 text-sm text-slate-600">
                        Access your lessons, protected grammar notes, and recorded seminars.
                      </p>
                    </div>
                  </div>

                  {/* Enrolled Courses Summary */}
                  <div className="grid gap-5 md:grid-cols-3">
                    {data.courses.map((course) => {
                      const enrollment = data.enrollments.find((e) => e.courseId === course.id);
                      const isEnrolled = Boolean(enrollment && enrollment.status === 'active');
                      return (
                        <div
                          key={course.id}
                          className="flex flex-col rounded-xl border border-slate-200 bg-white p-5"
                        >
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="font-semibold text-[#1E3A8A]">{course.levelCode}</span>
                            <span>{isEnrolled ? 'Unlocked' : 'Preview Only'}</span>
                          </div>
                          <h2 className="font-display mt-2 text-lg font-semibold text-slate-900">
                            {course.title}
                          </h2>
                          {isEnrolled && enrollment ? (
                            <div className="mt-4">
                              <div className="flex justify-between text-xs text-slate-600">
                                <span>Completion</span>
                                <span className="font-mono-num font-semibold">
                                  {enrollment.progressPercent}%
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full bg-[#1E3A8A]"
                                  style={{ width: `${enrollment.progressPercent}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <p className="mt-2 text-xs leading-relaxed text-slate-500">
                              {course.description}
                            </p>
                          )}
                          <div className="mt-auto pt-4">
                            {isEnrolled ? (
                              <button
                                type="button"
                                onClick={() => setSelectedCourseFilter(course.id)}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                              >
                                Filter Materials
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onOpenCheckout(course)}
                                className="w-full rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F2357]"
                              >
                                Unlock from {formatMoney(course.priceMonthlyCents)}/mo
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Course Filter Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <h2 className="text-base font-semibold text-slate-900">Course Library</h2>
                    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setSelectedCourseFilter('all')}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                          selectedCourseFilter === 'all'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        All Courses
                      </button>
                      {data.courses.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCourseFilter(c.id)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                            selectedCourseFilter === c.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          {c.levelCode}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Resources Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Lesson Material</th>
                          <th className="px-5 py-3">Module</th>
                          <th className="px-5 py-3">Type</th>
                          <th className="px-5 py-3">Duration</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredResources.map((r) => {
                          const enrollment = data.enrollments.find((e) => e.courseId === r.courseId);
                          const isDone = enrollment?.completedResourceIds?.includes(r.id) ?? false;
                          return (
                            <tr key={r.id} className="hover:bg-slate-50/70">
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-2.5 font-medium text-slate-900">
                                  {r.unlocked ? resourceIcon(r.resourceType) : <Lock className="h-4 w-4 text-slate-400" />}
                                  <span>{r.title}</span>
                                </div>
                                <div className="mt-0.5 text-xs text-slate-500">
                                  {r.levelCode} · {r.courseTitle}
                                  {r.isPreview ? ' · Free Preview' : ''}
                                </div>
                              </td>
                              <td className="px-5 py-3.5 text-xs text-slate-600">{r.moduleTitle}</td>
                              <td className="px-5 py-3.5 text-xs uppercase text-slate-600">{r.resourceType}</td>
                              <td className="font-mono-num px-5 py-3.5 text-xs text-slate-600">
                                {r.durationMinutes} min
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center gap-2">
                                  {enrolledIds.has(r.courseId) && (
                                    <button
                                      type="button"
                                      onClick={() => toggleLessonComplete(r.courseId, r.id)}
                                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                                        isDone
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'border border-slate-200 text-slate-600 hover:bg-slate-100'
                                      }`}
                                    >
                                      {isDone ? 'Completed' : 'Mark Done'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openProtectedResource(r)}
                                    disabled={resourceLoading}
                                    className="rounded-md bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F2357] whitespace-nowrap"
                                  >
                                    {r.unlocked ? 'Open' : 'Unlock'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB: Daily Practice */}
              {tab === 'practice' && (
                <div className="space-y-8">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                      Daily Practice
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Complete a quick session each day to maintain your {user.streakCount}-day streak.
                    </p>
                  </div>

                  {!activePractice ? (
                    <div className="grid gap-8 lg:grid-cols-12">
                      <div className="space-y-4 lg:col-span-8">
                        {data.dailyPractices.map((dp) => (
                          <div
                            key={dp.id}
                            className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
                          >
                            <div>
                              <div className="flex items-center gap-2 text-xs text-slate-500">
                                <span className="font-semibold text-[#1E3A8A]">{dp.levelCode}</span>
                                <span aria-hidden="true">·</span>
                                <span className="capitalize">{dp.practiceType.replace('_', ' ')}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-num">{dp.scheduledDate}</span>
                              </div>
                              <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                                {dp.title}
                              </h3>
                              <p className="mt-1 text-xs text-slate-600">{dp.description}</p>
                            </div>
                            <div className="flex items-center gap-4 shrink-0">
                              {dp.bestScore !== undefined && (
                                <span className="font-mono-num text-xs text-emerald-700">
                                  Best: {dp.bestScore}/{dp.totalQuestions}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setActivePractice(dp);
                                  setPracticeAnswers({});
                                  setFlippedCard({});
                                  setPracticeResult(null);
                                }}
                                className="rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F2357] whitespace-nowrap"
                              >
                                Start Session
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="lg:col-span-4">
                        <div className="rounded-xl border border-slate-200 bg-white p-5">
                          <h3 className="text-sm font-semibold text-slate-900">
                            Review Queue (Spaced Repetition)
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            French terms missed in earlier sessions resurface here automatically.
                          </p>
                          {data.missedVocabulary.length === 0 ? (
                            <p className="mt-4 text-xs text-slate-500">
                              No missed terms yet — nice work!
                            </p>
                          ) : (
                            <ul className="mt-4 divide-y divide-slate-100">
                              {data.missedVocabulary.map((w) => (
                                <li key={w.term} className="py-2.5">
                                  <div className="text-sm font-semibold text-[#1E3A8A]">
                                    {w.term}
                                  </div>
                                  <div className="text-xs text-slate-600">
                                    {w.meaning} · missed {w.count}×
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
                      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                        <div>
                          <div className="text-xs text-slate-500">
                            {activePractice.levelCode} · {activePractice.practiceType.replace('_', ' ')}
                          </div>
                          <h2 className="font-display mt-1 text-2xl font-semibold text-slate-900">
                            {activePractice.title}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActivePractice(null)}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          Back to list
                        </button>
                      </div>

                      <div className="mt-6 space-y-5">
                        {activePractice.questionsJson.map((q, idx) => {
                          const fb = practiceResult?.feedback.find((f) => f.id === q.id);
                          if (activePractice.practiceType === 'flashcards') {
                            const isFlipped = Boolean(flippedCard[q.id]);
                            return (
                              <div key={q.id} className="rounded-lg border border-slate-200 p-5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFlippedCard((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                                  }
                                  className="w-full text-left"
                                >
                                  <div className="text-xs text-slate-400">
                                    Card {idx + 1} · Click to {isFlipped ? 'hide' : 'reveal'} answer
                                  </div>
                                  <div className="font-display mt-2 text-lg font-semibold text-slate-900">
                                    {isFlipped ? q.frenchTerm : q.prompt}
                                  </div>
                                  {isFlipped && (
                                    <div className="mt-1 text-sm text-slate-600">
                                      {q.englishMeaning}
                                    </div>
                                  )}
                                </button>
                                {!practiceResult && (
                                  <div className="mt-4 flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPracticeAnswers((p) => ({ ...p, [q.id]: 'knew' }))
                                      }
                                      className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                                        practiceAnswers[q.id] === 'knew'
                                          ? 'bg-emerald-600 text-white'
                                          : 'border border-slate-300 text-slate-700'
                                      }`}
                                    >
                                      Got it right
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPracticeAnswers((p) => ({ ...p, [q.id]: 'missed' }))
                                      }
                                      className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                                        practiceAnswers[q.id] === 'missed'
                                          ? 'bg-[#EF4444] text-white'
                                          : 'border border-slate-300 text-slate-700'
                                      }`}
                                    >
                                      Review again
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          }

                          return (
                            <div key={q.id} className="rounded-lg border border-slate-200 p-5">
                              <p className="text-sm font-semibold text-slate-900">
                                {idx + 1}. {q.prompt}
                              </p>
                              {q.hint && (
                                <p className="mt-1 text-xs text-slate-500">Hint: {q.hint}</p>
                              )}

                              {q.options?.length ? (
                                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                  {q.options.map((opt) => (
                                    <button
                                      key={opt}
                                      type="button"
                                      disabled={Boolean(practiceResult)}
                                      onClick={() =>
                                        setPracticeAnswers((p) => ({ ...p, [q.id]: opt }))
                                      }
                                      className={`rounded-lg border px-3.5 py-2.5 text-left text-sm ${
                                        practiceAnswers[q.id] === opt
                                          ? 'border-[#1E3A8A] bg-[#EFF4FF] font-medium text-[#1E3A8A]'
                                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  disabled={Boolean(practiceResult)}
                                  value={practiceAnswers[q.id] ?? ''}
                                  onChange={(e) =>
                                    setPracticeAnswers((p) => ({ ...p, [q.id]: e.target.value }))
                                  }
                                  placeholder="Type your French answer..."
                                  className="mt-3 w-full max-w-sm rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                                />
                              )}

                              {fb && (
                                <div
                                  className={`mt-3 text-xs font-medium ${
                                    fb.isCorrect ? 'text-emerald-700' : 'text-[#DC2626]'
                                  }`}
                                >
                                  {fb.isCorrect
                                    ? 'Correct!'
                                    : `Expected answer: ${fb.expected}`}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
                        {practiceResult ? (
                          <div className="text-sm font-semibold text-slate-900">
                            Score:{' '}
                            <span className="font-mono-num text-[#1E3A8A]">
                              {practiceResult.score}/{practiceResult.total}
                            </span>{' '}
                            · Streak updated to {practiceResult.streakCount} days
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500">
                            Instant grading with streak tracking
                          </div>
                        )}
                        {!practiceResult ? (
                          <button
                            type="button"
                            onClick={submitPractice}
                            disabled={submittingPractice}
                            className="rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F2357] disabled:opacity-50"
                          >
                            {submittingPractice ? 'Checking...' : 'Check Answers'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActivePractice(null)}
                            className="rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F2357]"
                          >
                            Done
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: Results, Exams & Certificates */}
              {tab === 'results' && (
                <div className="space-y-8">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                      Results, Exams &amp; Certificates
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Submit written or spoken French assignments, read teacher remarks, and download
                      verified PDF certificates.
                    </p>
                  </div>

                  {/* Certificates */}
                  <div className="rounded-xl border border-slate-200 bg-white p-6">
                    <h2 className="text-base font-semibold text-slate-900">
                      Course Completion Certificates
                    </h2>
                    {data.enrollments.length === 0 ? (
                      <p className="mt-3 text-sm text-slate-500">
                        Enroll in a course track to start earning your completion certificate.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-slate-100">
                        {data.enrollments.map((en) => (
                          <div
                            key={en.id}
                            className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                          >
                            <div>
                              <div className="font-semibold text-slate-900">
                                {en.courseTitle} ({en.levelCode})
                              </div>
                              <div className="mt-0.5 font-mono-num text-xs text-slate-500">
                                Progress: {en.progressPercent}%
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                downloadCertificatePdf(user.fullName, en.courseTitle, en.levelCode)
                              }
                              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                            >
                              <Download className="h-4 w-4" />
                              Download PDF Certificate
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Available Exams */}
                  <div>
                    <h2 className="mb-3 text-base font-semibold text-slate-900">
                      Assigned Exams &amp; Mock Papers
                    </h2>
                    <div className="grid gap-4 md:grid-cols-2">
                      {data.exams.map((ex) => (
                        <div key={ex.id} className="rounded-xl border border-slate-200 bg-white p-5">
                          <div className="text-xs text-slate-500">
                            <span className="font-semibold text-[#1E3A8A]">{ex.levelCode}</span> · Due{' '}
                            <span className="font-mono-num">{ex.dueDate}</span> · {ex.maxScore} pts
                          </div>
                          <h3 className="mt-1.5 text-base font-semibold text-slate-900">{ex.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">{ex.description}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedExam(ex);
                              setExamAnswer('');
                              setAudioNoteLabel(null);
                            }}
                            className="mt-4 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F2357]"
                          >
                            Submit Response
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Graded Submissions */}
                  <div>
                    <h2 className="mb-3 text-base font-semibold text-slate-900">
                      Your Submission History &amp; Teacher Remarks
                    </h2>
                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                      {data.submissions.length === 0 ? (
                        <p className="p-6 text-sm text-slate-500">
                          You have not submitted any exams yet.
                        </p>
                      ) : (
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                            <tr>
                              <th className="px-5 py-3">Exam</th>
                              <th className="px-5 py-3">Status</th>
                              <th className="px-5 py-3">Score</th>
                              <th className="px-5 py-3">Teacher Remarks</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {data.submissions.map((s) => (
                              <tr key={s.id}>
                                <td className="px-5 py-3.5">
                                  <div className="font-medium text-slate-900">{s.examTitle}</div>
                                  <div className="text-xs text-slate-500">
                                    {s.examLevel} · Submitted {new Date(s.submittedAt).toLocaleDateString()}
                                  </div>
                                </td>
                                <td className="px-5 py-3.5 text-xs font-medium capitalize text-slate-700">
                                  {s.status}
                                </td>
                                <td className="font-mono-num px-5 py-3.5 text-xs font-semibold text-[#1E3A8A]">
                                  {s.score !== null ? `${s.score} / ${s.maxScore}` : 'Pending'}
                                </td>
                                <td className="px-5 py-3.5 text-xs text-slate-600">
                                  {s.feedback || 'Awaiting instructor review.'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: Schedule & Live Classes */}
              {tab === 'schedule' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                      Schedule &amp; Live Classes
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Join your upcoming Zoom and Google Meet cohorts directly from here.
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {data.liveClasses.map((lc) => (
                      <div key={lc.id} className="rounded-xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-semibold text-[#1E3A8A]">
                            {lc.levelCode} · {lc.batchName}
                          </span>
                          <span className="font-mono-num">{lc.durationMinutes} min</span>
                        </div>
                        <h3 className="mt-2 text-base font-semibold text-slate-900">{lc.title}</h3>
                        <p className="mt-1 text-xs text-slate-600">
                          {new Date(lc.scheduledAt).toLocaleString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}{' '}
                          · {lc.teacherName}
                        </p>
                        {lc.myAttendanceStatus && (
                          <p className="mt-2 text-xs font-medium text-emerald-700 capitalize">
                            Attendance: {lc.myAttendanceStatus}
                          </p>
                        )}
                        <a
                          href={lc.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F2357]"
                        >
                          Join Live Room
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: Conjugation Cheat-Sheet */}
              {tab === 'grammar' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                      Interactive Conjugation Cheat-Sheet
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Quick-reference verb tables embedded right beside your lessons.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 w-fit">
                    {CONJUGATION_VERBS.map((v) => (
                      <button
                        key={v.infinitive}
                        type="button"
                        onClick={() => setActiveVerb(v.infinitive)}
                        className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                          activeVerb === v.infinitive
                            ? 'bg-white text-[#1E3A8A] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {v.infinitive}
                      </button>
                    ))}
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <div className="border-b border-slate-200 px-6 py-4">
                      <h2 className="font-display text-xl font-semibold text-slate-900">
                        {currentVerb.infinitive} — {currentVerb.meaning}
                      </h2>
                      <p className="text-xs text-slate-500">{currentVerb.group}</p>
                    </div>
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <tr>
                          <th className="px-6 py-3">Subject</th>
                          <th className="px-6 py-3">Présent</th>
                          <th className="px-6 py-3">Passé Composé</th>
                          <th className="px-6 py-3">Imparfait</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {currentVerb.rows.map((row) => (
                          <tr key={row.pronoun}>
                            <td className="px-6 py-3 font-medium text-slate-500">{row.pronoun}</td>
                            <td className="px-6 py-3 font-semibold text-[#1E3A8A]">{row.present}</td>
                            <td className="px-6 py-3 text-slate-800">{row.passeCompose}</td>
                            <td className="px-6 py-3 text-slate-800">{row.imparfait}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB: Invoices & Plans */}
              {tab === 'billing' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                      Invoices &amp; Receipts
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Download itemized PDF receipts for every enrollment payment.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    {data.payments.length === 0 ? (
                      <p className="p-6 text-sm text-slate-500">No payments recorded yet.</p>
                    ) : (
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                          <tr>
                            <th className="px-5 py-3">Invoice</th>
                            <th className="px-5 py-3">Course</th>
                            <th className="px-5 py-3">Method</th>
                            <th className="px-5 py-3 text-right">Amount</th>
                            <th className="px-5 py-3 text-right">Receipt</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.payments.map((p) => (
                            <tr key={p.id}>
                              <td className="px-5 py-3.5">
                                <div className="font-mono-num text-xs font-semibold text-slate-900">
                                  {p.invoiceNumber}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {new Date(p.createdAt).toLocaleDateString()} · {p.status}
                                </div>
                              </td>
                              <td className="px-5 py-3.5 text-sm text-slate-800">{p.courseTitle}</td>
                              <td className="px-5 py-3.5 text-xs uppercase text-slate-600">
                                {p.paymentMethod} · {p.provider}
                              </td>
                              <td className="font-mono-num px-5 py-3.5 text-right font-semibold text-slate-900">
                                {formatMoney(p.amountCents, p.currency)}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => downloadInvoicePdf(p, user.fullName, user.email)}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  PDF
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Protected Resource Viewer Modal */}
      {activeResource && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
            <button
              type="button"
              onClick={() => setActiveResource(null)}
              aria-label="Close lesson viewer"
              className="absolute top-5 right-5 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="text-xs text-slate-500">
              {activeResource.levelCode} · {activeResource.resourceType.toUpperCase()} ·{' '}
              {activeResource.durationMinutes} min
            </div>
            <h2 className="font-display mt-1 text-2xl font-semibold text-slate-900">
              {activeResource.title}
            </h2>
            <div className="mt-5 max-h-[55vh] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed whitespace-pre-line text-slate-800">
              {activeResource.contentBody || 'Lesson content ready for download or streaming.'}
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Verified enrollment access
              </span>
              <button
                type="button"
                onClick={() => setActiveResource(null)}
                className="rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F2357]"
              >
                Close Reader
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exam Submission Modal with Optional Voice Note */}
      {selectedExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
            <button
              type="button"
              onClick={() => setSelectedExam(null)}
              aria-label="Close exam dialog"
              className="absolute top-5 right-5 rounded-lg p-2 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="text-xs text-slate-500">
              {selectedExam.levelCode} · Max {selectedExam.maxScore} points
            </div>
            <h2 className="font-display mt-1 text-xl font-semibold text-slate-900">
              {selectedExam.title}
            </h2>
            <p className="mt-2 text-xs text-slate-600">{selectedExam.description}</p>

            <textarea
              rows={6}
              value={examAnswer}
              onChange={(e) => setExamAnswer(e.target.value)}
              placeholder="Write your French response here..."
              className="mt-4 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1E3A8A] focus:outline-none"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="text-xs text-slate-600">
                {audioNoteLabel
                  ? `Voice note attached: ${audioNoteLabel}`
                  : 'Optional: record a short pronunciation voice note'}
              </div>
              <button
                type="button"
                onClick={toggleRecording}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                  recording ? 'bg-[#EF4444] text-white' : 'border border-slate-300 bg-white text-slate-800'
                }`}
              >
                {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {recording ? 'Stop Recording' : 'Record Note'}
              </button>
            </div>
            {recordedUrl && (
              <audio src={recordedUrl} controls className="mt-3 w-full" />
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedExam(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitExam}
                disabled={submittingExam || examAnswer.trim().length < 5}
                className="rounded-lg bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F2357] disabled:opacity-50"
              >
                {submittingExam ? 'Submitting...' : 'Submit for Grading'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
