import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  MessageSquareText,
  RotateCcw,
  Save,
  Tag,
  XCircle,
} from 'lucide-react';
import { OPTION_KEYS, type OptionKey, type Question } from '../types/exam';
import { useExamData } from '../context/ExamDataContext';
import { MathText } from './MathText';
import { DiagramSlot } from './DiagramSlot';
import { TagEditorPanel } from './TagEditorPanel';

interface QuestionCardProps {
  question: Question;
  onSelectSubject?: (subject: string) => void;
  onSelectTopic?: (subject: string, topic: string) => void;
  onSelectTag?: (tag: string) => void;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  onSelectSubject,
  onSelectTopic,
  onSelectTag,
}) => {
  const {
    practiceAttempts,
    bookmarks,
    notes,
    customTags,
    recordPracticeAttempt,
    clearPracticeAttempt,
    toggleBookmark,
    saveNote,
    setAnswerKey,
  } = useExamData();

  const attempt = practiceAttempts[question.id];
  const isBookmarked = Boolean(bookmarks[question.id]);
  const savedNote = notes[question.id] ?? '';
  const hasCustomTagEdit = Boolean(customTags[question.id]);

  const [revealed, setRevealed] = useState(false);
  const [showKeyEditor, setShowKeyEditor] = useState(false);
  const [showTagEditor, setShowTagEditor] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const [draftNote, setDraftNote] = useState(savedNote);
  const [noteSavedToast, setNoteSavedToast] = useState(false);

  const [draftKeyOption, setDraftKeyOption] = useState<OptionKey | null>(
    question.correct_option
  );
  const [draftExplanation, setDraftExplanation] = useState(question.explanation ?? '');
  const [keySavedToast, setKeySavedToast] = useState(false);

  useEffect(() => {
    setDraftNote(savedNote);
  }, [savedNote]);

  useEffect(() => {
    setDraftKeyOption(question.correct_option);
    setDraftExplanation(question.explanation ?? '');
  }, [question.correct_option, question.explanation]);

  const hasKey = question.correct_option !== null;
  const selectedOption = attempt?.selectedOption ?? null;
  const showFeedback = hasKey && (selectedOption !== null || revealed);

  const handleOptionClick = (opt: OptionKey) => {
    recordPracticeAttempt(question.id, opt);
  };

  const handleSaveNote = () => {
    saveNote(question.id, draftNote);
    setNoteSavedToast(true);
    window.setTimeout(() => setNoteSavedToast(false), 1800);
  };

  const handleSaveAnswerKey = () => {
    setAnswerKey(question.id, draftKeyOption, draftExplanation.trim());
    setKeySavedToast(true);
    window.setTimeout(() => {
      setKeySavedToast(false);
      setShowKeyEditor(false);
    }, 900);
  };

  return (
    <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs transition-colors">
      {/* Header metadata bar */}
      <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
            {question.year} · S-{question.series} · Q{question.question_number}
          </span>

          <button
            type="button"
            onClick={() => onSelectSubject?.(question.subject)}
            className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950 transition-colors cursor-pointer"
          >
            {question.subject}
          </button>

          <button
            type="button"
            onClick={() => onSelectTopic?.(question.subject, question.topic)}
            className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {question.topic}
          </button>

          {question.has_diagram && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/70">
              <ImageIcon className="w-3 h-3" />
              Diagram
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {hasKey ? (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <KeyRound className="w-3 h-3" />
              Keyed
            </span>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              Key Pending
            </span>
          )}

          <button
            type="button"
            onClick={() => toggleBookmark(question.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              isBookmarked
                ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
          </button>
        </div>
      </div>

      {/* Question stem & options */}
      <div className="px-4 sm:px-5 py-4">
        <div className="text-[15px] sm:text-base leading-relaxed text-slate-900 dark:text-slate-100 font-medium">
          <MathText text={question.question_text} />
        </div>

        {question.has_diagram && <DiagramSlot questionId={question.id} />}

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {OPTION_KEYS.map((key) => {
            const isSelected = selectedOption === key;
            const isCorrect = hasKey && question.correct_option === key;
            const isWrongSelected = showFeedback && isSelected && !isCorrect;
            const isCorrectShown = showFeedback && isCorrect;

            let optionClasses =
              'border-slate-200 dark:border-slate-700/90 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30';
            let badgeClasses =
              'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300';

            if (isCorrectShown) {
              optionClasses =
                'border-emerald-500 dark:border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 ring-1 ring-emerald-500/30';
              badgeClasses = 'bg-emerald-600 border-emerald-600 text-white';
            } else if (isWrongSelected) {
              optionClasses =
                'border-rose-500 dark:border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 ring-1 ring-rose-500/30';
              badgeClasses = 'bg-rose-600 border-rose-600 text-white';
            } else if (isSelected && !hasKey) {
              optionClasses =
                'border-indigo-500 dark:border-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/45 ring-1 ring-indigo-500/30';
              badgeClasses = 'bg-indigo-600 border-indigo-600 text-white';
            }

            return (
              <button
                key={key}
                type="button"
                onClick={() => handleOptionClick(key)}
                className={`text-left rounded-lg border px-3.5 py-2.5 flex items-start gap-3 transition-all cursor-pointer ${optionClasses}`}
              >
                <span
                  className={`shrink-0 w-6 h-6 mt-0.5 rounded-md border text-xs font-mono font-semibold flex items-center justify-center ${badgeClasses}`}
                >
                  {key}
                </span>
                <span className="flex-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  <MathText text={question.options[key]} />
                </span>
                {isCorrectShown && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                )}
                {isWrongSelected && (
                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-1" />
                )}
              </button>
            );
          })}
        </div>

        {/* Instant feedback banner */}
        {selectedOption !== null && (
          <div className="mt-3.5">
            {hasKey ? (
              selectedOption === question.correct_option ? (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 px-3.5 py-2 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Correct! Option {question.correct_option} (+{question.marks} mark)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearPracticeAttempt(question.id);
                      setRevealed(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs underline hover:no-underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
              ) : (
                <div className="rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 px-3.5 py-2 text-xs sm:text-sm text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium">
                    <XCircle className="w-4 h-4 shrink-0" />
                    Incorrect — You chose {selectedOption}. Official answer is Option{' '}
                    {question.correct_option} (−{question.negative_marks} marks).
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearPracticeAttempt(question.id);
                      setRevealed(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs underline hover:no-underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Try again
                  </button>
                </div>
              )
            ) : (
              <div className="rounded-lg bg-indigo-50/80 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/70 px-3.5 py-2 text-xs sm:text-sm text-indigo-900 dark:text-indigo-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Attempt recorded: <strong>Option {selectedOption}</strong>. Answer key is not set
                  for this question yet.
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowKeyEditor(true)}
                    className="font-semibold underline hover:no-underline cursor-pointer"
                  >
                    Set Answer Key
                  </button>
                  <button
                    type="button"
                    onClick={() => clearPracticeAttempt(question.id)}
                    className="inline-flex items-center gap-1 text-xs opacity-80 hover:opacity-100 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Clear
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Explanation callout when answer is revealed/checked */}
        {showFeedback && question.explanation && (
          <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm text-slate-700 dark:text-slate-200">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Explanation
            </div>
            <MathText text={question.explanation} />
          </div>
        )}

        {/* Inline Reveal / Set Answer Key editor */}
        {showKeyEditor && (
          <div className="mt-3.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/25 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                Set Local Answer Key &amp; Explanation
              </div>
              <button
                type="button"
                onClick={() => setShowKeyEditor(false)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 mr-1">
                Correct Option:
              </span>
              {OPTION_KEYS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDraftKeyOption(opt)}
                  className={`w-8 h-8 rounded-md font-mono text-xs font-semibold border transition-colors cursor-pointer ${
                    draftKeyOption === opt
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                  }`}
                >
                  {opt}
                </button>
              ))}
              {draftKeyOption !== null && (
                <button
                  type="button"
                  onClick={() => setDraftKeyOption(null)}
                  className="text-xs text-slate-500 hover:text-rose-600 ml-1 cursor-pointer"
                >
                  Unset
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Explanation (supports LaTeX like <code>$x^2$</code>)
              </label>
              <textarea
                rows={2}
                value={draftExplanation}
                onChange={(e) => setDraftExplanation(e.target.value)}
                placeholder="Add official reasoning, formula, or WBPSC reference..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Saved to localStorage · Exportable from Answer Key Mode
              </span>
              <button
                type="button"
                onClick={handleSaveAnswerKey}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {keySavedToast ? 'Saved!' : 'Save Key'}
              </button>
            </div>
          </div>
        )}
        {/* Question tags strip */}
        {question.tags && question.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {question.tags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onSelectTag?.(t)}
                className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-teal-50 hover:text-teal-700 dark:hover:bg-teal-950/60 dark:hover:text-teal-300 transition-colors cursor-pointer"
                title={`Filter by #${t}`}
              >
                #{t}
              </button>
            ))}
            {hasCustomTagEdit && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                Reclassified
              </span>
            )}
          </div>
        )}

        {/* Inline Category & Tag Editor */}
        {showTagEditor && (
          <TagEditorPanel
            question={question}
            onClose={() => setShowTagEditor(false)}
          />
        )}
      </div>

      {/* Footer action bar */}
      <div className="px-4 sm:px-5 py-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/60 rounded-b-xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {hasKey ? (
            <button
              type="button"
              onClick={() => setRevealed((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {revealed ? 'Hide Answer' : 'Reveal Answer'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowKeyEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/70 dark:hover:bg-indigo-950/60 transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {showKeyEditor ? 'Hide Answer Editor' : 'Reveal / Set Answer'}
            </button>
          )}

          {hasKey && (
            <button
              type="button"
              onClick={() => setShowKeyEditor((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Edit Key
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowTagEditor((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              showTagEditor || hasCustomTagEdit
                ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100/70'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            {showTagEditor ? 'Close Tag Editor' : 'Edit Tags'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowNotes((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            savedNote
              ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100/70'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          <span>{savedNote ? 'Notes & Discussion (1)' : 'Notes & Discussion'}</span>
          {showNotes ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Collapsible Notes & Discussion drawer */}
      {showNotes && (
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 rounded-b-xl space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Personal Study Notes (saved locally)
            </label>
            <span className="text-[11px] font-mono text-slate-400">{question.id}</span>
          </div>
          <textarea
            rows={3}
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            placeholder="Write mnemonics, rule exceptions, shortcut calculations, or textbook page references..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {draftNote !== savedNote ? 'Unsaved changes' : savedNote ? 'Synced to localStorage' : 'No notes yet'}
            </span>
            <button
              type="button"
              onClick={handleSaveNote}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {noteSavedToast ? 'Saved!' : 'Save Note'}
            </button>
          </div>
        </div>
      )}
    </article>
  );
};
