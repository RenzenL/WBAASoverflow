import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Grid,
  Pause,
  Play,
  Send,
  X,
} from 'lucide-react';
import {
  OPTION_KEYS,
  type ActiveMockSession,
  type MockAnswerEntry,
  type MockTestResult,
  type OptionKey,
  type PaletteStatus,
  type Question,
} from '../types/exam';
import { useExamData } from '../context/ExamDataContext';
import { formatDuration, getPaletteStatus } from '../utils/scoring';
import { MathText } from '../components/MathText';
import { DiagramSlot } from '../components/DiagramSlot';
import { MockResultView } from '../components/MockResultView';

const PALETTE_STYLES: Record<PaletteStatus, string> = {
  not_visited:
    'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400',
  not_answered: 'bg-rose-500 border-rose-600 text-white hover:bg-rose-600',
  answered: 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700',
  marked: 'bg-purple-600 border-purple-700 text-white hover:bg-purple-700',
  answered_marked: 'bg-blue-600 border-blue-700 text-white hover:bg-blue-700',
};

export const MockTestPage: React.FC = () => {
  const { testId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const {
    manifest,
    questions: allMergedQuestions,
    activeMocks,
    mockResults,
    saveActiveMock,
    clearActiveMock,
    addMockResult,
    getTestQuestions,
  } = useExamData();

  const testMeta = useMemo(
    () => manifest?.tests.find((t) => t.id === testId) ?? null,
    [manifest, testId]
  );

  const [paperQuestions, setPaperQuestions] = useState<Question[]>([]);
  const [loadingPaper, setLoadingPaper] = useState(true);
  const [paletteDrawerOpen, setPaletteDrawerOpen] = useState(false);
  const [paletteFilter, setPaletteFilter] = useState<'all' | 'unanswered' | 'marked'>('all');
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const resultIdParam = searchParams.get('result');
  const viewingResult = useMemo(
    () => (resultIdParam ? mockResults.find((r) => r.id === resultIdParam) ?? null : null),
    [resultIdParam, mockResults]
  );

  // Load paper questions from public/data/full_tests/*.json (kept synced with custom keys)
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!testMeta) return;
      setLoadingPaper(true);
      const loaded = await getTestQuestions(testMeta.id);
      if (!cancelled) {
        setPaperQuestions(loaded);
        setLoadingPaper(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [testMeta, getTestQuestions, allMergedQuestions]);

  // Initialize or resume active session
  const [session, setSession] = useState<ActiveMockSession | null>(null);

  useEffect(() => {
    if (!testMeta || paperQuestions.length === 0 || viewingResult) return;

    const existing = activeMocks[testMeta.id];
    if (existing) {
      setSession(existing);
      return;
    }

    const firstQ = paperQuestions[0];
    const initial: ActiveMockSession = {
      testId: testMeta.id,
      startedAt: new Date().toISOString(),
      remainingSeconds: testMeta.duration_minutes * 60,
      currentIndex: 0,
      isPaused: false,
      answers: {
        [firstQ.id]: {
          selectedOption: null,
          visited: true,
          markedForReview: false,
        },
      },
    };
    setSession(initial);
    saveActiveMock(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testMeta?.id, paperQuestions.length, Boolean(viewingResult)]);

  // Persist session updates cleanly (never invoke parent setState inside a state updater)
  const sessionRef = useRef<ActiveMockSession | null>(null);
  sessionRef.current = session;

  const lastSavedKeyRef = useRef<string>('');
  useEffect(() => {
    if (!session || viewingResult) return;
    // Persist immediately on answer/navigation/pause changes, and every 5s on timer tick
    const structuralKey = `${session.testId}|${session.currentIndex}|${session.isPaused}|${Object.keys(session.answers).length}|${JSON.stringify(session.answers)}`;
    const isStructuralChange = structuralKey !== lastSavedKeyRef.current;
    if (isStructuralChange || session.remainingSeconds % 5 === 0) {
      lastSavedKeyRef.current = structuralKey;
      saveActiveMock(session);
    }
  }, [session, viewingResult, saveActiveMock]);

  const updateSession = useCallback(
    (updater: (prev: ActiveMockSession) => ActiveMockSession) => {
      setSession((prev) => (prev ? updater(prev) : prev));
    },
    []
  );

  const submitTest = useCallback(
    (autoSubmitted = false) => {
      const current = sessionRef.current;
      if (!current || !testMeta) return;
      const totalDuration = testMeta.duration_minutes * 60;
      const spent = Math.max(0, totalDuration - current.remainingSeconds);

      const newResult: MockTestResult = {
        id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        testId: testMeta.id,
        year: testMeta.year,
        series: testMeta.series,
        submittedAt: new Date().toISOString(),
        timeSpentSeconds: spent,
        durationSeconds: totalDuration,
        autoSubmitted,
        answers: current.answers,
      };

      addMockResult(newResult);
      clearActiveMock(testMeta.id);
      setSession(null);
      setConfirmSubmitOpen(false);
      setSearchParams({ result: newResult.id }, { replace: true });
    },
    [testMeta, addMockResult, clearActiveMock, setSearchParams]
  );

  // Countdown timer tick
  useEffect(() => {
    if (!session || session.isPaused || viewingResult) return;
    if (session.remainingSeconds <= 0) {
      submitTest(true);
      return;
    }

    const timer = window.setInterval(() => {
      setSession((prev) => {
        if (!prev || prev.isPaused) return prev;
        const nextSec = prev.remainingSeconds - 1;
        if (nextSec <= 0) {
          return { ...prev, remainingSeconds: 0 };
        }
        return { ...prev, remainingSeconds: nextSec };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [session?.isPaused, Boolean(session), Boolean(viewingResult)]);

  // Trigger auto-submit cleanly when timer hits 0
  useEffect(() => {
    if (session && !session.isPaused && !viewingResult && session.remainingSeconds <= 0) {
      submitTest(true);
    }
  }, [session?.remainingSeconds, session?.isPaused, Boolean(session), Boolean(viewingResult), submitTest]);

  // Ensure current question is marked visited when navigating
  const jumpToIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= paperQuestions.length) return;
      const targetQ = paperQuestions[index];
      updateSession((prev) => {
        const existing = prev.answers[targetQ.id] ?? {
          selectedOption: null,
          visited: true,
          markedForReview: false,
        };
        return {
          ...prev,
          currentIndex: index,
          answers: {
            ...prev.answers,
            [targetQ.id]: { ...existing, visited: true },
          },
        };
      });
      setPaletteDrawerOpen(false);
    },
    [paperQuestions, updateSession]
  );

  // Palette summary counts
  const paletteCounts = useMemo(() => {
    const counts: Record<PaletteStatus, number> = {
      not_visited: 0,
      not_answered: 0,
      answered: 0,
      marked: 0,
      answered_marked: 0,
    };
    if (!session) return counts;
    for (const q of paperQuestions) {
      const status = getPaletteStatus(session.answers[q.id]);
      counts[status] += 1;
    }
    return counts;
  }, [paperQuestions, session]);

  // Subject quick-jump index map
  const subjectJumpTabs = useMemo(() => {
    const seen = new Map<string, { firstIndex: number; count: number; answered: number }>();
    paperQuestions.forEach((q, idx) => {
      const existing = seen.get(q.subject);
      const isAns = Boolean(session?.answers[q.id]?.selectedOption);
      if (!existing) {
        seen.set(q.subject, { firstIndex: idx, count: 1, answered: isAns ? 1 : 0 });
      } else {
        existing.count += 1;
        if (isAns) existing.answered += 1;
      }
    });
    return Array.from(seen.entries()).map(([name, info]) => ({ name, ...info }));
  }, [paperQuestions, session]);

  if (!testMeta) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h1 className="text-xl font-bold">Mock Test Not Found</h1>
        <p className="text-sm text-slate-500">
          The requested paper <code>{testId}</code> does not exist in manifest.json.
        </p>
        <Link
          to="/mock"
          className="inline-flex items-center px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold"
        >
          Back to Mock Tests
        </Link>
      </div>
    );
  }

  if (loadingPaper) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-slate-500">
        Loading WBAAS {testMeta.year} Prelims (200 questions)...
      </div>
    );
  }

  // Render Analytics & Review screen if viewing a submitted result
  if (viewingResult) {
    return (
      <MockResultView
        result={viewingResult}
        questions={paperQuestions}
        onRetake={() => {
          clearActiveMock(testMeta.id);
          setSearchParams({}, { replace: true });
        }}
      />
    );
  }

  if (!session) return null;

  const currentQuestion = paperQuestions[session.currentIndex];
  const currentEntry: MockAnswerEntry = session.answers[currentQuestion.id] ?? {
    selectedOption: null,
    visited: true,
    markedForReview: false,
  };

  const handleSelectOption = (opt: OptionKey) => {
    updateSession((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        [currentQuestion.id]: {
          selectedOption: opt,
          visited: true,
          markedForReview: prev.answers[currentQuestion.id]?.markedForReview ?? false,
        },
      },
    }));
  };

  const handleClearResponse = () => {
    updateSession((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        [currentQuestion.id]: {
          selectedOption: null,
          visited: true,
          markedForReview: false,
        },
      },
    }));
  };

  const handleSaveAndNext = () => {
    updateSession((prev) => {
      const nextIdx = Math.min(paperQuestions.length - 1, prev.currentIndex + 1);
      const nextQ = paperQuestions[nextIdx];
      const nextExisting = prev.answers[nextQ.id] ?? {
        selectedOption: null,
        visited: true,
        markedForReview: false,
      };
      return {
        ...prev,
        currentIndex: nextIdx,
        answers: {
          ...prev.answers,
          [currentQuestion.id]: {
            ...(prev.answers[currentQuestion.id] ?? {
              selectedOption: null,
              visited: true,
              markedForReview: false,
            }),
            visited: true,
          },
          [nextQ.id]: { ...nextExisting, visited: true },
        },
      };
    });
  };

  const handleMarkAndNext = () => {
    updateSession((prev) => {
      const cur = prev.answers[currentQuestion.id] ?? {
        selectedOption: null,
        visited: true,
        markedForReview: false,
      };
      const nextIdx = Math.min(paperQuestions.length - 1, prev.currentIndex + 1);
      const nextQ = paperQuestions[nextIdx];
      const nextExisting = prev.answers[nextQ.id] ?? {
        selectedOption: null,
        visited: true,
        markedForReview: false,
      };
      return {
        ...prev,
        currentIndex: nextIdx,
        answers: {
          ...prev.answers,
          [currentQuestion.id]: {
            ...cur,
            visited: true,
            markedForReview: true,
          },
          [nextQ.id]: { ...nextExisting, visited: true },
        },
      };
    });
  };

  const isLowTime = session.remainingSeconds <= 15 * 60;

  const palettePanel = (
    <div className="flex flex-col h-full">
      {/* Legend */}
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Question Palette (1–{paperQuestions.length})
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center bg-emerald-600 text-white">
              {paletteCounts.answered}
            </span>
            <span className="text-slate-600 dark:text-slate-300">Answered</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center bg-rose-500 text-white">
              {paletteCounts.not_answered}
            </span>
            <span className="text-slate-600 dark:text-slate-300">Not Answered</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              {paletteCounts.not_visited}
            </span>
            <span className="text-slate-600 dark:text-slate-300">Not Visited</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center bg-purple-600 text-white">
              {paletteCounts.marked}
            </span>
            <span className="text-slate-600 dark:text-slate-300">Marked Review</span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5">
            <span className="w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center bg-blue-600 text-white">
              {paletteCounts.answered_marked}
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Answered &amp; Marked for Review
            </span>
          </div>
        </div>

        {/* Palette quick filter */}
        <div className="flex gap-1 pt-1">
          {(
            [
              ['all', 'All'],
              ['unanswered', 'Unanswered'],
              ['marked', 'Marked'],
            ] as const
          ).map(([f, label]) => (
            <button
              key={f}
              type="button"
              onClick={() => setPaletteFilter(f)}
              className={`flex-1 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                paletteFilter === f
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 1-200 Grid */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-5 gap-1.5">
          {paperQuestions.map((q, idx) => {
            const status = getPaletteStatus(session.answers[q.id]);
            if (
              paletteFilter === 'unanswered' &&
              (status === 'answered' || status === 'answered_marked')
            ) {
              return null;
            }
            if (
              paletteFilter === 'marked' &&
              status !== 'marked' &&
              status !== 'answered_marked'
            ) {
              return null;
            }

            const isCurrent = idx === session.currentIndex;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => jumpToIndex(idx)}
                className={`h-8 rounded-md border text-xs font-mono font-semibold transition-all cursor-pointer ${
                  PALETTE_STYLES[status]
                } ${isCurrent ? 'ring-2 ring-offset-1 ring-indigo-500 dark:ring-offset-slate-900 scale-105' : ''}`}
                title={`Q${q.question_number} · ${q.subject}`}
              >
                {q.question_number}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sidebar Submit CTA */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setConfirmSubmitOpen(true)}
          className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Send className="w-4 h-4" />
          Submit Test
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      {/* CBT Top Exam Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/mock')}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white px-2 py-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
            title="Exit to Mock Tests (progress stays saved)"
          >
            Exit
          </button>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              WBAAS {testMeta.year} Prelims · Series {testMeta.series}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              +1 Correct · −0.333 Wrong · 0 Unattempted
            </div>
          </div>
        </div>

        {/* Countdown timer + controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-sm sm:text-base font-bold tabular-nums ${
              isLowTime
                ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-950/60 dark:border-rose-700 dark:text-rose-300 animate-pulse'
                : 'bg-slate-100 border-slate-200 text-slate-900 dark:bg-slate-800 dark:border-slate-700 dark:text-white'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatDuration(session.remainingSeconds)}</span>
          </div>

          <button
            type="button"
            onClick={() =>
              updateSession((prev) => ({ ...prev, isPaused: !prev.isPaused }))
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {session.isPaused ? (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-600" />
                Resume
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setPaletteDrawerOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold cursor-pointer"
          >
            <Grid className="w-3.5 h-3.5" />
            Palette
          </button>

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Submit
          </button>
        </div>
      </header>

      {/* Subject Section Quick-Jump Strip */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 px-3 sm:px-5 py-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {subjectJumpTabs.map((tab) => {
            const isActive = currentQuestion.subject === tab.name;
            return (
              <button
                key={tab.name}
                type="button"
                onClick={() => jumpToIndex(tab.firstIndex)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.name}{' '}
                <span className="font-mono text-[10px] opacity-80">
                  ({tab.answered}/{tab.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* CBT Workspace Body */}
      <div className="flex-1 flex min-h-0">
        {/* Left Question Area */}
        <main className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-4xl w-full mx-auto">
            {session.isPaused ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4 my-10">
                <Pause className="w-10 h-10 text-indigo-500 mx-auto" />
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Test Paused
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  The timer is paused at{' '}
                  <strong className="font-mono">
                    {formatDuration(session.remainingSeconds)}
                  </strong>
                  . Questions are hidden while paused.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    updateSession((prev) => ({ ...prev, isPaused: false }))
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Resume Test
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
                {/* Question Header */}
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                      Question {currentQuestion.question_number} of {paperQuestions.length}
                    </span>
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                      {currentQuestion.subject}
                    </span>
                    <span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {currentQuestion.topic}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      +{currentQuestion.marks}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      −{currentQuestion.negative_marks}
                    </span>
                  </div>
                </div>

                {/* Question Body */}
                <div className="p-5 sm:p-6 space-y-5">
                  <div className="text-base sm:text-[17px] leading-relaxed font-medium text-slate-900 dark:text-slate-100">
                    <MathText text={currentQuestion.question_text} />
                  </div>

                  {currentQuestion.has_diagram && (
                    <DiagramSlot questionId={currentQuestion.id} />
                  )}

                  {/* Options */}
                  <div className="space-y-2.5">
                    {OPTION_KEYS.map((key) => {
                      const isSelected = currentEntry.selectedOption === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleSelectOption(key)}
                          className={`w-full text-left rounded-xl border px-4 py-3.5 flex items-start gap-3.5 transition-all cursor-pointer ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-50/90 dark:bg-indigo-950/50 ring-1 ring-indigo-500/40'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <span
                            className={`shrink-0 w-7 h-7 rounded-full border font-mono text-xs font-bold flex items-center justify-center transition-colors ${
                              isSelected
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {key}
                          </span>
                          <span className="flex-1 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 pt-0.5">
                            <MathText text={currentQuestion.options[key]} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Bottom CBT Action Bar */}
          <div className="sticky bottom-0 z-20 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 py-3">
            <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={session.currentIndex === 0 || session.isPaused}
                  onClick={() => jumpToIndex(session.currentIndex - 1)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={session.isPaused}
                  onClick={handleClearResponse}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 transition-colors cursor-pointer"
                >
                  <Eraser className="w-4 h-4" />
                  Clear Response
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={session.isPaused}
                  onClick={handleMarkAndNext}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-950/70 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Bookmark className="w-4 h-4" />
                  Mark for Review &amp; Next
                </button>

                <button
                  type="button"
                  disabled={session.isPaused}
                  onClick={handleSaveAndNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>
                    {session.currentIndex === paperQuestions.length - 1
                      ? 'Save'
                      : 'Save & Next'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Desktop Right Palette Sidebar */}
        <aside className="hidden lg:flex w-80 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-col h-[calc(100vh-100px)] sticky top-[100px]">
          {palettePanel}
        </aside>
      </div>

      {/* Mobile Palette Drawer */}
      {paletteDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setPaletteDrawerOpen(false)}
          />
          <div className="relative w-80 max-w-[88vw] bg-white dark:bg-slate-900 h-full z-10 flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-sm">Question Palette</span>
              <button
                type="button"
                onClick={() => setPaletteDrawerOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{palettePanel}</div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmSubmitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setConfirmSubmitOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Submit WBAAS {testMeta.year} Mock Test?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Time remaining:{' '}
              <strong className="font-mono text-slate-900 dark:text-white">
                {formatDuration(session.remainingSeconds)}
              </strong>
              . Please review your attempt summary before final submission.
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 p-2.5 flex justify-between">
                <span className="text-emerald-800 dark:text-emerald-200">Answered</span>
                <strong className="font-mono text-emerald-700 dark:text-emerald-300">
                  {paletteCounts.answered}
                </strong>
              </div>
              <div className="rounded-lg bg-blue-50 dark:bg-blue-950/40 p-2.5 flex justify-between">
                <span className="text-blue-800 dark:text-blue-200">Ans. &amp; Marked</span>
                <strong className="font-mono text-blue-700 dark:text-blue-300">
                  {paletteCounts.answered_marked}
                </strong>
              </div>
              <div className="rounded-lg bg-purple-50 dark:bg-purple-950/40 p-2.5 flex justify-between">
                <span className="text-purple-800 dark:text-purple-200">Marked Only</span>
                <strong className="font-mono text-purple-700 dark:text-purple-300">
                  {paletteCounts.marked}
                </strong>
              </div>
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 p-2.5 flex justify-between">
                <span className="text-rose-800 dark:text-rose-200">Not Answered</span>
                <strong className="font-mono text-rose-700 dark:text-rose-300">
                  {paletteCounts.not_answered}
                </strong>
              </div>
              <div className="col-span-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-2.5 flex justify-between">
                <span className="text-slate-700 dark:text-slate-300">Not Visited</span>
                <strong className="font-mono text-slate-900 dark:text-white">
                  {paletteCounts.not_visited}
                </strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Continue Test
              </button>
              <button
                type="button"
                onClick={() => submitTest(false)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
              >
                Confirm Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
