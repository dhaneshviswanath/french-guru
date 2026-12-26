import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Check,
  Menu,
  X,
  BookOpen,
  Calendar,
  Award,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { FAQS, TESTIMONIALS } from '../data/frenchContent.ts';
import { formatMoney, type CourseItem, type UserProfile } from '../types.ts';
import { PlacementTestModal } from './PlacementTestModal.tsx';

const HERO_IMAGE = '/src/assets/images/hero_french_study_1798293659265.jpg';
const TEACHER_IMAGE = '/src/assets/images/teacher_portrait_1798293661878.jpg';

interface LandingPageProps {
  courses: CourseItem[];
  user: UserProfile | null;
  studentCount: number;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onOpenDashboard: () => void;
  onSelectCourse: (course: CourseItem, plan: 'monthly' | 'full_course') => void;
}

export function LandingPage({
  courses,
  user,
  studentCount,
  onOpenAuth,
  onOpenDashboard,
  onSelectCourse,
}: LandingPageProps) {
  const [billing, setBilling] = useState<'monthly' | 'full_course'>('monthly');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPlacement, setShowPlacement] = useState(false);

  // Inquiry form state
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryLevel, setInquiryLevel] = useState('Beginner A1/A2');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiryLoading, setInquiryLoading] = useState(false);
  const [inquiryStatus, setInquiryStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [inquiryError, setInquiryError] = useState('');

  const handleInquiry = async (e: FormEvent) => {
    e.preventDefault();
    setInquiryLoading(true);
    setInquiryStatus('idle');
    setInquiryError('');
    try {
      const res = await fetch('/api/public/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: inquiryName,
          email: inquiryEmail,
          phone: inquiryPhone,
          levelInterest: inquiryLevel,
          message: inquiryMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit inquiry.');
      setInquiryStatus('success');
      setInquiryName('');
      setInquiryEmail('');
      setInquiryPhone('');
      setInquiryMessage('');
    } catch (err) {
      setInquiryStatus('error');
      setInquiryError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setInquiryLoading(false);
    }
  };

  const scrollToCourses = () => {
    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <a
            href="#top"
            className="font-display text-xl font-semibold tracking-tight text-[#1E3A8A] whitespace-nowrap shrink-0"
          >
            French Guru by Akhil
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#courses" className="transition-colors hover:text-[#1E3A8A] whitespace-nowrap shrink-0">
              Courses
            </a>
            <a href="#pricing" className="transition-colors hover:text-[#1E3A8A] whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#teacher" className="transition-colors hover:text-[#1E3A8A] whitespace-nowrap shrink-0">
              Faculty
            </a>
            <a href="#faq" className="transition-colors hover:text-[#1E3A8A] whitespace-nowrap shrink-0">
              FAQ
            </a>
            <a href="#contact" className="transition-colors hover:text-[#1E3A8A] whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="hidden shrink-0 items-center gap-3 md:flex">
            {user ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F2357] whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F2357] whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-6 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a href="#courses" onClick={() => setMobileMenuOpen(false)}>
                Courses
              </a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>
                Pricing
              </a>
              <a href="#teacher" onClick={() => setMobileMenuOpen(false)}>
                Faculty
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>
                FAQ
              </a>
              <a href="#contact" onClick={() => setMobileMenuOpen(false)}>
                Contact
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (user) onOpenDashboard();
                  else onOpenAuth('login');
                }}
                className="mt-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-center text-sm font-semibold text-white"
              >
                {user ? 'Open Dashboard' : 'Sign In'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-6 py-12 lg:grid-cols-12 lg:gap-12 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-[#EF4444]">
              Live Small-Batch French Tuition · A1 through DALF C2
            </p>
            <h1 className="font-display mt-4 text-[clamp(2.25rem,4.2vw,3.65rem)] leading-[1.08] font-semibold tracking-tight text-slate-900">
              Learn French with structure, warmth, and daily rhythm.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              French Guru brings together live conversation batches, downloadable grammar dossiers,
              daily 5-minute practice drills, and graded DELF/DALF mock exams inside one focused
              learning workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (user ? onOpenDashboard() : onOpenAuth('signup'))}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F2357] whitespace-nowrap"
              >
                Start Learning
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowPlacement(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                Take Placement Test
              </button>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Free 10-question level check · Flexible monthly or full-course enrollment ·{' '}
              <a href="#contact" className="font-medium text-[#1E3A8A] hover:underline">
                Book a free trial
              </a>
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <img
                src={HERO_IMAGE}
                alt="Sunlit Parisian-inspired French Guru study room with open books and notebooks"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent p-6 text-white">
                <p className="font-display text-lg font-medium">
                  “Le plaisir d’apprendre, conversation et grammaire.”
                </p>
                <p className="mt-1 text-xs text-slate-200">
                  Morning &amp; evening cohorts · Zoom &amp; Google Meet live rooms
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width factual highlight strip */}
        <div className="border-t border-slate-200 bg-[#F8FAFC]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-slate-200 px-6 md:grid-cols-4">
            <div className="py-5 pr-4">
              <div className="font-mono-num text-xl font-semibold text-[#1E3A8A]">A1 – C2</div>
              <div className="mt-0.5 text-xs text-slate-600">CEFR aligned curriculum</div>
            </div>
            <div className="px-4 py-5">
              <div className="font-mono-num text-xl font-semibold text-[#1E3A8A]">6 – 10</div>
              <div className="mt-0.5 text-xs text-slate-600">Learners per live batch</div>
            </div>
            <div className="px-4 py-5">
              <div className="font-mono-num text-xl font-semibold text-[#1E3A8A]">
                {Math.max(studentCount, 4)}+ Active
              </div>
              <div className="mt-0.5 text-xs text-slate-600">Students in current cohorts</div>
            </div>
            <div className="py-5 pl-4">
              <div className="font-mono-num text-xl font-semibold text-[#1E3A8A]">5 min</div>
              <div className="mt-0.5 text-xs text-slate-600">Daily practice habit builder</div>
            </div>
          </div>
        </div>
      </section>

      {/* Course Tiers Overview */}
      <section id="courses" className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#EF4444]">Structured Progression</p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Course tiers for every stage of fluency
            </h2>
          </div>
          <p className="max-w-sm text-sm text-slate-600">
            Every track combines live speaking labs, downloadable PDFs, audio clips, and graded
            assessments.
          </p>
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {courses.map((course) => (
            <article
              key={course.id}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
            >
              <div className="aspect-4/3 w-full overflow-hidden bg-slate-100">
                <img
                  src={course.imageUrl}
                  alt={course.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-[#1E3A8A]">{course.levelCode}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{course.durationWeeks} weeks</span>
                  {course.moduleCount ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{course.moduleCount} modules</span>
                    </>
                  ) : null}
                </div>
                <h3 className="font-display mt-2 text-xl font-semibold text-slate-900">
                  {course.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{course.description}</p>
                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                  {course.syllabusSummary}
                </p>

                <div className="mt-auto pt-6">
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                    <div>
                      <span className="font-mono-num text-lg font-semibold text-slate-900">
                        {formatMoney(course.priceMonthlyCents, course.currency)}
                      </span>
                      <span className="text-xs text-slate-500">/mo</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectCourse(course, 'monthly')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A8A] hover:underline"
                    >
                      Enroll now
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <div className="grid gap-10 md:grid-cols-3">
            <div>
              <BookOpen className="h-5 w-5 text-[#1E3A8A]" />
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                01. Curated Learning Hub
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Protected PDF grammar guides, recorded video lessons, conjugation cheat-sheets, and
                audio listening dialogues organized cleanly by level.
              </p>
            </div>
            <div>
              <Calendar className="h-5 w-5 text-[#1E3A8A]" />
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                02. Daily 5-Minute Drills
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Build an unbreakable streak with flashcards, fill-in-the-blank exercises, and
                spaced-repetition review for vocabulary you missed.
              </p>
            </div>
            <div>
              <Award className="h-5 w-5 text-[#1E3A8A]" />
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                03. Graded Exams &amp; Certificates
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Receive personal teacher remarks on unit assignments and download verified PDF
                completion certificates as you finish each level.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Plans */}
      <section id="pricing" className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-medium text-[#EF4444]">Transparent Tuition</p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Simple plans for steady progress
            </h2>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
            role="group"
            aria-label="Select billing cadence"
          >
            <button
              type="button"
              onClick={() => setBilling('monthly')}
              className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                billing === 'monthly'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBilling('full_course')}
              className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                billing === 'full_course'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full Course (Save ~20%)
            </button>
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {courses.map((course, idx) => {
            const highlighted = idx === 1;
            const amount =
              billing === 'full_course' ? course.priceCourseCents : course.priceMonthlyCents;
            return (
              <div
                key={course.id}
                className={`flex flex-col rounded-xl border p-7 ${
                  highlighted
                    ? 'border-[#1E3A8A] bg-white shadow-sm'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1E3A8A]">{course.tierLabel}</span>
                  {highlighted && <span className="font-medium text-[#EF4444]">Most Popular</span>}
                </div>
                <h3 className="font-display mt-2 text-2xl font-semibold text-slate-900">
                  {course.title}
                </h3>
                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-mono-num text-3xl font-semibold text-slate-900">
                    {formatMoney(amount, course.currency)}
                  </span>
                  <span className="text-xs text-slate-500">
                    {billing === 'full_course' ? 'one-time access' : 'per month'}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Card (Stripe) &amp; UPI (Razorpay) accepted · Instant PDF receipt
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-slate-100 pt-6 text-sm text-slate-700">
                  {(course.featuresJson ?? []).map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-8">
                  <button
                    type="button"
                    onClick={() => onSelectCourse(course, billing)}
                    className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                      highlighted
                        ? 'bg-[#1E3A8A] text-white hover:bg-[#0F2357]'
                        : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    Enroll in {course.levelCode}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Teacher Bio & Testimonials */}
      <section id="teacher" className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="aspect-3/4 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <img
                  src={TEACHER_IMAGE}
                  alt="Claire Dubois, Lead French Instructor at French Guru"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-xs font-medium text-[#EF4444]">Lead Instructor</p>
              <h2 className="font-display mt-2 text-3xl font-semibold text-slate-900 sm:text-4xl">
                Meet Claire Dubois
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                FLE Certified Educator · 11 years teaching DELF/DALF candidates · Alliance Française alumna
              </p>
              <p className="mt-5 text-base leading-relaxed text-slate-600">
                After a decade guiding university students, designers, and diplomats through
                official French certifications across Paris, London, and Mumbai, Claire created
                French Guru to replace rushed textbook memorization with calm, structured habit
                building. Every curriculum module is personally authored and paired with live
                feedback.
              </p>

              <div className="mt-8 grid gap-6 border-t border-slate-200 pt-8 sm:grid-cols-2">
                {TESTIMONIALS.slice(0, 2).map((t) => (
                  <blockquote key={t.name}>
                    <p className="text-sm leading-relaxed text-slate-700">“{t.quote}”</p>
                    <footer className="mt-3 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{t.name}</span> · {t.role},{' '}
                      {t.location} · <span className="text-[#1E3A8A]">{t.track}</span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-12 border-t border-slate-200 pt-8">
            <blockquote className="max-w-3xl">
              <p className="font-display text-xl leading-relaxed text-slate-800 italic">
                “{TESTIMONIALS[2].quote}”
              </p>
              <footer className="mt-3 text-xs text-slate-500">
                <span className="font-semibold text-slate-900">{TESTIMONIALS[2].name}</span> ·{' '}
                {TESTIMONIALS[2].role}, {TESTIMONIALS[2].location} ·{' '}
                <span className="text-[#1E3A8A]">{TESTIMONIALS[2].track}</span>
              </footer>
            </blockquote>
          </div>
        </div>
      </section>

      {/* FAQ & Contact/Inquiry Split */}
      <section id="faq" className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-medium text-[#EF4444]">Questions &amp; Answers</p>
            <h2 className="font-display mt-2 text-3xl font-semibold text-slate-900">
              Frequently asked questions
            </h2>
            <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-slate-900 transition-colors hover:text-[#1E3A8A]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                          open ? 'rotate-180 text-[#1E3A8A]' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <p className="pb-4 text-sm leading-relaxed text-slate-600">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div id="contact" className="lg:col-span-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
              <p className="text-xs font-medium text-[#EF4444]">Free Trial &amp; Admissions</p>
              <h2 className="font-display mt-1 text-2xl font-semibold text-slate-900">
                Book a free trial class
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Share your goals and preferred schedule. An advisor will reply with upcoming cohort
                timings.
              </p>

              <form onSubmit={handleInquiry} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="inq-name" className="block text-xs font-medium text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="inq-name"
                      type="text"
                      required
                      value={inquiryName}
                      onChange={(e) => setInquiryName(e.target.value)}
                      placeholder="Rohan Mehta"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="inq-email" className="block text-xs font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="inq-email"
                      type="email"
                      required
                      value={inquiryEmail}
                      onChange={(e) => setInquiryEmail(e.target.value)}
                      placeholder="rohan@example.com"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="inq-phone" className="block text-xs font-medium text-slate-700">
                      Phone / WhatsApp (Optional)
                    </label>
                    <input
                      id="inq-phone"
                      type="tel"
                      value={inquiryPhone}
                      onChange={(e) => setInquiryPhone(e.target.value)}
                      placeholder="+91 98000 00000"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="inq-level" className="block text-xs font-medium text-slate-700">
                      Level Interest
                    </label>
                    <select
                      id="inq-level"
                      value={inquiryLevel}
                      onChange={(e) => setInquiryLevel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                    >
                      <option>Beginner A1/A2</option>
                      <option>Intermediate B1/B2</option>
                      <option>DELF / DALF Exam Prep</option>
                      <option>Not sure yet (Need guidance)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="inq-msg" className="block text-xs font-medium text-slate-700">
                    Learning Goals
                  </label>
                  <textarea
                    id="inq-msg"
                    rows={3}
                    required
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    placeholder="Preparing for DELF B1, relocating to France, or building conversation confidence..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>

                {inquiryStatus === 'success' && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Inquiry received! Our team will reach out shortly with trial class slots.</span>
                  </div>
                )}

                {inquiryStatus === 'error' && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                    <span>{inquiryError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={inquiryLoading}
                  className="w-full rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F2357] disabled:opacity-50"
                >
                  {inquiryLoading ? 'Sending...' : 'Request Free Trial'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-8 text-xs text-slate-500 sm:flex-row sm:items-center">
          <div>
            <span className="font-display text-sm font-semibold text-[#1E3A8A]">French Guru by Akhil</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Structured French Tuition &amp; Exam Preparation</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={scrollToCourses} className="hover:text-slate-900">
              Courses
            </button>
            <button type="button" onClick={() => setShowPlacement(true)} className="hover:text-slate-900">
              Placement Test
            </button>
            <button type="button" onClick={() => onOpenAuth('login')} className="hover:text-slate-900">
              Portal Sign In
            </button>
            <span>© {new Date().getFullYear()} French Guru</span>
          </div>
        </div>
      </footer>

      {showPlacement && (
        <PlacementTestModal
          onClose={() => setShowPlacement(false)}
          onSelectLevel={(levelCode) => {
            const match = courses.find((c) => c.levelCode === levelCode) || courses[0];
            if (match) onSelectCourse(match, 'monthly');
          }}
        />
      )}
    </div>
  );
}
