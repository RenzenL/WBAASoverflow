import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  KeyRound,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useExamData } from '../context/ExamDataContext';
import { computeMockAnalytics, formatDurationHuman } from '../utils/scoring';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    manifest,
    questions,
    practiceAttempts,
    bookmarks,
    keyedCount,
    solvedCount,
    bookmarkedCount,
    activeMocks,
    mockResults,
    deleteMockResult,
  } = useExamData();

  const totalQuestions = manifest?.total_questions ?? questions.length;
  const tests = manifest?.tests ?? [];
  const yearRangeLabel = useMemo(() => {
    if (tests.length === 0) return 'PYQ Archive';
    const years = tests.map((t) => t.year).sort((a, b) => a - b);
    if (years.length === 1) return `${years[0]}`;
    return `${years[0]}–${years[years.length - 1]}`;
  }, [tests]);

  const subjectStats = useMemo(() => {
    if (!manifest) return [];
    return Object.entries(manifest.subjects).map(([subjectName, meta]) => {
      const subQuestions = questions.filter((q) => q.subject === subjectName);
      const attempted = subQuestions.filter((q) => Boolean(practiceAttempts[q.id])).length;
      const keyed = subQuestions.filter((q) => q.correct_option !== null).length;
      const marked = subQuestions.filter((q) => Boolean(bookmarks[q.id])).length;
      const pct = meta.total > 0 ? Math.round((attempted / meta.total) * 100) : 0;
      return {
        name: subjectName,
        total: meta.total,
        topics: Object.entries(meta.topics),
        attempted,
        keyed,
        marked,
        pct,
      };
    });
  }, [manifest, questions, practiceAttempts, bookmarks]);

  const recentResults = useMemo(() => {
    return mockResults.slice(0, 5).map((res) => {
      const paperQs = questions.filter((q) => q.year === res.year);
      const analytics = computeMockAnalytics(paperQs, res.answers);
      return { result: res, analytics };
    });
  }, [mockResults, questions]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Header / Hero */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900">
              <Sparkles className="w-3.5 h-3.5" />
              WBPSC · WBAAS Prelims PYQ Archive ({yearRangeLabel} · {tests.length} Papers)
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {manifest?.exam ?? 'West Bengal Audit & Accounts Service (WBAAS) Prelims'}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              GATE Overflow–style topic-wise practice bank, timed 150-minute CBT mock tests with
              −0.333 negative marking, KaTeX math rendering, and a built-in Answer Key workbench.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/practice"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              Topic-Wise Practice
            </Link>
            <Link
              to="/mock"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-100 transition-colors"
            >
              <ClipboardCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Full Mock Tests
            </Link>
          </div>
        </div>
      </section>

      {/* Overview KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wide">
            <span>Total PYQ Bank</span>
            <FileText className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {totalQuestions}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">questions</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Across 6 subjects &amp; {Object.values(manifest?.subjects ?? {}).reduce((a, s) => a + Object.keys(s.topics).length, 0)} topics
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wide">
            <span>Full PYQ Papers</span>
            <ClipboardCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {tests.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              papers ({yearRangeLabel})
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            200 Qs · 150 min · +1 / −0.333 each
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wide">
            <span>Practice Progress</span>
            <CheckCircle2 className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {solvedCount}
            </span>
            <span className="text-sm font-mono text-slate-400">/ {totalQuestions}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{totalQuestions ? Math.round((solvedCount / totalQuestions) * 100) : 0}% practiced</span>
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
              <Bookmark className="w-3 h-3 fill-current" />
              {bookmarkedCount} saved
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wide">
            <span>Answer Key Coverage</span>
            <KeyRound className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {keyedCount}
            </span>
            <span className="text-sm font-mono text-slate-400">/ {totalQuestions}</span>
          </div>
          <Link
            to="/admin"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            {keyedCount === 0 ? 'Add official WBPSC keys' : 'Manage / export keys'}
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </section>

      {/* Full-Length PYQ Papers Quick Launch */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Full-Length PYQ Mock Tests
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Authentic 2.5-hour CBT interface with 1–200 question palette &amp; section analytics.
            </p>
          </div>
          <Link
            to="/mock"
            className="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
          >
            All tests <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {tests.map((test) => {
            const active = activeMocks[test.id];
            const paperQs = questions.filter((q) => q.year === test.year);
            const paperKeyed = paperQs.filter((q) => q.correct_option !== null).length;
            const latestResult = mockResults.find((r) => r.testId === test.id);
            const latestScore = latestResult
              ? computeMockAnalytics(paperQs, latestResult.answers).overall
              : null;

            return (
              <div
                key={test.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                        PYQ {test.year} · Series {test.series}
                      </span>
                      <h3 className="mt-1.5 text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        WBAAS {test.year} Prelims Full Paper
                      </h3>
                    </div>
                    {active && (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        In Progress
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      {test.questions} Questions
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {test.duration_minutes} mins
                    </span>
                    <span>
                      Marks: +{test.full_marks / test.questions} / −{test.negative_marking}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      Keys: {paperKeyed}/{test.questions}
                    </span>
                  </div>

                  {latestScore && (
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Last attempt: <strong>{latestScore.attempted}/{latestScore.total}</strong> attempted
                      </span>
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        Score: {latestScore.netScore.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate(`/mock/${test.id}`)}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    {active ? 'Resume Mock Test' : 'Start Timed Mock'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/practice?year=${test.year}`)}
                    className="px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Browse Qs
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subject-wise Progress Bars */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Subject-Wise Progress
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Click any subject to open its topic-wise question bank.
            </p>
          </div>
          <Link
            to="/practice"
            className="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
          >
            Open Practice Bank <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjectStats.map((sub) => (
            <button
              key={sub.name}
              type="button"
              onClick={() => navigate(`/practice?subject=${encodeURIComponent(sub.name)}`)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all group cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-snug">
                    {sub.name}
                  </h3>
                  <span className="shrink-0 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {sub.total} Qs
                  </span>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {sub.attempted} / {sub.total} practiced
                    </span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {sub.pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
                      style={{ width: `${sub.pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400">
                <span>{sub.topics.length} topics</span>
                <div className="flex items-center gap-2.5">
                  <span>Keys: {sub.keyed}/{sub.total}</span>
                  {sub.marked > 0 && (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      ★ {sub.marked}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Mock Attempts */}
      {recentResults.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Recent Mock Test Attempts
          </h2>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-semibold">Paper</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Attempted</th>
                  <th className="px-4 py-3 font-semibold">Score</th>
                  <th className="px-4 py-3 font-semibold">Accuracy</th>
                  <th className="px-4 py-3 font-semibold">Time Spent</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentResults.map(({ result, analytics }) => (
                  <tr key={result.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      WBAAS {result.year} Prelims (Series {result.series})
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(result.submittedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {analytics.overall.attempted}/{analytics.overall.total}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      {analytics.overall.netScore.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {analytics.overall.accuracy !== null
                        ? `${analytics.overall.accuracy.toFixed(1)}%`
                        : 'Pending keys'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {formatDurationHuman(result.timeSpentSeconds)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/mock/${result.testId}?result=${result.id}`)}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        View Report
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMockResult(result.id)}
                        className="text-slate-400 hover:text-rose-500 p-1 align-middle cursor-pointer"
                        title="Delete attempt"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
