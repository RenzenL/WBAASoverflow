import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ActiveMockSession,
  CustomAnswerKey,
  CustomTagOverride,
  Manifest,
  MockTestResult,
  OptionKey,
  Question,
  SubjectMeta,
} from '../types/exam';
import {
  readStorage,
  STORAGE_KEYS,
  writeStorage,
  type ActiveMockMap,
  type BookmarkMap,
  type CustomKeyMap,
  type CustomTagMap,
  type MockResultList,
  type NoteMap,
  type PracticeAttemptMap,
} from '../utils/storage';

interface ExamDataContextValue {
  manifest: Manifest | null;
  questions: Question[];
  baseQuestions: Question[];
  loading: boolean;
  error: string | null;

  // User persistence state
  practiceAttempts: PracticeAttemptMap;
  bookmarks: BookmarkMap;
  notes: NoteMap;
  customKeys: CustomKeyMap;
  customTags: CustomTagMap;
  activeMocks: ActiveMockMap;
  mockResults: MockResultList;

  // Derived counters & vocabularies
  keyedCount: number;
  solvedCount: number;
  bookmarkedCount: number;
  customTagCount: number;
  allTags: string[];

  // Mutations
  recordPracticeAttempt: (questionId: string, option: OptionKey) => void;
  clearPracticeAttempt: (questionId: string) => void;
  toggleBookmark: (questionId: string) => void;
  saveNote: (questionId: string, note: string) => void;
  setAnswerKey: (questionId: string, correctOption: OptionKey | null, explanation?: string) => void;
  bulkSetAnswerKeys: (entries: Array<{ questionId: string; correctOption: OptionKey | null; explanation?: string }>) => void;
  importAnswerKeysFromJson: (raw: unknown) => { imported: number; error?: string };
  clearAllCustomKeys: () => void;
  setQuestionTags: (questionId: string, subject: string, topic: string, tags: string[]) => void;
  resetQuestionTags: (questionId: string) => void;
  clearAllCustomTags: () => void;

  // Mock test persistence
  saveActiveMock: (session: ActiveMockSession) => void;
  clearActiveMock: (testId: string) => void;
  addMockResult: (result: MockTestResult) => void;
  deleteMockResult: (resultId: string) => void;

  // Fetch full test paper directly from public/data/full_tests/*.json merged with customKeys
  getTestQuestions: (testId: string) => Promise<Question[]>;
}

const ExamDataContext = createContext<ExamDataContextValue | null>(null);

