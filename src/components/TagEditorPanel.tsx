import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, RotateCcw, Save, Tag, X } from 'lucide-react';
import type { Question } from '../types/exam';
import { useExamData } from '../context/ExamDataContext';

interface TagEditorPanelProps {
  question: Question;
  onClose: () => void;
}

export const TagEditorPanel: React.FC<TagEditorPanelProps> = ({ question, onClose }) => {
  const { manifest, customTags, allTags, setQuestionTags, resetQuestionTags } = useExamData();

  const subjectsList = useMemo(
    () => Object.keys(manifest?.subjects ?? {}),
    [manifest]
  );

  const [subject, setSubject] = useState(question.subject);
  const [customSubjectMode, setCustomSubjectMode] = useState(
    !subjectsList.includes(question.subject) && subjectsList.length > 0
  );
  const [topic, setTopic] = useState(question.topic);
  const [tags, setTags] = useState<string[]>(question.tags ?? []);
  const [newTagInput, setNewTagInput] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  const hasCustomOverride = Boolean(customTags[question.id]);

  const topicsForSubject = useMemo(() => {
    const meta = manifest?.subjects[subject];
    return meta ? Object.keys(meta.topics) : [];
  }, [manifest, subject]);

  const suggestedTags = useMemo(() => {
    const currentSet = new Set(tags.map((t) => t.toLowerCase()));
    return allTags
      .filter((t) => !currentSet.has(t.toLowerCase()))
      .slice(0, 8);
  }, [allTags, tags]);

  const handleSubjectSelectChange = (val: string) => {
    if (val === '__custom__') {
      setCustomSubjectMode(true);
      setSubject('');
      return;
    }
    setCustomSubjectMode(false);
    setSubject(val);
    const nextTopics = Object.keys(manifest?.subjects[val]?.topics ?? {});
    if (nextTopics.length > 0 && !nextTopics.includes(topic)) {
      setTopic(nextTopics[0]);
    }
  };

  const addTagsFromInput = (raw: string) => {
    const pieces = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (pieces.length === 0) return;
    setTags((prev) => {
      const existingLower = new Set(prev.map((t) => t.toLowerCase()));
      const merged = [...prev];
      for (const piece of pieces) {
        if (!existingLower.has(piece.toLowerCase())) {
          merged.push(piece);
          existingLower.add(piece.toLowerCase());
        }
      }
      return merged;
    });
    setNewTagInput('');
  };

  const removeTag = (index: number) => {
    setTags((prev) => prev.filter((_, i) => i !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
      setEditingValue('');
    }
  };

  const startEditingTag = (index: number) => {
    setEditingIndex(index);
    setEditingValue(tags[index]);
  };

  const commitEditingTag = () => {
    if (editingIndex === null) return;
    const trimmed = editingValue.trim();
    if (!trimmed) {
      removeTag(editingIndex);
      return;
    }
    setTags((prev) => {
      const next = [...prev];
      next[editingIndex] = trimmed;
      return Array.from(new Set(next));
    });
    setEditingIndex(null);
    setEditingValue('');
  };

  const handleSave = () => {
    const finalSubject = subject.trim() || question.subject;
    const finalTopic = topic.trim() || question.topic;
    // Also commit any pending text in the newTagInput
    const pendingTags = newTagInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const finalTags = Array.from(new Set([...tags, ...pendingTags]));

    setQuestionTags(question.id, finalSubject, finalTopic, finalTags);
    setNewTagInput('');
    setSavedToast(true);
    window.setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 650);
  };

  const handleReset = () => {
    resetQuestionTags(question.id);
    onClose();
  };

  return (
    <div className="mt-3.5 rounded-lg border border-teal-200 dark:border-teal-800/80 bg-teal-50/50 dark:bg-teal-950/25 p-3.5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5" />
          Edit Category &amp; Tags
          {hasCustomOverride && (
            <span className="ml-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-200/80 dark:bg-teal-900/70 text-teal-900 dark:text-teal-200">
              Edited
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
        >
          Close
        </button>
      </div>

      {/* Subject & Topic reclassification */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Subject
          </label>
          {!customSubjectMode ? (
            <select
              value={subjectsList.includes(subject) ? subject : '__custom__'}
              onChange={(e) => handleSubjectSelectChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {subjectsList.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value="__custom__">+ Custom subject...</option>
            </select>
          ) : (
            <div className="flex gap-1.5">
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter subject name..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              {subjectsList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomSubjectMode(false);
                    setSubject(question.subject);
                  }}
                  className="px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  List
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Topic (choose existing or type new)
          </label>
          <input
            type="text"
            list={`topics-list-${question.id}`}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Select or type a topic..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <datalist id={`topics-list-${question.id}`}>
            {topicsForSubject.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
      </div>

      {/* Tags list (editable & removable) */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          Tags (click a tag to rename, × to remove)
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          {tags.length === 0 && (
            <span className="text-xs italic text-slate-400">No tags yet.</span>
          )}
          {tags.map((t, idx) =>
            editingIndex === idx ? (
              <span
                key={`edit-${idx}`}
                className="inline-flex items-center gap-1 rounded-md border border-teal-500 bg-white dark:bg-slate-900 px-1.5 py-0.5"
              >
                <input
                  type="text"
                  value={editingValue}
                  autoFocus
                  onChange={(e) => setEditingValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitEditingTag();
                    } else if (e.key === 'Escape') {
                      setEditingIndex(null);
                      setEditingValue('');
                    }
                  }}
                  onBlur={commitEditingTag}
                  className="w-28 text-xs font-mono bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={commitEditingTag}
                  className="text-teal-600 hover:text-teal-800 cursor-pointer"
                  title="Confirm rename"
                >
                  <Check className="w-3 h-3" />
                </button>
              </span>
            ) : (
              <span
                key={`${t}-${idx}`}
                className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs font-mono text-slate-700 dark:text-slate-200"
              >
                <button
                  type="button"
                  onClick={() => startEditingTag(idx)}
                  className="inline-flex items-center gap-1 hover:text-teal-700 dark:hover:text-teal-300 cursor-pointer"
                  title="Click to rename tag"
                >
                  <span>#{t}</span>
                  <Pencil className="w-2.5 h-2.5 opacity-50" />
                </button>
                <button
                  type="button"
                  onClick={() => removeTag(idx)}
                  className="text-slate-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                  title={`Remove tag ${t}`}
                  aria-label={`Remove tag ${t}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )
          )}
        </div>

        {/* Add new tag input */}
        <div className="flex gap-2">
          <input
            type="text"
            value={newTagInput}
            onChange={(e) => setNewTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTagsFromInput(newTagInput);
              }
            }}
            placeholder="Add new tag(s), e.g. indian_history, high-yield (comma-separated)..."
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="button"
            onClick={() => addTagsFromInput(newTagInput)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        {/* Quick suggestions */}
        {suggestedTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="mr-0.5">Quick add:</span>
            {suggestedTags.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => addTagsFromInput(st)}
                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-teal-100 dark:hover:bg-teal-900/50 hover:text-teal-800 dark:hover:text-teal-200 font-mono transition-colors cursor-pointer"
              >
                +{st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-teal-200/70 dark:border-teal-900/60">
        <div className="flex items-center gap-2">
          {hasCustomOverride ? (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset to original
            </button>
          ) : (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Saved locally · Exportable via Answer Key Mode
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {savedToast ? 'Saved!' : 'Save Tags'}
        </button>
      </div>
    </div>
  );
};
