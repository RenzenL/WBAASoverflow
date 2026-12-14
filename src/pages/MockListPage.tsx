import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  FileText,
  KeyRound,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useExamData } from '../context/ExamDataContext';
import { computeMockAnalytics, formatDuration, formatDurationHuman } from '../utils/scoring';

export const MockListPage: React.FC = () => {
  const navigate = useNavigate();
  const { manifest, questions, activeMocks, clearActiveMock, mockResults, deleteMockResult } =
    useExamData();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Full-Length Timed Mock Tests
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Simulate real WBAAS Prelims exam conditions with a 150-minute countdown timer, 1–200
          color-coded question palette, and subject/topic analytics.
        </p>
      </div>

      {/* Exam Instructions Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          WBAAS Prelims CBT Marking &amp; Rules
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-100 dark:border-slate-800">
            <div className="font-semibold text-slate-900 dark:text-white">200 Questions · 150 Min</div>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5 text-xs">
              2 hours 30 minutes countdown with pause/resume and auto-submit on timeout.
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-100 dark:border-slate-800">
            <div className="font-semibold text-slate-900 dark:text-white">+1 / −0.333 Marking</div>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5 text-xs">
              +1 mark for each correct answer, −0.333 negative penalty for wrong answers, 0 for
              unattempted.
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-100 dark:border-slate-800">
            <div className="font-semibold text-slate-900 dark:text-white">Auto-Saved Progress</div>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5 text-xs">
              Your responses and timer persist in localStorage so refreshing never loses your test.
            </p>
          </div>
        </div>
      </div>

      {/* Papers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {(manifest?.tests ?? []).map((test) => {
          const active = activeMocks[test.id];
          const paperQs = questions.filter((q) => q.year === test.year);
          const keyedCount = paperQs.filter((q) => q.correct_option !== null).length;
          const activeAnswered = active
            ? Object.values(active.answers).filter((a) => a.selectedOption !== null).length
            : 0;

          return (
            <div
              key={test.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-5 shadow-2xs"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                      PYQ {test.year} · Series {test.series}
                    </span>
                    <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
                      WBAAS {test.year} Prelims
                    </h2>
                  </div>
                  <span className="text-xs font-mono px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {test.full_marks} Marks
                  </span>
                </div>

                <div className="flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    {test.questions} Questions
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {test.duration_minutes} mins
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5" />
                    Keys: {keyedCount}/{test.questions}
                  </span>
                </div>

                {keyedCount < test.questions && (
                  <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {keyedCount === 0
                        ? 'Answer keys are not loaded yet. You can still take the full timed test and enter keys later in Review or Answer Key Mode to score it automatically.'
                        : `${test.questions - keyedCount} questions do not have answer keys yet; unkeyed questions will be clearly flagged in analytics.`}
                    </span>
                  </div>
                )}

                {active && (
                  <div className="rounded-lg bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-3.5 py-2.5 text-xs text-indigo-900 dark:text-indigo-200 flex items-center justify-between">
                    <div>
                      <div className="font-semibold">Session in progress</div>
                      <div className="mt-0.5 font-mono">
                        {activeAnswered}/{test.questions} answered ·{' '}
                        {formatDuration(active.remainingSeconds)} left
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => clearActiveMock(test.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      title="Discard saved session"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Discard
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate(`/mock/${test.id}`)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {active ? 'Resume Test' : 'Start 150-Min Test'}
                </button>
                <Link
                  to="/admin"
                  className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Set Keys
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Past Attempts */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-500" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Completed Test History
          </h2>
        </div>

        {mockResults.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No completed mock tests yet. Start any of the {manifest?.tests.length ?? 0} PYQ papers
            above to track your scores and subject-wise accuracy.
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-semibold">Paper</th>
                  <th className="px-4 py-3 font-semibold">Submitted</th>
                  <th className="px-4 py-3 font-semibold">Attempted</th>
                  <th className="px-4 py-3 font-semibold">Correct / Wrong</th>
                  <th className="px-4 py-3 font-semibold">Net Score</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {mockResults.map((res) => {
                  const paperQs = questions.filter((q) => q.year === res.year);
                  const { overall } = computeMockAnalytics(paperQs, res.answers);
                  return (
                    <tr key={res.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        WBAAS {res.year} · S-{res.series}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(res.submittedAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {overall.attempted}/{overall.total}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          +{overall.correct}
                        </span>{' '}
                        /{' '}
                        <span className="text-rose-600 dark:text-rose-400 font-semibold">
                          −{overall.wrong}
                        </span>
                        {overall.unkeyedAttempted > 0 && (
                          <span className="text-amber-600 dark:text-amber-400 ml-1">
                            ({overall.unkeyedAttempted} unkeyed)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {overall.netScore.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        {formatDurationHuman(res.timeSpentSeconds)}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/mock/${res.testId}?result=${res.id}`)}
                          className="px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 cursor-pointer"
                        >
                          Analytics &amp; Review
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMockResult(res.id)}
                          className="p-1 text-slate-400 hover:text-rose-500 align-middle cursor-pointer"
                          title="Delete attempt"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
