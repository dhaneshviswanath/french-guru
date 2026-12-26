import { useState, type FormEvent } from 'react';
import { X, CreditCard, Smartphone, CheckCircle2, Download, ShieldCheck, AlertCircle } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { downloadInvoicePdf } from '../lib/pdf.ts';
import { formatMoney, type CourseItem, type PaymentItem, type UserProfile } from '../types.ts';

interface CheckoutModalProps {
  course: CourseItem;
  initialPlan?: 'monthly' | 'full_course';
  user: UserProfile;
  onClose: () => void;
  onUnlocked: (payment: PaymentItem) => void;
}

export function CheckoutModal({
  course,
  initialPlan = 'monthly',
  user,
  onClose,
  onUnlocked,
}: CheckoutModalProps) {
  const [planType, setPlanType] = useState<'monthly' | 'full_course'>(initialPlan);
  const [method, setMethod] = useState<'card' | 'upi'>('card');
  const [cardName, setCardName] = useState(user.fullName);
  const [upiId, setUpiId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PaymentItem | null>(null);

  const amountCents =
    planType === 'full_course' ? course.priceCourseCents : course.priceMonthlyCents;

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (method === 'upi' && !upiId.includes('@')) {
      setError('Please enter a valid UPI ID (e.g., name@okaxis).');
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/checkout/complete', {
        method: 'POST',
        body: JSON.stringify({
          courseId: course.id,
          planType,
          paymentMethod: method,
          provider: method === 'upi' ? 'razorpay' : 'stripe',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Checkout failed.');
      }
      setReceipt(data.payment);
      onUnlocked(data.payment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process checkout.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-title"
    >
      <div className="relative w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close checkout"
          className="absolute top-5 right-5 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        {!receipt ? (
          <form onSubmit={handleCheckout}>
            <div className="text-xs text-slate-500">
              <span>Enrollment Checkout</span>
              <span aria-hidden="true"> · </span>
              <span>{course.levelCode}</span>
            </div>
            <h2
              id="checkout-title"
              className="font-display mt-1 text-2xl font-semibold text-slate-900"
            >
              {course.title}
            </h2>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPlanType('monthly')}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  planType === 'monthly'
                    ? 'border-[#1E3A8A] bg-[#EFF4FF] text-[#1E3A8A]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-medium">Monthly Plan</div>
                <div className="font-mono-num mt-1 text-lg font-semibold">
                  {formatMoney(course.priceMonthlyCents, course.currency)}
                  <span className="text-xs font-normal opacity-75">/mo</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPlanType('full_course')}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  planType === 'full_course'
                    ? 'border-[#1E3A8A] bg-[#EFF4FF] text-[#1E3A8A]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-medium">Full Course Access</div>
                <div className="font-mono-num mt-1 text-lg font-semibold">
                  {formatMoney(course.priceCourseCents, course.currency)}
                </div>
              </button>
            </div>

            <div className="mt-5">
              <span className="block text-xs font-medium text-slate-700">Payment Method</span>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setMethod('card')}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    method === 'card'
                      ? 'border-[#1E3A8A] bg-white text-[#1E3A8A]'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <CreditCard className="h-4 w-4" />
                  Card (Stripe)
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('upi')}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    method === 'upi'
                      ? 'border-[#1E3A8A] bg-white text-[#1E3A8A]'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  UPI (Razorpay)
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {method === 'card' ? (
                <>
                  <div>
                    <label htmlFor="card-name" className="block text-xs font-medium text-slate-700">
                      Cardholder Name
                    </label>
                    <input
                      id="card-name"
                      type="text"
                      required
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                  <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                    Test mode checkout: confirming records a verified payment in PostgreSQL and
                    unlocks the course immediately. Live charges activate once Stripe webhook secrets
                    are configured in Settings.
                  </p>
                </>
              ) : (
                <div>
                  <label htmlFor="upi-id" className="block text-xs font-medium text-slate-700">
                    UPI ID
                  </label>
                  <input
                    id="upi-id"
                    type="text"
                    required
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="yourname@okhdfcbank"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Simulated Razorpay UPI confirmation for preview. Production webhook verification
                    is wired at <code className="font-mono text-[11px]">/api/webhooks/razorpay</code>.
                  </p>
                </div>
              )}
            </div>

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
              <div>
                <div className="text-xs text-slate-500">Total due today</div>
                <div className="font-mono-num text-xl font-semibold text-slate-900">
                  {formatMoney(amountCents, course.currency)}
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F2357] disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {loading ? 'Processing...' : 'Confirm & Unlock'}
              </button>
            </div>
          </form>
        ) : (
          <div>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 id="checkout-title" className="font-display mt-4 text-2xl font-semibold text-slate-900">
              Enrollment confirmed
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              You now have full access to <strong className="text-slate-900">{course.title}</strong>.
              Invoice <span className="font-mono-num font-medium">{receipt.invoiceNumber}</span> has
              been saved to your billing history.
            </p>

            <div className="mt-6 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {formatMoney(receipt.amountCents, receipt.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Method</span>
                <span className="font-medium text-slate-800 uppercase">
                  {receipt.paymentMethod} · {receipt.provider}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reference</span>
                <span className="font-mono-num text-slate-800">{receipt.providerRef}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => downloadInvoicePdf(receipt, user.fullName, user.email)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Download PDF Receipt
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F2357]"
              >
                Go to Learning Hub
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
