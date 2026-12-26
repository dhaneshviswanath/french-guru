import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Clock, LogOut } from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthView } from './components/AuthView.tsx';
import { StudentDashboard } from './components/StudentDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import type { CourseItem, PaymentItem, UserProfile } from './types.ts';

type View = 'landing' | 'auth' | 'student' | 'admin';

export default function App() {
  const [view, setView] = useState<View>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [studentCount, setStudentCount] = useState(4);
  const [checkoutTarget, setCheckoutTarget] = useState<{
    course: CourseItem;
    plan: 'monthly' | 'full_course';
  } | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const loadPublicOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/public/overview');
      if (!res.ok) return;
      const json = await res.json();
      setCourses(json.courses ?? []);
      setStudentCount(json.studentCount ?? 4);
    } catch (err) {
      console.error('Failed to load courses:', err);
    }
  }, []);

  const syncUserProfile = useCallback(
    async (requestedRole: 'student' | 'teacher' = 'student', fullName?: string) => {
      const res = await authFetch('/api/auth/sync', {
        method: 'POST',
        body: JSON.stringify({ requestedRole, fullName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not sync user account.');
      const synced: UserProfile = json.user;
      setUser(synced);
      return synced;
    },
    [],
  );

  useEffect(() => {
    loadPublicOverview();
  }, [loadPublicOverview]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const res = await authFetch('/api/me');
        if (res.ok) {
          const json = await res.json();
          setUser(json.user);
        } else if (res.status === 404) {
          const synced = await syncUserProfile('student', fbUser.displayName || undefined);
          setUser(synced);
        }
      } catch (err) {
        console.error('Session load error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [syncUserProfile]);

  const handleAuthSuccess = async (requestedRole: 'student' | 'teacher', fullName?: string) => {
    const synced = await syncUserProfile(requestedRole, fullName);
    if (synced.role === 'admin' || (synced.role === 'teacher' && synced.status === 'approved')) {
      setView('admin');
    } else {
      setView('student');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setUser(null);
    setView('landing');
  };

  const handleSelectCourse = (course: CourseItem, plan: 'monthly' | 'full_course') => {
    if (!user) {
      setCheckoutTarget({ course, plan });
      setAuthMode('signup');
      setView('auth');
      return;
    }
    setCheckoutTarget({ course, plan });
  };

  const handleOpenDashboard = () => {
    if (!user) {
      setAuthMode('login');
      setView('auth');
      return;
    }
    if (user.role === 'admin' || (user.role === 'teacher' && user.status === 'approved')) {
      setView('admin');
    } else {
      setView('student');
    }
  };

  const handlePaymentUnlocked = (_payment: PaymentItem) => {
    setRefreshSignal((s) => s + 1);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="font-display text-xl font-semibold text-[#1E3A8A]">French Guru by Akhil</div>
      </div>
    );
  }

  // Teacher Pending Approval gate
  if (user && user.role === 'teacher' && user.status === 'pending' && view !== 'landing') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[#EFF4FF] text-[#1E3A8A]">
            <Clock className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-5 text-2xl font-semibold text-slate-900">
            Account pending approval
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Thank you for registering as a French Guru educator, {user.fullName}. New teacher
            accounts stay in <strong>Pending Approval</strong> status until verified by the Primary
            Administrator.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setView('landing')}
              className="rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white"
            >
              Return to Homepage
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        initialMode={authMode}
        onBack={() => setView('landing')}
        onSuccess={async (role, fullName) => {
          await handleAuthSuccess(role, fullName);
          if (checkoutTarget) {
            setView('student');
          }
        }}
      />
    );
  }

  if (view === 'admin' && user && (user.role === 'admin' || user.role === 'teacher')) {
    return (
      <AdminDashboard
        user={user}
        onSignOut={handleSignOut}
        onBackHome={() => setView('landing')}
        onSwitchToStudent={() => setView('student')}
      />
    );
  }

  if (view === 'student' && user) {
    return (
      <>
        <StudentDashboard
          user={user}
          onUserUpdated={(patch) => setUser((prev) => (prev ? { ...prev, ...patch } : prev))}
          onSignOut={handleSignOut}
          onBackHome={() => setView('landing')}
          onOpenCheckout={(course) => setCheckoutTarget({ course, plan: 'monthly' })}
          onSwitchToAdmin={
            user.role === 'admin' || (user.role === 'teacher' && user.status === 'approved')
              ? () => setView('admin')
              : undefined
          }
          refreshSignal={refreshSignal}
        />
        {checkoutTarget && (
          <CheckoutModal
            course={checkoutTarget.course}
            initialPlan={checkoutTarget.plan}
            user={user}
            onClose={() => setCheckoutTarget(null)}
            onUnlocked={handlePaymentUnlocked}
          />
        )}
      </>
    );
  }

  return (
    <>
      <LandingPage
        courses={courses}
        user={user}
        studentCount={studentCount}
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setView('auth');
        }}
        onOpenDashboard={handleOpenDashboard}
        onSelectCourse={handleSelectCourse}
      />
      {checkoutTarget && user && (
        <CheckoutModal
          course={checkoutTarget.course}
          initialPlan={checkoutTarget.plan}
          user={user}
          onClose={() => setCheckoutTarget(null)}
          onUnlocked={(payment) => {
            handlePaymentUnlocked(payment);
            setView('student');
          }}
        />
      )}
    </>
  );
}