export function ExamDataProvider({ children }: { children: React.ReactNode }) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [baseQuestions, setBaseQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [practiceAttempts, setPracticeAttempts] = useState<PracticeAttemptMap>(() =>
    readStorage<PracticeAttemptMap>(STORAGE_KEYS.PRACTICE_ATTEMPTS, {})
  );
  const [bookmarks, setBookmarks] = useState<BookmarkMap>(() =>
    readStorage<BookmarkMap>(STORAGE_KEYS.BOOKMARKS, {})
  );
  const [notes, setNotes] = useState<NoteMap>(() =>
    readStorage<NoteMap>(STORAGE_KEYS.NOTES, {})
  );
  const [customKeys, setCustomKeys] = useState<CustomKeyMap>(() =>
    readStorage<CustomKeyMap>(STORAGE_KEYS.CUSTOM_KEYS, {})
  );
  const [customTags, setCustomTags] = useState<CustomTagMap>(() =>
    readStorage<CustomTagMap>(STORAGE_KEYS.CUSTOM_TAGS, {})
  );
  const [activeMocks, setActiveMocks] = useState<ActiveMockMap>(() =>
    readStorage<ActiveMockMap>(STORAGE_KEYS.ACTIVE_MOCKS, {})
  );
  const [mockResults, setMockResults] = useState<MockResultList>(() =>
    readStorage<MockResultList>(STORAGE_KEYS.MOCK_RESULTS, [])
  );

  // Load manifest.json and all_questions.json on startup
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [manifestRes, questionsRes] = await Promise.all([
          fetch('/data/manifest.json'),
          fetch('/data/all_questions.json'),
        ]);
        if (!manifestRes.ok) {
          throw new Error(`Failed to load /data/manifest.json (${manifestRes.status})`);
        }
        if (!questionsRes.ok) {
          throw new Error(`Failed to load /data/all_questions.json (${questionsRes.status})`);
        }
        const [manifestData, questionsData] = (await Promise.all([
          manifestRes.json(),
          questionsRes.json(),
        ])) as [Manifest, Question[]];

        if (!cancelled) {
          setManifest(manifestData);
          setBaseQuestions(questionsData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load exam dataset.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Merge custom answer keys and tag/classification overrides on top of base dataset
  const applyCustomKeys = useCallback(
    (list: Question[]): Question[] =>
      list.map((q) => {
        const keyOverride = customKeys[q.id];
        const tagOverride = customTags[q.id];
        if (!keyOverride && !tagOverride) return q;

        let next = q;
        if (keyOverride) {
          const customExp =
            typeof keyOverride.explanation === 'string' && keyOverride.explanation.trim().length > 0
              ? keyOverride.explanation
              : undefined;
          next = {
            ...next,
            correct_option: keyOverride.correct_option ?? next.correct_option,
            explanation: customExp ?? next.explanation,
          };
        }
        if (tagOverride) {
          next = {
            ...next,
            subject: tagOverride.subject.trim() || next.subject,
            topic: tagOverride.topic.trim() || next.topic,
            tags: tagOverride.tags,
          };
        }
        return next;
      }),
    [customKeys, customTags]
  );

  const questions = useMemo(
    () => applyCustomKeys(baseQuestions),
    [baseQuestions, applyCustomKeys]
  );

  // Dynamically recompute manifest.subjects from merged questions so reclassifications update all counts live
  const liveManifest = useMemo<Manifest | null>(() => {
    if (!manifest) return null;
    if (questions.length === 0) return manifest;

    const subjectBuckets = new Map<
      string,
      { total: number; keyed: number; topics: Map<string, number> }
    >();

    for (const q of questions) {
      let bucket = subjectBuckets.get(q.subject);
      if (!bucket) {
        bucket = { total: 0, keyed: 0, topics: new Map() };
        subjectBuckets.set(q.subject, bucket);
      }
      bucket.total += 1;
      if (q.correct_option !== null) bucket.keyed += 1;
      bucket.topics.set(q.topic, (bucket.topics.get(q.topic) ?? 0) + 1);
    }

    const subjects: Record<string, SubjectMeta> = {};
    const sortedEntries = Array.from(subjectBuckets.entries()).sort(
      (a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0])
    );

    for (const [subjName, bucket] of sortedEntries) {
      const existingMeta = manifest.subjects[subjName];
      const sortedTopics = Object.fromEntries(
        Array.from(bucket.topics.entries()).sort(
          (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
        )
      );
      subjects[subjName] = {
        total: bucket.total,
        keyed_questions: bucket.keyed,
        file:
          existingMeta?.file ??
          `topic_wise/${subjName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`,
        topics: sortedTopics,
      };
    }

    return {
      ...manifest,
      total_questions: questions.length,
      subjects,
    };
  }, [manifest, questions]);

  const keyedCount = useMemo(
    () => questions.filter((q) => q.correct_option !== null).length,
    [questions]
  );

  const solvedCount = useMemo(
    () => Object.keys(practiceAttempts).length,
    [practiceAttempts]
  );

  const bookmarkedCount = useMemo(
    () => Object.values(bookmarks).filter(Boolean).length,
    [bookmarks]
  );

  const customTagCount = useMemo(
    () => Object.keys(customTags).length,
    [customTags]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of questions) {
      for (const t of q.tags ?? []) {
        const clean = t.trim();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [questions]);

  const recordPracticeAttempt = useCallback((questionId: string, option: OptionKey) => {
    setPracticeAttempts((prev) => {
      const next: PracticeAttemptMap = {
        ...prev,
        [questionId]: {
          selectedOption: option,
          attemptedAt: new Date().toISOString(),
        },
      };
      writeStorage(STORAGE_KEYS.PRACTICE_ATTEMPTS, next);
      return next;
    });
  }, []);

  const clearPracticeAttempt = useCallback((questionId: string) => {
    setPracticeAttempts((prev) => {
      const next = { ...prev };
      delete next[questionId];
      writeStorage(STORAGE_KEYS.PRACTICE_ATTEMPTS, next);
      return next;
    });
  }, []);

  const toggleBookmark = useCallback((questionId: string) => {
    setBookmarks((prev) => {
      const next = { ...prev };
      if (next[questionId]) {
        delete next[questionId];
      } else {
        next[questionId] = true;
      }
      writeStorage(STORAGE_KEYS.BOOKMARKS, next);
      return next;
    });
  }, []);

  const saveNote = useCallback((questionId: string, note: string) => {
    setNotes((prev) => {
      const next = { ...prev };
      if (note.trim().length === 0) {
        delete next[questionId];
      } else {
        next[questionId] = note;
      }
      writeStorage(STORAGE_KEYS.NOTES, next);
      return next;
    });
  }, []);

  const setAnswerKey = useCallback(
    (questionId: string, correctOption: OptionKey | null, explanation?: string) => {
      setCustomKeys((prev) => {
        const existing = prev[questionId];
        const nextEntry: CustomAnswerKey = {
          correct_option: correctOption,
          explanation: explanation !== undefined ? explanation : existing?.explanation,
          updatedAt: new Date().toISOString(),
        };
        const next: CustomKeyMap = { ...prev, [questionId]: nextEntry };
        writeStorage(STORAGE_KEYS.CUSTOM_KEYS, next);
        return next;
      });
    },
    []
  );

  const bulkSetAnswerKeys = useCallback(
    (
      entries: Array<{
        questionId: string;
        correctOption: OptionKey | null;
        explanation?: string;
      }>
    ) => {
      const now = new Date().toISOString();
      setCustomKeys((prev) => {
        const next: CustomKeyMap = { ...prev };
        for (const item of entries) {
          const existing = next[item.questionId];
          next[item.questionId] = {
            correct_option: item.correctOption,
            explanation:
              item.explanation !== undefined ? item.explanation : existing?.explanation,
            updatedAt: now,
          };
        }
        writeStorage(STORAGE_KEYS.CUSTOM_KEYS, next);
        return next;
      });
    },
    []
  );

  const importAnswerKeysFromJson = useCallback(
    (raw: unknown): { imported: number; error?: string } => {
      const validOptions = new Set(['A', 'B', 'C', 'D']);
      const now = new Date().toISOString();
      const updates: CustomKeyMap = {};
      const tagUpdates: CustomTagMap = {};
      const baseById = new Map(baseQuestions.map((q) => [q.id, q]));

      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && typeof item === 'object' && typeof (item as Question).id === 'string') {
            const q = item as Partial<Question>;
            const opt =
              typeof q.correct_option === 'string' && validOptions.has(q.correct_option.toUpperCase())
                ? (q.correct_option.toUpperCase() as OptionKey)
                : null;
            if (opt !== null || (typeof q.explanation === 'string' && q.explanation.trim().length > 0)) {
              updates[q.id!] = {
                correct_option: opt,
                explanation: typeof q.explanation === 'string' ? q.explanation : undefined,
                updatedAt: now,
              };
            }
            const base = baseById.get(q.id!);
            const importedTags = Array.isArray(q.tags)
              ? q.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
              : null;
            const subjChanged = typeof q.subject === 'string' && base && q.subject !== base.subject;
            const topicChanged = typeof q.topic === 'string' && base && q.topic !== base.topic;
            const tagsChanged =
              importedTags !== null &&
              base &&
              JSON.stringify(importedTags) !== JSON.stringify(base.tags);
            if (subjChanged || topicChanged || tagsChanged) {
              tagUpdates[q.id!] = {
                subject: typeof q.subject === 'string' ? q.subject.trim() : base!.subject,
                topic: typeof q.topic === 'string' ? q.topic.trim() : base!.topic,
                tags: importedTags ?? base!.tags,
                updatedAt: now,
              };
            }
          }
        }
      } else if (raw && typeof raw === 'object') {
        for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
          if (typeof val === 'string' && validOptions.has(val.toUpperCase())) {
            updates[id] = {
              correct_option: val.toUpperCase() as OptionKey,
              updatedAt: now,
            };
          } else if (val && typeof val === 'object') {
            const obj = val as Partial<CustomAnswerKey>;
            const opt =
              typeof obj.correct_option === 'string' &&
              validOptions.has(obj.correct_option.toUpperCase())
                ? (obj.correct_option.toUpperCase() as OptionKey)
                : null;
            updates[id] = {
              correct_option: opt,
              explanation: typeof obj.explanation === 'string' ? obj.explanation : undefined,
              updatedAt: now,
            };
          }
        }
      } else {
        return { imported: 0, error: 'Unsupported JSON format. Upload an array of questions or a { questionId: "A" } map.' };
      }

      const keyCount = Object.keys(updates).length;
      const tagCount = Object.keys(tagUpdates).length;
      if (keyCount === 0 && tagCount === 0) {
        return { imported: 0, error: 'No answer keys, explanations, or tag changes found in the uploaded JSON.' };
      }

      if (keyCount > 0) {
        setCustomKeys((prev) => {
          const next = { ...prev, ...updates };
          writeStorage(STORAGE_KEYS.CUSTOM_KEYS, next);
          return next;
        });
      }
      if (tagCount > 0) {
        setCustomTags((prev) => {
          const next = { ...prev, ...tagUpdates };
          writeStorage(STORAGE_KEYS.CUSTOM_TAGS, next);
          return next;
        });
      }

      return { imported: Math.max(keyCount, tagCount) };
    },
    [baseQuestions]
  );

  const clearAllCustomKeys = useCallback(() => {
    setCustomKeys({});
    writeStorage(STORAGE_KEYS.CUSTOM_KEYS, {});
  }, []);

  const setQuestionTags = useCallback(
    (questionId: string, subject: string, topic: string, tags: string[]) => {
      const cleanedTags = Array.from(
        new Set(tags.map((t) => t.trim()).filter((t) => t.length > 0))
      );
      const entry: CustomTagOverride = {
        subject: subject.trim(),
        topic: topic.trim(),
        tags: cleanedTags,
        updatedAt: new Date().toISOString(),
      };
      setCustomTags((prev) => {
        const next: CustomTagMap = { ...prev, [questionId]: entry };
        writeStorage(STORAGE_KEYS.CUSTOM_TAGS, next);
        return next;
      });
    },
    []
  );

  const resetQuestionTags = useCallback((questionId: string) => {
    setCustomTags((prev) => {
      if (!(questionId in prev)) return prev;
      const next = { ...prev };
      delete next[questionId];
      writeStorage(STORAGE_KEYS.CUSTOM_TAGS, next);
      return next;
    });
  }, []);

  const clearAllCustomTags = useCallback(() => {
    setCustomTags({});
    writeStorage(STORAGE_KEYS.CUSTOM_TAGS, {});
  }, []);

  const saveActiveMock = useCallback((session: ActiveMockSession) => {
    setActiveMocks((prev) => {
      const next = { ...prev, [session.testId]: session };
      writeStorage(STORAGE_KEYS.ACTIVE_MOCKS, next);
      return next;
    });
  }, []);

  const clearActiveMock = useCallback((testId: string) => {
    setActiveMocks((prev) => {
      const next = { ...prev };
      delete next[testId];
      writeStorage(STORAGE_KEYS.ACTIVE_MOCKS, next);
      return next;
    });
  }, []);

  const addMockResult = useCallback((result: MockTestResult) => {
    setMockResults((prev) => {
      const next = [result, ...prev];
      writeStorage(STORAGE_KEYS.MOCK_RESULTS, next);
      return next;
    });
  }, []);

  const deleteMockResult = useCallback((resultId: string) => {
    setMockResults((prev) => {
      const next = prev.filter((r) => r.id !== resultId);
      writeStorage(STORAGE_KEYS.MOCK_RESULTS, next);
      return next;
    });
  }, []);

  const getTestQuestions = useCallback(
    async (testId: string): Promise<Question[]> => {
      const testMeta = manifest?.tests.find((t) => t.id === testId);
      if (testMeta) {
        try {
          const res = await fetch(`/data/${testMeta.file}`);
          if (res.ok) {
            const raw = (await res.json()) as Question[];
            return applyCustomKeys(raw).sort((a, b) => a.question_number - b.question_number);
          }
        } catch {
          // fall back to filtering baseQuestions
        }
        return questions
          .filter((q) => q.year === testMeta.year)
          .sort((a, b) => a.question_number - b.question_number);
      }
      return [];
    },
    [manifest, applyCustomKeys, questions]
  );

  const value: ExamDataContextValue = {
    manifest: liveManifest,
    questions,
    baseQuestions,
    loading,
    error,
    practiceAttempts,
    bookmarks,
    notes,
    customKeys,
    customTags,
    activeMocks,
    mockResults,
    keyedCount,
    solvedCount,
    bookmarkedCount,
    customTagCount,
    allTags,
    recordPracticeAttempt,
    clearPracticeAttempt,
    toggleBookmark,
    saveNote,
    setAnswerKey,
    bulkSetAnswerKeys,
    importAnswerKeysFromJson,
    clearAllCustomKeys,
    setQuestionTags,
    resetQuestionTags,
    clearAllCustomTags,
    saveActiveMock,
    clearActiveMock,
    addMockResult,
    deleteMockResult,
    getTestQuestions,
  };

  return <ExamDataContext.Provider value={value}>{children}</ExamDataContext.Provider>;
}

export function useExamData() {
  const ctx = useContext(ExamDataContext);
  if (!ctx) {
    throw new Error('useExamData must be used inside ExamDataProvider');
  }
  return ctx;
}
