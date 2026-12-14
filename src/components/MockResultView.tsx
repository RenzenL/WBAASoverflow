import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  KeyRound,
  MinusCircle,
  RotateCcw,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  OPTION_KEYS,
  type MockTestResult,
  type OptionKey,
  type Question,
} from '../types/exam';
import { computeMockAnalytics, formatDurationHuman } from '../utils/scoring';
import { useExamData } from '../context/ExamDataContext';
import { MathText } from './MathText';
import { DiagramSlot } from './DiagramSlot';

interface MockResultViewProps {
  result: MockTestResult;
  questions: Question[];
  onRetake: () => void;
}

type ReviewFilter = 'all' | 'correct' | 'wrong' | 'unattempted' | 'unkeyed' | 'marked';

export const MockResultView: React.FC<MockResultViewProps> = ({
  result,
  questions,
  onRetake,
}) => {
  const { setAnswerKey } = useExamData();
  const [breakdownTab, setBreakdownTab] = useState<'subject' | 'topic'>('subject');
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [reviewSubject, setReviewSubject] = useState<string>('all');
  const [reviewPage, setReviewPage] = useState(1);

  const analytics = useMemo(
    () => computeMockAnalytics(questions, result.answers),
    [questions, result.answers]
  );

  const { overall, bySubject, byTopic } = analytics;
  const rows = breakdownTab === 'subject' ? bySubject : byTopic;

  const filteredReview = useMemo(() => {
    return questions.filter((q) => {
      if (reviewSubject !== 'all' && q.subject !== reviewSubject) return false;
      const entry = result.answers[q.id];
      const sel = entry?.selectedOption ?? null;
      const key = q.correct_option;

      switch (reviewFilter) {
        case 'correct':
          return sel !== null && key !== null && sel === key;
        case 'wrong':
          return sel !== null && key !== null && sel !== key;
        case 'unattempted':
          return sel === null;
        case 'unkeyed':
          return key === null;
        case 'marked':
          return Boolean(entry?.markedForReview);
        default:
          return true;
      }
    });
  }, [questions, result.answers, reviewFilter, reviewSubject]);

  const PAGE_SIZE = 20;
  const totalPages = Math.max(1, Math.ceil(filteredReview.length / PAGE_SIZE));
  const safePage = Math.min(reviewPage, totalPages);
  const visibleReview = filteredReview.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleQuickSetKey = (questionId: string, opt: OptionKey) => {
    setAnswerKey(questionId, opt);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/mock"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Mock Tests
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            WBAAS {result.year} Prelims (Series {result.series}) — Result &amp; Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Submitted on {new Date(result.submittedAt).toLocaleString()}
            {result.autoSubmitted ? ' (Auto-submitted on timeout)' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Retake Paper
          </button>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <KeyRound className="w-4 h-4" />
            Answer Key Editor
          </Link>
        </div>
      </div>

      {/* Missing answer key notice */}
      {overall.unkeyedTotal > 0 && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900 dark:text-amber-200 space-y-1">
            <div className="font-semibold">
              {overall.unkeyedTotal} of {overall.total} questions do not have an answer key yet
              {overall.unkeyedAttempted > 0
                ? ` (${overall.unkeyedAttempted} of your attempted answers are awaiting keys)`
                : ''}
              .
            </div>
            <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
              Scores below are calculated from the{' '}
              <strong>{overall.total - overall.unkeyedTotal}</strong> keyed questions using +1 for
              correct and −0.333 for wrong. You can set missing answer keys directly in the Review
              section below or in{' '}
              <Link to="/admin" className="underline font-semibold">
                Answer Key Mode
              </Link>{' '}
              — your score will recalculate immediately!
            </p>
          </div>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
            <span>Net Score</span>
            <Trophy className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
              {overall.netScore.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400">
              / {overall.maxEvaluatedMarks} evaluated
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
            +{overall.positiveMarks.toFixed(2)} − {overall.negativeMarks.toFixed(2)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
            <span>Accuracy</span>
            <Target className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {overall.accuracy !== null ? `${overall.accuracy.toFixed(1)}%` : '—'}
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {overall.correct} correct · {overall.wrong} wrong
            {overall.unkeyedAttempted > 0 ? ` · ${overall.unkeyedAttempted} unkeyed` : ''}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
            <span>Attempt Summary</span>
            <CheckCircle2 className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {overall.attempted}
            </span>
            <span className="text-sm font-mono text-slate-400">/ {overall.total}</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {overall.unattempted} unattempted ({Math.round((overall.attempted / overall.total) * 100)}
            % attempted)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
            <span>Time Spent</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatDurationHuman(result.timeSpentSeconds)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Out of {Math.round(result.durationSeconds / 60)} mins allowed
          </div>
        </div>
      </div>

      {/* Subject-wise & Topic-wise Performance Breakdown Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Performance Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Detailed marks and accuracy across subjects and topics.
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setBreakdownTab('subject')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                breakdownTab === 'subject'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Subject-Wise ({bySubject.length})
            </button>
            <button
              type="button"
              onClick={() => setBreakdownTab('topic')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                breakdownTab === 'topic'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Topic-Wise ({byTopic.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 font-semibold">
                  {breakdownTab === 'subject' ? 'Subject' : 'Topic'}
                </th>
                {breakdownTab === 'topic' && (
                  <th className="px-4 py-3 font-semibold">Subject</th>
                )}
                <th className="px-4 py-3 font-semibold text-right">Total</th>
                <th className="px-4 py-3 font-semibold text-right">Attempted</th>
                <th className="px-4 py-3 font-semibold text-right">Correct</th>
                <th className="px-4 py-3 font-semibold text-right">Wrong</th>
                <th className="px-4 py-3 font-semibold text-right">Unkeyed</th>
                <th className="px-4 py-3 font-semibold text-right">Accuracy</th>
                <th className="px-4 py-3 font-semibold text-right">Net Marks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs">
              {rows.map((row) => (
                <tr
                  key={`${row.subject ?? ''}-${row.name}`}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3 font-sans font-semibold text-slate-900 dark:text-white text-sm">
                    {row.name}
                  </td>
                  {breakdownTab === 'topic' && (
                    <td className="px-4 py-3 font-sans text-xs text-slate-500 dark:text-slate-400">
                      {row.subject}
                    </td>
                  )}
                  <td className="px-4 py-3 text-right">{row.total}</td>
                  <td className="px-4 py-3 text-right">{row.attempted}</td>
                  <td className="px-4 py-3 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                    {row.correct}
                  </td>
                  <td className="px-4 py-3 text-right text-rose-600 dark:text-rose-400 font-semibold">
                    {row.wrong}
                  </td>
                  <td className="px-4 py-3 text-right text-amber-600 dark:text-amber-400">
                    {row.unkeyedAttempted > 0 ? `${row.unkeyedAttempted} att.` : row.unkeyedTotal > 0 ? `${row.unkeyedTotal} tot.` : '0'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {row.accuracy !== null ? `${row.accuracy.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-indigo-600 dark:text-indigo-400">
                    {row.netScore.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Full Question-by-Question Review Mode */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Full Paper Review ({filteredReview.length} questions)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Inspect every response alongside official answers or tag missing keys inline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `All (${overall.total})`],
                ['correct', `Correct (${overall.correct})`],
                ['wrong', `Wrong (${overall.wrong})`],
                ['unattempted', `Skipped (${overall.unattempted})`],
                ['unkeyed', `Unkeyed (${overall.unkeyedTotal})`],
                ['marked', 'Marked'],
              ] as Array<[ReviewFilter, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setReviewFilter(val);
                  setReviewPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  reviewFilter === val
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}

            <select
              value={reviewSubject}
              onChange={(e) => {
                setReviewSubject(e.target.value);
                setReviewPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Subjects</option>
              {bySubject.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {visibleReview.map((q) => {
            const entry = result.answers[q.id];
            const selected = entry?.selectedOption ?? null;
            const correct = q.correct_option;
            const isCorrect = selected !== null && correct !== null && selected === correct;
            const isWrong = selected !== null && correct !== null && selected !== correct;

            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded font-mono text-xs font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                      Q{q.question_number}
                    </span>
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                      {q.subject}
                    </span>
                    <span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {q.topic}
                    </span>
                    {entry?.markedForReview && (
                      <span className="px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                        Marked for Review
                      </span>
                    )}
                  </div>

                  {/* Outcome badge */}
                  <div className="text-xs font-semibold">
                    {selected === null ? (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <MinusCircle className="w-3.5 h-3.5" />
                        Unattempted (0)
                      </span>
                    ) : correct === null ? (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Your choice: {selected} · Key Pending
                      </span>
                    ) : isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Correct (+{q.marks})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                        <XCircle className="w-3.5 h-3.5" />
                        Wrong (−{q.negative_marks})
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-sm sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                  <MathText text={q.question_text} />
                </div>

                {q.has_diagram && <DiagramSlot questionId={q.id} />}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {OPTION_KEYS.map((key) => {
                    const isUserPick = selected === key;
                    const isRight = correct === key;
                    let cls =
                      'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40';
                    if (isRight) {
                      cls =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100';
                    } else if (isUserPick && isWrong) {
                      cls =
                        'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100';
                    } else if (isUserPick && correct === null) {
                      cls =
                        'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100';
                    }

                    return (
                      <div
                        key={key}
                        className={`rounded-lg border px-3 py-2 text-sm flex items-start gap-2.5 ${cls}`}
                      >
                        <span className="font-mono text-xs font-bold mt-0.5">{key}.</span>
                        <span className="flex-1">
                          <MathText text={q.options[key]} />
                        </span>
                        {isUserPick && (
                          <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10 shrink-0">
                            Yours
                          </span>
                        )}
                        {isRight && (
                          <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                            Key
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-500 dark:text-slate-400 mr-1.5">
                      Explanation:
                    </span>
                    <MathText text={q.explanation} />
                  </div>
                )}

                {/* Quick inline key tagger if missing */}
                {correct === null && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      Quick-set answer key (updates score immediately):
                    </span>
                    {OPTION_KEYS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleQuickSetKey(q.id, opt)}
                        className="w-7 h-7 rounded font-mono font-semibold border border-slate-300 dark:border-slate-700 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Review pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Previous Page
            </button>
            <span className="text-xs font-mono text-slate-500">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setReviewPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Next Page
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
