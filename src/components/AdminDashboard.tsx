import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  LayoutDashboard,
  FolderOpen,
  Flame,
  Users,
  ClipboardCheck,
  Wallet,
  Calendar,
  LogOut,
  Menu,
  X,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
  Home,
  Check,
  BookOpen,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { authFetch } from '../lib/firebase.ts';
import {
  formatMoney,
  type CourseItem,
  type DailyPracticeItem,
  type ExamItem,
  type InquiryItem,
  type LiveClassItem,
  type ModuleItem,
  type PaymentItem,
  type ResourceItem,
  type SubmissionItem,
  type UserProfile,
} from '../types.ts';

interface AdminDashboardProps {
  user: UserProfile;
  onSignOut: () => void;
  onBackHome: () => void;
  onSwitchToStudent: () => void;
}

type AdminTab = 'overview' | 'content' | 'practice' | 'people' | 'exams' | 'finance' | 'schedule';

interface AdminData {
  stats: {
    totalRevenueCents: number;
    totalStudents: number;
    pendingTeachersCount: number;
    activeSubscriptions: number;
    pendingInvoices: number;
    ungradedSubmissions: number;
  };
  revenueByCourse: Array<{ name: string; revenue: number }>;
  users: UserProfile[];
  courses: CourseItem[];
  modules: ModuleItem[];
  resources: ResourceItem[];
  dailyPractices: DailyPracticeItem[];
  exams: ExamItem[];
  submissions: SubmissionItem[];
  payments: PaymentItem[];
  liveClasses: LiveClassItem[];
  inquiries: InquiryItem[];
}

