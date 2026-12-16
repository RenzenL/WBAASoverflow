import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  Grid3X3,
  KeyRound,
  List,
  Search,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { OPTION_KEYS, type OptionKey } from '../types/exam';
import { useExamData } from '../context/ExamDataContext';
import {
  exportAllQuestionsJson,
  exportFullTestJson,
  exportTopicWiseJson,
} from '../utils/exportJson';
import { MathText } from '../components/MathText';
import { DiagramSlot } from '../components/DiagramSlot';
import { TagEditorPanel } from '../components/TagEditorPanel';

const PAGE_SIZE = 25;

export const AdminKeyPage: React.FC = () => {
  const {
    manifest,
    questions,
    keyedCount,
    customTags,
    customTagCount,
    setAnswerKey,
    bulkSetAnswerKeys,
    importAnswerKeysFromJson,
    clearAllCustomKeys,
    clearAllCustomTags,
  } = useExamData();

  const tests = manifest?.tests ?? [];
  const defaultYear = tests[0]?.year ?? 2022;

  const [mode, setMode] = useState<'editor' | 'bulk'>('editor');
  const [editingTagQuestionId, setEditingTagQuestionId] = useState<string | null>(null);
  const [yearFilter, setYearFilter] = useState<string>(String(defaultYear));
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [keyStatusFilter, setKeyStatusFilter] = useState<'all' | 'unkeyed' | 'keyed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  // Bulk mode state
  const [bulkYear, setBulkYear] = useState<number>(defaultYear);
  const [bulkPasteText, setBulkPasteText] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [showFullTestExports, setShowFullTestExports] = useState(false);
  const [showTopicExports, setShowTopicExports] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const paperStats = useMemo(() => {
    return tests.map((t) => {
      const qs = questions.filter((q) => q.year === t.year);
      return {
        year: t.year,
        series: t.series,
        total: qs.length || t.questions,
        keyed: qs.filter((q) => q.correct_option !== null).length,
      };
    });
  }, [tests, questions]);

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return questions
      .filter((q) => {
        if (yearFilter !== 'all' && String(q.year) !== yearFilter) return false;
        if (subjectFilter !== 'all' && q.subject !== subjectFilter) return false;
        if (keyStatusFilter === 'unkeyed' && q.correct_option !== null) return false;
        if (keyStatusFilter === 'keyed' && q.correct_option === null) return false;
        if (query) {
          const hay = `${q.id} q${q.question_number} ${q.question_text} ${q.subject} ${q.topic}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => a.year - b.year || a.question_number - b.question_number);
  }, [questions, yearFilter, subjectFilter, keyStatusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleQuestions = filteredQuestions.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const bulkYearQuestions = useMemo(
    () =>
      questions
        .filter((q) => q.year === bulkYear)
        .sort((a, b) => a.question_number - b.question_number),
    [questions, bulkYear]
  );

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedbackBanner({ type, message });
    window.setTimeout(() => setFeedbackBanner(null), 5000);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = importAnswerKeysFromJson(parsed);
      if (res.error) {
        showNotice('error', res.error);
      } else {
        showNotice('success', `Imported ${res.imported} answer keys from ${file.name}.`);
      }
    } catch {
      showNotice('error', 'Invalid JSON file. Please upload a valid JSON dataset.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  /**
   * Parses pasted answer keys in either:
   *  - Numbered format: "1:A 2:B 3-C 4.D"
   *  - Plain sequence: "A B C D A B ..." (maps sequentially from Q1..Q200)
   */
  const handleApplyBulkPaste = () => {
    const raw = bulkPasteText.trim();
    if (!raw) return;

    const qByNum = new Map(bulkYearQuestions.map((q) => [q.question_number, q]));
    const updates: Array<{ questionId: string; correctOption: OptionKey | null }> = [];

    const numberedMatches = Array.from(raw.matchAll(/(\d{1,3})\s*[:.\-)\s]\s*([ABCDabcd])/g));
    if (numberedMatches.length > 0) {
      for (const m of numberedMatches) {
        const qNum = Number(m[1]);
        const opt = m[2].toUpperCase() as OptionKey;
        const target = qByNum.get(qNum);
        if (target) {
          updates.push({ questionId: target.id, correctOption: opt });
        }
      }
    } else {
      const tokens = raw
        .split(/[\s,;]+/)
        .map((t) => t.trim().toUpperCase())
        .filter((t) => t === 'A' || t === 'B' || t === 'C' || t === 'D') as OptionKey[];
      tokens.forEach((opt, idx) => {
        const target = qByNum.get(idx + 1);
        if (target) {
          updates.push({ questionId: target.id, correctOption: opt });
        }
      });
    }

    if (updates.length === 0) {
      showNotice(
        'error',
        'Could not parse any A/B/C/D keys. Try formats like "1:A 2:C 3:B" or "A C B D ...".'
      );
      return;
    }

    bulkSetAnswerKeys(updates);
    setBulkPasteText('');
    showNotice(
      'success',
      `Applied ${updates.length} answer keys to WBAAS ${bulkYear} Prelims!`
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            <KeyRound className="w-3.5 h-3.5" />
            Admin &amp; Contribution Utility
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Answer Key Editor &amp; JSON Exporter
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tag official WBPSC answer keys and explanations locally, then export updated JSON files
            to drop straight back into <code className="font-mono text-xs">public/data/</code>.
          </p>
        </div>

        {/* Mode toggle */}
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 self-start">
          <button
            type="button"
            onClick={() => setMode('editor')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'editor'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <List className="w-4 h-4" />
            Question Editor
          </button>
          <button
            type="button"
            onClick={() => setMode('bulk')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'bulk'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Grid3X3 className="w-4 h-4" />
            Rapid OMR Grid (1–200)
          </button>
        </div>
      </div>

      {feedbackBanner && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium flex items-center gap-2 ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedbackBanner.message}</span>
        </div>
      )}

      {/* Coverage & Export Panel */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-2xs">
        {/* Overall + Per-Paper Progress bars */}
        <div className="space-y-3">
          {(() => {
            const totalAll = manifest?.total_questions ?? questions.length;
            const pctAll = totalAll ? Math.round((keyedCount / totalAll) * 100) : 0;
            return (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Overall Coverage ({tests.length} Papers)
                  </span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {keyedCount}/{totalAll} ({pctAll}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${pctAll}%` }}
                  />
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {paperStats.map((stat) => {
              const pct = stat.total ? Math.round((stat.keyed / stat.total) * 100) : 0;
              return (
                <button
                  key={stat.year}
                  type="button"
                  onClick={() => {
                    setYearFilter(String(stat.year));
                    setBulkYear(stat.year);
                    setPage(1);
                  }}
                  className="text-left rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 p-2.5 space-y-1.5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {stat.year} (S-{stat.series})
                    </span>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {stat.keyed}/{stat.total}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Export / Import Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportAllQuestionsJson(questions);
                showNotice('success', 'Downloaded updated all_questions.json');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export all_questions.json
            </button>

            <button
              type="button"
              onClick={() => setShowFullTestExports((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-indigo-500" />
              {showFullTestExports ? 'Hide Full-Test JSONs' : `Full-Test JSONs (${tests.length})`}
            </button>

            <button
              type="button"
              onClick={() => setShowTopicExports((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {showTopicExports ? 'Hide Topic JSONs' : 'Topic-Wise JSONs'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>

            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Reset all locally saved answer keys, explanations, and custom tag/category edits? Export your JSON first if you want to keep them.'
                  )
                ) {
                  clearAllCustomKeys();
                  clearAllCustomTags();
                  showNotice('success', 'Cleared all local custom answer keys and tag edits.');
                }
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Local{customTagCount > 0 ? ` (${customTagCount} retagged)` : ''}
            </button>
          </div>
        </div>

        {showFullTestExports && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
            {tests.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  exportFullTestJson(questions, t.year);
                  showNotice('success', `Downloaded updated wbaas_${t.year}_prelims.json`);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-mono font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                wbaas_{t.year}_prelims.json
              </button>
            ))}
          </div>
        )}

        {showTopicExports && manifest && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
            {Object.keys(manifest.subjects).map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => {
                  exportTopicWiseJson(questions, subj, manifest);
                  showNotice('success', `Downloaded topic JSON for ${subj}`);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                {subj}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Mode 1: Detailed Question-by-Question Editor */}
      {mode === 'editor' ? (
        <section className="space-y-4">
          {/* Filter Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by Q#, keyword, or ID..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="all">Year: All ({tests.length})</option>
              {tests.map((t) => (
                <option key={t.id} value={String(t.year)}>
                  {t.year} (Series {t.series})
                </option>
              ))}
            </select>

            <select
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="all">All Subjects</option>
              {Object.keys(manifest?.subjects ?? {}).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={keyStatusFilter}
              onChange={(e) => {
                setKeyStatusFilter(e.target.value as 'all' | 'unkeyed' | 'keyed');
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="all">All Status</option>
              <option value="unkeyed">Unkeyed Only</option>
              <option value="keyed">Keyed Only</option>
            </select>

            <span className="text-xs font-mono text-slate-500 ml-auto">
              {filteredQuestions.length} matching
            </span>
          </div>

          {/* Question Editor Cards */}
          <div className="space-y-3">
            {visibleQuestions.map((q) => (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded font-mono text-xs font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                      {q.year} · S-{q.series} · Q{q.question_number}
                    </span>
                    <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                      {q.subject}
                    </span>
                    <span className="text-xs text-slate-400">› {q.topic}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingTagQuestionId((cur) => (cur === q.id ? null : q.id))
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                        editingTagQuestionId === q.id || customTags[q.id]
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-teal-50 hover:text-teal-700'
                      }`}
                    >
                      <Tag className="w-3 h-3" />
                      {editingTagQuestionId === q.id
                        ? 'Close Tags'
                        : customTags[q.id]
                          ? 'Tags Edited'
                          : 'Edit Tags'}
                    </button>
                  </div>

                  {/* Quick A/B/C/D Answer Key Selector */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-500 mr-1">Key:</span>
                    {OPTION_KEYS.map((opt) => {
                      const active = q.correct_option === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswerKey(q.id, active ? null : opt)}
                          className={`w-8 h-8 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                  <MathText text={q.question_text} />
                </div>

                {q.has_diagram && <DiagramSlot questionId={q.id} />}

                {/* Compact Options Reference */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                  {OPTION_KEYS.map((opt) => {
                    const isRight = q.correct_option === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswerKey(q.id, opt)}
                        className={`text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                          isRight
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 font-medium'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-indigo-300'
                        }`}
                      >
                        <span className="font-mono font-bold mr-1.5">{opt}.</span>
                        <MathText text={q.options[opt]} />
                      </button>
                    );
                  })}
                </div>

                {/* Inline Explanation Input */}
                <div className="pt-1">
                  <input
                    type="text"
                    value={q.explanation ?? ''}
                    onChange={(e) => setAnswerKey(q.id, q.correct_option, e.target.value)}
                    placeholder="Optional explanation (supports LaTeX like $\frac{a}{b}$) — auto-saved to localStorage..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700/90 bg-slate-50/60 dark:bg-slate-950/50 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>

                {editingTagQuestionId === q.id && (
                  <TagEditorPanel
                    question={q}
                    onClose={() => setEditingTagQuestionId(null)}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <span className="text-xs font-mono text-slate-500">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      ) : (
        /* Mode 2: Rapid OMR Grid (1–200) + Bulk Paste */
        <section className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Rapid Bulk Key Entry — WBAAS {bulkYear} Prelims
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste keys from an official WBPSC answer key PDF (e.g.{' '}
                  <code>1:A 2:B 3:C</code> or space-separated <code>A B C D ...</code>) or click
                  directly in the 1–200 OMR grid below.
                </p>
              </div>
              <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {tests.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBulkYear(t.year)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      bulkYear === t.year
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                  >
                    {t.year} (S-{t.series})
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <textarea
                rows={2}
                value={bulkPasteText}
                onChange={(e) => setBulkPasteText(e.target.value)}
                placeholder="Paste keys: e.g. 1:D 2:B 3:B 4:A 5:B ... OR sequential: D B B A B ..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={handleApplyBulkPaste}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Apply Pasted Keys
              </button>
            </div>
          </div>

          {/* 1-200 Compact OMR Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {bulkYearQuestions.map((q) => (
              <div
                key={q.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2"
              >
                <span
                  className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 w-9"
                  title={q.question_text}
                >
                  Q{String(q.question_number).padStart(3, '0')}
                </span>
                <div className="flex items-center gap-1">
                  {OPTION_KEYS.map((opt) => {
                    const active = q.correct_option === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswerKey(q.id, active ? null : opt)}
                        className={`w-7 h-7 rounded font-mono text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
