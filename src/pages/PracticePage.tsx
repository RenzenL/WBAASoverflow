import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  Image as ImageIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useExamData } from '../context/ExamDataContext';
import { QuestionCard } from '../components/QuestionCard';

const PAGE_SIZE = 20;

type StatusFilter = 'all' | 'solved' | 'unsolved' | 'bookmarked' | 'keyed' | 'unkeyed';

export const PracticePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { manifest, questions, practiceAttempts, bookmarks, notes, allTags } = useExamData();

  const [selectedSubject, setSelectedSubject] = useState<string>(
    searchParams.get('subject') ?? ''
  );
  const [selectedTopic, setSelectedTopic] = useState<string>(
    searchParams.get('topic') ?? ''
  );
  const [selectedTag, setSelectedTag] = useState<string>(searchParams.get('tag') ?? '');
  const [yearFilter, setYearFilter] = useState<string>(searchParams.get('year') ?? 'all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [diagramOnly, setDiagramOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Initialize expanded subjects once manifest loads
  useEffect(() => {
    if (!manifest) return;
    setExpandedSubjects((prev) => {
      if (Object.keys(prev).length > 0) return prev;
      const init: Record<string, boolean> = {};
      Object.keys(manifest.subjects).forEach((s) => {
        init[s] = selectedSubject ? s === selectedSubject : true;
      });
      return init;
    });
  }, [manifest, selectedSubject]);

  // Sync URL query params into state if user navigates from Dashboard
  useEffect(() => {
    const subj = searchParams.get('subject') ?? '';
    const top = searchParams.get('topic') ?? '';
    const yr = searchParams.get('year') ?? 'all';
    const tg = searchParams.get('tag') ?? '';
    setSelectedSubject(subj);
    setSelectedTopic(top);
    setYearFilter(yr);
    setSelectedTag(tg);
    setPage(1);
    if (subj) {
      setExpandedSubjects((prev) => ({ ...prev, [subj]: true }));
    }
  }, [searchParams]);

  const updateSelection = (subject: string, topic: string) => {
    setSelectedSubject(subject);
    setSelectedTopic(topic);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (subject) next.set('subject', subject);
    else next.delete('subject');
    if (topic) next.set('topic', topic);
    else next.delete('topic');
    setSearchParams(next, { replace: true });
    setMobileSidebarOpen(false);
  };

  const updateYear = (yr: string) => {
    setYearFilter(yr);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (yr !== 'all') next.set('year', yr);
    else next.delete('year');
    setSearchParams(next, { replace: true });
  };

  const updateTag = (tag: string) => {
    setSelectedTag(tag);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (tag) next.set('tag', tag);
    else next.delete('tag');
    setSearchParams(next, { replace: true });
  };

  const resetAllFilters = () => {
    setSelectedSubject('');
    setSelectedTopic('');
    setSelectedTag('');
    setYearFilter('all');
    setStatusFilter('all');
    setDiagramOnly(false);
    setSearchQuery('');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  // Compute solved counts per subject and topic for sidebar badges
  const solvedCounts = useMemo(() => {
    const bySubject: Record<string, number> = {};
    const byTopic: Record<string, number> = {};
    for (const q of questions) {
      if (practiceAttempts[q.id]) {
        bySubject[q.subject] = (bySubject[q.subject] ?? 0) + 1;
        const key = `${q.subject}:::${q.topic}`;
        byTopic[key] = (byTopic[key] ?? 0) + 1;
      }
    }
    return { bySubject, byTopic };
  }, [questions, practiceAttempts]);

  // Fast client-side filtering
  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return questions.filter((q) => {
      if (selectedSubject && q.subject !== selectedSubject) return false;
      if (selectedTopic && q.topic !== selectedTopic) return false;
      if (selectedTag && !(q.tags ?? []).includes(selectedTag)) return false;
      if (yearFilter !== 'all' && String(q.year) !== yearFilter) return false;
      if (diagramOnly && !q.has_diagram) return false;

      if (statusFilter === 'solved' && !practiceAttempts[q.id]) return false;
      if (statusFilter === 'unsolved' && practiceAttempts[q.id]) return false;
      if (statusFilter === 'bookmarked' && !bookmarks[q.id]) return false;
      if (statusFilter === 'keyed' && q.correct_option === null) return false;
      if (statusFilter === 'unkeyed' && q.correct_option !== null) return false;

      if (query) {
        const haystack = [
          q.id,
          `q${q.question_number}`,
          q.question_text,
          q.options.A,
          q.options.B,
          q.options.C,
          q.options.D,
          q.subject,
          q.topic,
          (q.tags ?? []).join(' '),
          notes[q.id] ?? '',
          q.explanation ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [
    questions,
    selectedSubject,
    selectedTopic,
    selectedTag,
    yearFilter,
    diagramOnly,
    statusFilter,
    searchQuery,
    practiceAttempts,
    bookmarks,
    notes,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pageQuestions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, safePage]);

  const goToPage = (p: number) => {
    const clamped = Math.max(1, Math.min(totalPages, p));
    setPage(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasActiveFilters = Boolean(
    selectedSubject ||
      selectedTopic ||
      selectedTag ||
      yearFilter !== 'all' ||
      statusFilter !== 'all' ||
      diagramOnly ||
      searchQuery.trim()
  );

  const sidebarContent = (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => updateSelection('', '')}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
          !selectedSubject
            ? 'bg-indigo-600 text-white'
            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <span>All Questions</span>
        <span
          className={`text-xs font-mono px-1.5 py-0.5 rounded ${
            !selectedSubject
              ? 'bg-indigo-500 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          {manifest?.total_questions ?? questions.length}
        </span>
      </button>

      <div className="pt-2 space-y-1">
        {Object.entries(manifest?.subjects ?? {}).map(([subjectName, meta]) => {
          const isExpanded = Boolean(expandedSubjects[subjectName]);
          const isSubjectSelected = selectedSubject === subjectName && !selectedTopic;
          const subSolved = solvedCounts.bySubject[subjectName] ?? 0;

          return (
            <div
              key={subjectName}
              className="rounded-lg border border-slate-200/70 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/70"
            >
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => updateSelection(subjectName, '')}
                  className={`flex-1 text-left px-3 py-2 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer ${
                    isSubjectSelected
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="leading-snug">{subjectName}</div>
                  <div className="mt-0.5 text-[11px] font-normal text-slate-500 dark:text-slate-400 font-mono">
                    {subSolved}/{meta.total} solved
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSubjects((prev) => ({
                      ...prev,
                      [subjectName]: !prev[subjectName],
                    }))
                  }
                  className="px-2.5 py-3 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={`Toggle ${subjectName} topics`}
                >
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              </div>

              {isExpanded && (
                <div className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30 py-1 px-1.5 space-y-0.5">
                  {Object.entries(meta.topics).map(([topicName, count]) => {
                    const isTopicSelected =
                      selectedSubject === subjectName && selectedTopic === topicName;
                    const tSolved = solvedCounts.byTopic[`${subjectName}:::${topicName}`] ?? 0;

                    return (
                      <button
                        key={topicName}
                        type="button"
                        onClick={() => updateSelection(subjectName, topicName)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-left text-xs transition-colors cursor-pointer ${
                          isTopicSelected
                            ? 'bg-indigo-600 text-white font-semibold'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate" title={topicName}>
                          {topicName}
                        </span>
                        <span
                          className={`shrink-0 font-mono text-[11px] ${
                            isTopicSelected
                              ? 'text-indigo-100'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {tSolved > 0 ? `${tSolved}/` : ''}
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-1">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Subjects &amp; Topics
            </h2>
            {selectedSubject && (
              <button
                type="button"
                onClick={() => updateSelection('', '')}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          {sidebarContent}
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="relative w-80 max-w-[85vw] bg-white dark:bg-slate-900 h-full overflow-y-auto p-4 shadow-xl z-10">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-slate-900 dark:text-white">Subjects &amp; Topics</h2>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {sidebarContent}
            </div>
          </div>
        )}

        {/* Main Content Column */}
        <main className="flex-1 min-w-0 w-full space-y-4">
          {/* Top Filter Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row gap-2.5">
              {/* Mobile subject drawer trigger */}
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>{selectedTopic || selectedSubject || 'Subjects & Topics'}</span>
              </button>

              {/* Search input */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search questions, options, formulas, notes, or Q# (e.g. q129)..."
                  className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setPage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Filter dropdowns & toggles */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                <Filter className="w-3.5 h-3.5" />
                Filters:
              </div>

              <select
                value={yearFilter}
                onChange={(e) => updateYear(e.target.value)}
                aria-label="Filter by year"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="all">
                  Year: All ({manifest?.tests.length ?? 0} papers)
                </option>
                {(manifest?.tests ?? []).map((t) => (
                  <option key={t.id} value={String(t.year)}>
                    Year: {t.year} (Series {t.series})
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as StatusFilter);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="all">Status: All</option>
                <option value="solved">Status: Solved</option>
                <option value="unsolved">Status: Unsolved</option>
                <option value="bookmarked">Status: Bookmarked</option>
                <option value="keyed">Key: Available</option>
                <option value="unkeyed">Key: Pending</option>
              </select>

              <select
                value={selectedTag}
                onChange={(e) => updateTag(e.target.value)}
                aria-label="Filter by tag"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer max-w-[190px]"
              >
                <option value="">Tag: All</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setDiagramOnly((v) => !v);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  diagramOnly
                    ? 'bg-amber-50 border-amber-400 text-amber-800 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Has Diagram
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>

            {/* Active breadcrumb & count */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {filteredQuestions.length}
                </span>
                <span>
                  {filteredQuestions.length === 1 ? 'question' : 'questions'} matched
                </span>
                {selectedSubject && (
                  <>
                    <span>in</span>
                    <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-medium">
                      {selectedSubject}
                    </span>
                  </>
                )}
                {selectedTopic && (
                  <>
                    <span>›</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium">
                      {selectedTopic}
                    </span>
                  </>
                )}
                {selectedTag && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-mono font-medium">
                    #{selectedTag}
                    <button
                      type="button"
                      onClick={() => updateTag('')}
                      className="hover:text-rose-500 cursor-pointer"
                      aria-label="Clear tag filter"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>

              {filteredQuestions.length > 0 && (
                <span className="font-mono">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredQuestions.length)} of{' '}
                  {filteredQuestions.length} (Page {safePage}/{totalPages})
                </span>
              )}
            </div>
          </div>

          {/* Question List */}
          {pageQuestions.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
                No questions match your current filters.
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Try clearing the search query or switching subject/status filters.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {pageQuestions.map((q) => (
                <QuestionCard
                  key={q.id}
                  question={q}
                  onSelectSubject={(subj) => updateSelection(subj, '')}
                  onSelectTopic={(subj, top) => updateSelection(subj, top)}
                  onSelectTag={(tag) => updateTag(tag)}
                />
              ))}
            </div>
          )}

          {/* Pagination Bar */}
          {totalPages > 1 && (
            <nav
              aria-label="Pagination"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => goToPage(safePage - 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>

              <div className="flex flex-wrap items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === totalPages ||
                      Math.abs(p - safePage) <= 2
                  )
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev !== undefined && p - prev > 1;
                    return (
                      <React.Fragment key={p}>
                        {showEllipsis && (
                          <span className="px-1.5 text-xs text-slate-400">…</span>
                        )}
                        <button
                          type="button"
                          onClick={() => goToPage(p)}
                          className={`min-w-8 h-8 px-2 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                            p === safePage
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}
              </div>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => goToPage(safePage + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </nav>
          )}
        </main>
      </div>
    </div>
  );
};