export function AdminDashboard({
  user,
  onSignOut,
  onBackHome,
  onSwitchToStudent,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Content Manager Forms
  const [resTitle, setResTitle] = useState('');
  const [resCourseId, setResCourseId] = useState('');
  const [resModuleId, setResModuleId] = useState('');
  const [resType, setResType] = useState<'pdf' | 'video' | 'notes' | 'audio'>('notes');
  const [resLevel, setResLevel] = useState('A1');
  const [resUrl, setResUrl] = useState('');
  const [resBody, setResBody] = useState('');
  const [resPreview, setResPreview] = useState(false);

  // Daily Practice Builder Form
  const [dpTitle, setDpTitle] = useState('');
  const [dpLevel, setDpLevel] = useState('A1');
  const [dpType, setDpType] = useState<'flashcards' | 'fill_blank' | 'quiz'>('quiz');
  const [dpDate, setDpDate] = useState(new Date().toISOString().slice(0, 10));
  const [dpPrompt, setDpPrompt] = useState('');
  const [dpOptions, setDpOptions] = useState('');
  const [dpAnswer, setDpAnswer] = useState('');

  // Exam Builder Form
  const [examCourseId, setExamCourseId] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examLevel, setExamLevel] = useState('A1');
  const [examDesc, setExamDesc] = useState('');
  const [examDue, setExamDue] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));

  // Grading modal/state
  const [gradingSub, setGradingSub] = useState<SubmissionItem | null>(null);
  const [gradeScore, setGradeScore] = useState('85');
  const [gradeFeedback, setGradeFeedback] = useState('');

  // Live class form
  const [lcCourseId, setLcCourseId] = useState('');
  const [lcTitle, setLcTitle] = useState('');
  const [lcLevel, setLcLevel] = useState('A1');
  const [lcWhen, setLcWhen] = useState('');
  const [lcUrl, setLcUrl] = useState('https://meet.google.com/new');
  const [lcBatch, setLcBatch] = useState('Batch Alpha');

  // People filter
  const [peopleFilter, setPeopleFilter] = useState<'all' | 'pending' | 'teacher' | 'student'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'pending' | 'failed'>('all');

  const isAdmin = user.role === 'admin';

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load console data.');
      setData(json);
      if (json.courses?.length && !resCourseId) {
        setResCourseId(String(json.courses[0].id));
        setExamCourseId(String(json.courses[0].id));
        setLcCourseId(String(json.courses[0].id));
      }
      if (json.modules?.length && !resModuleId) {
        setResModuleId(String(json.modules[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [resCourseId, resModuleId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddResource = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/resources', {
        method: 'POST',
        body: JSON.stringify({
          courseId: Number(resCourseId),
          moduleId: Number(resModuleId),
          title: resTitle,
          resourceType: resType,
          levelCode: resLevel,
          contentUrl: resUrl || 'https://frenchguru.edu/protected/material',
          contentBody: resBody,
          isPreview: resPreview,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add resource.');
      setResTitle('');
      setResUrl('');
      setResBody('');
      showToast('Teaching material published.');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleDeleteResource = async (id: number) => {
    try {
      await authFetch(`/api/admin/resources/${id}`, { method: 'DELETE' });
      showToast('Material removed.');
      loadData();
    } catch {
      showToast('Failed to delete material.');
    }
  };

  const handleCreatePractice = async (e: FormEvent) => {
    e.preventDefault();
    const opts = dpOptions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const res = await authFetch('/api/admin/daily-practice', {
        method: 'POST',
        body: JSON.stringify({
          title: dpTitle,
          levelCode: dpLevel,
          practiceType: dpType,
          scheduledDate: dpDate,
          description: `Scheduled ${dpLevel} ${dpType.replace('_', ' ')} drill.`,
          questions: [
            {
              id: `q-${Date.now()}`,
              prompt: dpPrompt,
              frenchTerm: dpType === 'flashcards' ? dpAnswer : undefined,
              englishMeaning: dpType === 'flashcards' ? dpPrompt : undefined,
              options: dpType === 'quiz' && opts.length ? opts : undefined,
              answer: dpAnswer,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save practice.');
      setDpTitle('');
      setDpPrompt('');
      setDpOptions('');
      setDpAnswer('');
      showToast('Daily practice scheduled.');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save practice.');
    }
  };

  const handleUserStatus = async (userId: number, status?: string, batchName?: string) => {
    try {
      const res = await authFetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, batchName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Update failed.');
      showToast('User record updated.');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update user.');
    }
  };

  const handleCreateExam = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/exams', {
        method: 'POST',
        body: JSON.stringify({
          courseId: Number(examCourseId),
          title: examTitle,
          levelCode: examLevel,
          description: examDesc,
          dueDate: examDue,
          maxScore: 100,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create exam.');
      setExamTitle('');
      setExamDesc('');
      showToast('Exam published to students.');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create exam.');
    }
  };

  const handleGradeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!gradingSub) return;
    try {
      const res = await authFetch(`/api/admin/submissions/${gradingSub.id}/grade`, {
        method: 'PATCH',
        body: JSON.stringify({ score: Number(gradeScore), feedback: gradeFeedback }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Grading failed.');
      setGradingSub(null);
      showToast('Grade and remarks published.');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to grade.');
    }
  };

  const handleScheduleClass = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/live-classes', {
        method: 'POST',
        body: JSON.stringify({
          courseId: Number(lcCourseId),
          title: lcTitle,
          levelCode: lcLevel,
          scheduledAt: lcWhen || new Date(Date.now() + 86400000).toISOString(),
          durationMinutes: 60,
          meetingUrl: lcUrl,
          batchName: lcBatch,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to schedule session.');
      setLcTitle('');
      showToast('Live tuition session scheduled.');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not schedule class.');
    }
  };

  const handleMarkAttendance = async (liveClassId: number, studentId: number, status: string) => {
    try {
      const res = await authFetch('/api/admin/attendance', {
        method: 'POST',
        body: JSON.stringify({ liveClassId, studentId, status }),
      });
      if (!res.ok) throw new Error('Failed to mark attendance.');
      showToast(`Attendance saved as ${status}.`);
    } catch {
      showToast('Unable to save attendance.');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'content', label: 'Content Manager', icon: FolderOpen },
    { id: 'practice', label: 'Daily Practice', icon: Flame },
    { id: 'people', label: 'People & Batches', icon: Users },
    { id: 'exams', label: 'Exams & Grading', icon: ClipboardCheck },
    { id: 'finance', label: 'Financials', icon: Wallet },
    { id: 'schedule', label: 'Live Schedule', icon: Calendar },
  ];

  const filteredUsers = (data?.users ?? []).filter((u) => {
    if (peopleFilter === 'pending') return u.role === 'teacher' && u.status === 'pending';
    if (peopleFilter === 'teacher') return u.role === 'teacher';
    if (peopleFilter === 'student') return u.role === 'student';
    return true;
  });

  const filteredPayments = (data?.payments ?? []).filter((p) =>
    paymentFilter === 'all' ? true : p.status === paymentFilter,
  );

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
            aria-label="Close menu"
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
        <button
          type="button"
          onClick={onSwitchToStudent}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-[#1E3A8A] hover:bg-[#EFF4FF]"
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Student View</span>}
        </button>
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
      <aside
        className={`hidden shrink-0 border-r border-slate-200 transition-all duration-200 lg:block ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileNav && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 border-r border-slate-200 shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-900/40" onClick={() => setMobileNav(false)} />
        </div>
      )}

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
              <span>{isAdmin ? 'Admin Console' : 'Teacher Console'}</span>
              <span className="mx-2" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900">
                {navItems.find((n) => n.id === tab)?.label}
              </span>
            </div>
          </div>
          <div className="text-xs font-medium text-slate-700 whitespace-nowrap">
            {user.fullName} · <span className="capitalize text-[#1E3A8A]">{user.role}</span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
          {toast && (
            <div className="mb-6 flex items-center justify-between rounded-lg bg-slate-900 px-4 py-3 text-xs font-medium text-white">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="h-28 animate-pulse rounded-xl bg-slate-200/70" />
              <div className="h-72 animate-pulse rounded-xl bg-slate-200/70" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
              {error}
            </div>
          ) : !data ? null : (
            <>
              {/* OVERVIEW */}
              {tab === 'overview' && (
                <div className="space-y-8">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-xs text-slate-500">Collected Revenue</div>
                      <div className="font-mono-num mt-2 text-2xl font-semibold text-slate-900">
                        {formatMoney(data.stats.totalRevenueCents)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-xs text-slate-500">Enrolled Students</div>
                      <div className="font-mono-num mt-2 text-2xl font-semibold text-slate-900">
                        {data.stats.totalStudents}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-xs text-slate-500">Pending Teacher Approvals</div>
                      <div className="font-mono-num mt-2 text-2xl font-semibold text-[#EF4444]">
                        {data.stats.pendingTeachersCount}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-xs text-slate-500">Submissions to Grade</div>
                      <div className="font-mono-num mt-2 text-2xl font-semibold text-[#1E3A8A]">
                        {data.stats.ungradedSubmissions}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
                      <h2 className="text-base font-semibold text-slate-900">
                        Revenue by Course Track (USD)
                      </h2>
                      <div className="mt-5 h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={data.revenueByCourse}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                            <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                            <Tooltip
                              formatter={(val) => [`$${Number(val).toFixed(0)}`, 'Revenue']}
                            />
                            <Bar dataKey="revenue" fill="#1E3A8A" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
                      <h2 className="text-base font-semibold text-slate-900">
                        Recent Trial Inquiries
                      </h2>
                      {data.inquiries.length === 0 ? (
                        <p className="mt-4 text-xs text-slate-500">
                          No inquiries received yet. Requests submitted on the landing page appear
                          here.
                        </p>
                      ) : (
                        <ul className="mt-4 divide-y divide-slate-100">
                          {data.inquiries.slice(0, 5).map((inq) => (
                            <li key={inq.id} className="py-3">
                              <div className="text-sm font-medium text-slate-900">{inq.name}</div>
                              <div className="text-xs text-slate-500">
                                {inq.email} · {inq.levelInterest}
                              </div>
                              <p className="mt-1 line-clamp-2 text-xs text-slate-600">{inq.message}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* CONTENT MANAGER */}
              {tab === 'content' && (
                <div className="grid gap-8 lg:grid-cols-12">
                  <form
                    onSubmit={handleAddResource}
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 h-fit"
                  >
                    <h2 className="text-base font-semibold text-slate-900">
                      Add Teaching Material
                    </h2>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Title</label>
                      <input
                        type="text"
                        required
                        value={resTitle}
                        onChange={(e) => setResTitle(e.target.value)}
                        placeholder="Passé Composé Practice Sheet"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Course</label>
                        <select
                          value={resCourseId}
                          onChange={(e) => {
                            setResCourseId(e.target.value);
                            const match = data.modules.find(
                              (m) => String(m.courseId) === e.target.value,
                            );
                            if (match) setResModuleId(String(match.id));
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {data.courses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.levelCode}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Module</label>
                        <select
                          value={resModuleId}
                          onChange={(e) => setResModuleId(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {data.modules
                            .filter((m) => String(m.courseId) === resCourseId)
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.title.slice(0, 28)}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Type</label>
                        <select
                          value={resType}
                          onChange={(e) => setResType(e.target.value as 'pdf' | 'video' | 'notes' | 'audio')}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="notes">Grammar Notes</option>
                          <option value="pdf">PDF Document</option>
                          <option value="video">Lecture Video</option>
                          <option value="audio">Audio Clip</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Level</label>
                        <select
                          value={resLevel}
                          onChange={(e) => setResLevel(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((lvl) => (
                            <option key={lvl}>{lvl}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Protected Media URL (Optional)
                      </label>
                      <input
                        type="url"
                        value={resUrl}
                        onChange={(e) => setResUrl(e.target.value)}
                        placeholder="https://..."
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Lesson Notes / Content
                      </label>
                      <textarea
                        rows={4}
                        value={resBody}
                        onChange={(e) => setResBody(e.target.value)}
                        placeholder="Key grammar rules, transcripts, or exercises..."
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={resPreview}
                        onChange={(e) => setResPreview(e.target.checked)}
                      />
                      Allow free preview before enrollment
                    </label>
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F2357]"
                    >
                      Publish Material
                    </button>
                  </form>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-7">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Resource</th>
                          <th className="px-5 py-3">Level</th>
                          <th className="px-5 py-3">Type</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.resources.map((r) => (
                          <tr key={r.id}>
                            <td className="px-5 py-3">
                              <div className="font-medium text-slate-900">{r.title}</div>
                              <div className="text-xs text-slate-500">{r.moduleTitle}</div>
                            </td>
                            <td className="px-5 py-3 text-xs font-semibold text-[#1E3A8A]">
                              {r.levelCode}
                            </td>
                            <td className="px-5 py-3 text-xs uppercase text-slate-600">
                              {r.resourceType}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteResource(r.id)}
                                aria-label="Delete resource"
                                className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#EF4444]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* DAILY PRACTICE BUILDER */}
              {tab === 'practice' && (
                <div className="grid gap-8 lg:grid-cols-12">
                  <form
                    onSubmit={handleCreatePractice}
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 h-fit"
                  >
                    <h2 className="text-base font-semibold text-slate-900">
                      Build Daily Practice Session
                    </h2>
                    <input
                      type="text"
                      required
                      value={dpTitle}
                      onChange={(e) => setDpTitle(e.target.value)}
                      placeholder="Session title (e.g., Travel Prepositions)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={dpLevel}
                        onChange={(e) => setDpLevel(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                      >
                        {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </select>
                      <select
                        value={dpType}
                        onChange={(e) =>
                          setDpType(e.target.value as 'flashcards' | 'fill_blank' | 'quiz')
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                      >
                        <option value="quiz">Quiz</option>
                        <option value="flashcards">Flashcards</option>
                        <option value="fill_blank">Fill Blank</option>
                      </select>
                      <input
                        type="date"
                        value={dpDate}
                        onChange={(e) => setDpDate(e.target.value)}
                        className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={dpPrompt}
                      onChange={(e) => setDpPrompt(e.target.value)}
                      placeholder="Question prompt or English cue"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    {dpType === 'quiz' && (
                      <input
                        type="text"
                        value={dpOptions}
                        onChange={(e) => setDpOptions(e.target.value)}
                        placeholder="Comma-separated options (e.g., suis, es, est, sommes)"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    )}
                    <input
                      type="text"
                      required
                      value={dpAnswer}
                      onChange={(e) => setDpAnswer(e.target.value)}
                      placeholder="Correct French answer"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F2357]"
                    >
                      Schedule Practice
                    </button>
                  </form>

                  <div className="space-y-3 lg:col-span-7">
                    {data.dailyPractices.map((dp) => (
                      <div
                        key={dp.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5"
                      >
                        <div>
                          <div className="text-xs text-slate-500">
                            <span className="font-semibold text-[#1E3A8A]">{dp.levelCode}</span> ·{' '}
                            {dp.practiceType.replace('_', ' ')} ·{' '}
                            <span className="font-mono-num">{dp.scheduledDate}</span>
                          </div>
                          <div className="mt-1 font-semibold text-slate-900">{dp.title}</div>
                          <div className="text-xs text-slate-500">
                            {dp.questionsJson.length} item(s)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/admin/daily-practice/${dp.id}`, {
                              method: 'DELETE',
                            });
                            loadData();
                          }}
                          aria-label="Delete practice"
                          className="rounded p-2 text-slate-400 hover:bg-red-50 hover:text-[#EF4444]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PEOPLE & TEACHER APPROVALS */}
              {tab === 'people' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 className="font-display text-2xl font-semibold text-slate-900">
                      Students &amp; Faculty
                    </h2>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                      {(['all', 'pending', 'teacher', 'student'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setPeopleFilter(f)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                            peopleFilter === f ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                          }`}
                        >
                          {f === 'pending' ? `Pending (${data.stats.pendingTeachersCount})` : f}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Name</th>
                          <th className="px-5 py-3">Role</th>
                          <th className="px-5 py-3">Batch</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredUsers.map((u) => (
                          <tr key={u.id}>
                            <td className="px-5 py-3.5">
                              <div className="font-medium text-slate-900">{u.fullName}</div>
                              <div className="text-xs text-slate-500">{u.email}</div>
                            </td>
                            <td className="px-5 py-3.5 text-xs font-medium capitalize text-slate-700">
                              {u.role}
                            </td>
                            <td className="px-5 py-3.5">
                              {isAdmin && u.role === 'student' ? (
                                <select
                                  value={u.batchName ?? 'Batch Alpha'}
                                  onChange={(e) => handleUserStatus(u.id, undefined, e.target.value)}
                                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                                >
                                  <option>Batch Alpha</option>
                                  <option>Batch Lumière</option>
                                  <option>Batch Sorbonne</option>
                                  <option>Unassigned</option>
                                </select>
                              ) : (
                                <span className="text-xs text-slate-600">{u.batchName ?? '—'}</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-xs font-medium capitalize">
                              <span
                                className={
                                  u.status === 'pending'
                                    ? 'text-amber-700'
                                    : u.status === 'rejected'
                                      ? 'text-[#DC2626]'
                                      : 'text-emerald-700'
                                }
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              {isAdmin && u.role === 'teacher' && u.status === 'pending' ? (
                                <div className="inline-flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleUserStatus(u.id, 'approved')}
                                    className="inline-flex items-center gap-1 rounded bg-[#1E3A8A] px-2.5 py-1 text-xs font-semibold text-white"
                                  >
                                    <Check className="h-3 w-3" /> Approve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUserStatus(u.id, 'rejected')}
                                    className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  {u.role === 'student' ? `${u.streakCount}d streak` : '—'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* EXAMS & GRADING */}
              {tab === 'exams' && (
                <div className="grid gap-8 lg:grid-cols-12">
                  <form
                    onSubmit={handleCreateExam}
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 h-fit"
                  >
                    <h2 className="text-base font-semibold text-slate-900">Create New Exam</h2>
                    <select
                      value={examCourseId}
                      onChange={(e) => setExamCourseId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {data.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      placeholder="Exam title"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={examLevel}
                        onChange={(e) => setExamLevel(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={examDue}
                        onChange={(e) => setExamDue(e.target.value)}
                        className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                      />
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={examDesc}
                      onChange={(e) => setExamDesc(e.target.value)}
                      placeholder="Instructions & prompt for students..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white"
                    >
                      Publish Exam
                    </button>
                  </form>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-8">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Student &amp; Exam</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3">Score</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.submissions.map((s) => (
                          <tr key={s.id}>
                            <td className="px-5 py-3.5">
                              <div className="font-medium text-slate-900">{s.studentName}</div>
                              <div className="text-xs text-slate-500">{s.examTitle}</div>
                            </td>
                            <td className="px-5 py-3.5 text-xs capitalize text-slate-700">
                              {s.status}
                            </td>
                            <td className="font-mono-num px-5 py-3.5 text-xs font-semibold text-[#1E3A8A]">
                              {s.score !== null ? `${s.score}/${s.maxScore}` : '—'}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setGradingSub(s);
                                  setGradeScore(String(s.score ?? 85));
                                  setGradeFeedback(s.feedback ?? '');
                                }}
                                className="rounded bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                {s.status === 'graded' ? 'Edit Grade' : 'Grade'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* FINANCIAL OVERVIEW */}
              {tab === 'finance' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-slate-900">
                        Financial Overview
                      </h2>
                      <p className="text-xs text-slate-500">
                        {data.stats.activeSubscriptions} active monthly plans ·{' '}
                        {data.stats.pendingInvoices} pending/failed invoices
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                      {(['all', 'paid', 'pending', 'failed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setPaymentFilter(st)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                            paymentFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Invoice</th>
                          <th className="px-5 py-3">Student</th>
                          <th className="px-5 py-3">Course</th>
                          <th className="px-5 py-3">Method</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPayments.map((p) => (
                          <tr key={p.id}>
                            <td className="font-mono-num px-5 py-3.5 text-xs font-semibold text-slate-900">
                              {p.invoiceNumber}
                            </td>
                            <td className="px-5 py-3.5 text-xs text-slate-700">{p.userName}</td>
                            <td className="px-5 py-3.5 text-xs text-slate-700">{p.courseTitle}</td>
                            <td className="px-5 py-3.5 text-xs uppercase text-slate-500">
                              {p.paymentMethod} · {p.provider}
                            </td>
                            <td className="px-5 py-3.5 text-xs font-medium capitalize">
                              <span
                                className={
                                  p.status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                                }
                              >
                                {p.status}
                              </span>
                            </td>
                            <td className="font-mono-num px-5 py-3.5 text-right font-semibold text-slate-900">
                              {formatMoney(p.amountCents, p.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* LIVE SCHEDULE & ATTENDANCE */}
              {tab === 'schedule' && (
                <div className="grid gap-8 lg:grid-cols-12">
                  <form
                    onSubmit={handleScheduleClass}
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 h-fit"
                  >
                    <h2 className="text-base font-semibold text-slate-900">
                      Schedule Live Class
                    </h2>
                    <select
                      value={lcCourseId}
                      onChange={(e) => setLcCourseId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {data.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={lcTitle}
                      onChange={(e) => setLcTitle(e.target.value)}
                      placeholder="Session title"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={lcLevel}
                        onChange={(e) => setLcLevel(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={lcBatch}
                        onChange={(e) => setLcBatch(e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <input
                      type="datetime-local"
                      value={lcWhen}
                      onChange={(e) => setLcWhen(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="url"
                      required
                      value={lcUrl}
                      onChange={(e) => setLcUrl(e.target.value)}
                      placeholder="https://meet.google.com/..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white"
                    >
                      Save Session
                    </button>
                  </form>

                  <div className="space-y-4 lg:col-span-8">
                    {data.liveClasses.map((lc) => (
                      <div key={lc.id} className="rounded-xl border border-slate-200 bg-white p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs text-slate-500">
                              <span className="font-semibold text-[#1E3A8A]">{lc.levelCode}</span> ·{' '}
                              {lc.batchName}
                            </div>
                            <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                              {lc.title}
                            </h3>
                          </div>
                          <span className="text-xs text-slate-500">
                            {new Date(lc.scheduledAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="mt-4 border-t border-slate-100 pt-3">
                          <div className="mb-2 text-xs font-medium text-slate-500">
                            Quick Attendance Roll
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {data.users
                              .filter((u) => u.role === 'student')
                              .slice(0, 4)
                              .map((st) => (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => handleMarkAttendance(lc.id, st.id, 'present')}
                                  className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                                >
                                  Mark {st.fullName.split(' ')[0]} Present
                                </button>
                              ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Grading Modal */}
      {gradingSub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleGradeSubmit}
            className="relative w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <button
              type="button"
              onClick={() => setGradingSub(null)}
              aria-label="Close grading modal"
              className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="text-xs text-slate-500">
              {gradingSub.studentName} · {gradingSub.examTitle}
            </div>
            <h2 className="font-display mt-1 text-xl font-semibold text-slate-900">
              Review &amp; Publish Grade
            </h2>
            <div className="mt-4 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-800">
              {gradingSub.answersText}
            </div>
            {gradingSub.audioNoteLabel && (
              <p className="mt-2 text-xs text-slate-500">
                Attached voice note: {gradingSub.audioNoteLabel}
              </p>
            )}
            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700">
                Score (out of {gradingSub.maxScore})
              </label>
              <input
                type="number"
                min={0}
                max={gradingSub.maxScore ?? 100}
                required
                value={gradeScore}
                onChange={(e) => setGradeScore(e.target.value)}
                className="font-mono-num mt-1 w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700">Teacher Feedback</label>
              <textarea
                rows={3}
                value={gradeFeedback}
                onChange={(e) => setGradeFeedback(e.target.value)}
                placeholder="Encouraging remarks, grammar tips, pronunciation notes..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGradingSub(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white"
              >
                Publish Result
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
