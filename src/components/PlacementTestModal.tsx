import { useState } from 'react';
import { X, ArrowRight, RotateCcw, CheckCircle2 } from 'lucide-react';
import { PLACEMENT_QUESTIONS } from '../data/frenchContent.ts';

interface PlacementTestModalProps {
  onClose: () => void;
  onSelectLevel: (levelCode: string) => void;
}

export function PlacementTestModal({ onClose, onSelectLevel }: PlacementTestModalProps) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [finished, setFinished] = useState(false);

  const current = PLACEMENT_QUESTIONS[step];
  const score = PLACEMENT_QUESTIONS.reduce(
    (acc, q) => acc + (answers[q.id] === q.answerIndex ? 1 : 0),
    0,
  );

  const recommendation =
    score >= 8
      ? {
          code: 'B1/B2',
          label: 'Intermediate Fluency (B1)',
          summary:
            'You already grasp core tenses, pronouns, and nuance. Join our Intermediate track to build effortless speaking fluency.',
        }
      : score >= 5
        ? {
            code: 'A1/A2',
            label: 'Upper Beginner (A2)',
            summary:
              'You know essential greetings and basic verbs. Start in Foundations A1/A2 (Module 2–3) to lock in past tense and listening confidence.',
          }
        : {
            code: 'A1/A2',
            label: 'Foundations Beginner (A1)',
            summary:
              'A fresh start is the best advantage! Build crystal-clear pronunciation and everyday speaking habits from Module 1.',
        };

  const handleSelect = (optionIdx: number) => {
    setAnswers((prev) => ({ ...prev, [current.id]: optionIdx }));
  };

  const handleNext = () => {
    if (step < PLACEMENT_QUESTIONS.length - 1) {
      setStep(step + 1);
    } else {
      setFinished(true);
    }
  };

  const handleReset = () => {
    setAnswers({});
    setStep(0);
    setFinished(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="placement-title"
    >
      <div className="relative w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close placement test"
          className="absolute top-5 right-5 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        {!finished ? (
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>CEFR Placement Check</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Question {step + 1} of {PLACEMENT_QUESTIONS.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>Level {current.level}</span>
            </div>

            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-[#1E3A8A] transition-all duration-200"
                style={{ width: `${((step + 1) / PLACEMENT_QUESTIONS.length) * 100}%` }}
              />
            </div>

            <h2
              id="placement-title"
              className="font-display mt-6 text-xl font-semibold text-slate-900 sm:text-2xl"
            >
              {current.question}
            </h2>

            <div className="mt-6 space-y-2.5">
              {current.options.map((opt, idx) => {
                const selected = answers[current.id] === idx;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelect(idx)}
                    className={`flex w-full items-center justify-between rounded-lg border px-4 py-3.5 text-left text-sm font-medium transition-colors ${
                      selected
                        ? 'border-[#1E3A8A] bg-[#EFF4FF] text-[#1E3A8A]'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>{opt}</span>
                    <span className="font-mono-num text-xs text-slate-400">
                      {String.fromCharCode(65 + idx)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex items-center justify-between gap-4 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={answers[current.id] === undefined}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0F2357] disabled:opacity-40"
              >
                {step === PLACEMENT_QUESTIONS.length - 1 ? 'See Recommendation' : 'Next Question'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#EFF4FF] text-[#1E3A8A]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Your Score <span aria-hidden="true">·</span>{' '}
              <span className="font-mono-num font-semibold text-slate-900">
                {score} / {PLACEMENT_QUESTIONS.length}
              </span>
            </p>
            <h2
              id="placement-title"
              className="font-display mt-2 text-2xl font-semibold text-slate-900"
            >
              Recommended: {recommendation.label}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{recommendation.summary}</p>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                Retake Quiz
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectLevel(recommendation.code);
                  onClose();
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F2357]"
              >
                Explore {recommendation.code} Track
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
