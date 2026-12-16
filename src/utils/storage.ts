import type {
  ActiveMockSession,
  CustomAnswerKey,
  CustomTagOverride,
  MockTestResult,
  PracticeAttempt,
} from '../types/exam';

export const STORAGE_KEYS = {
  PRACTICE_ATTEMPTS: 'wbaas_practice_attempts_v1',
  BOOKMARKS: 'wbaas_bookmarks_v1',
  NOTES: 'wbaas_notes_v1',
  CUSTOM_KEYS: 'wbaas_custom_keys_v1',
  CUSTOM_TAGS: 'wbaas_custom_tags_v1',
  MOCK_RESULTS: 'wbaas_mock_results_v1',
  ACTIVE_MOCKS: 'wbaas_active_mocks_v1',
  THEME: 'wbaas_theme_v1',
} as const;

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Failed to persist ${key} to localStorage:`, err);
  }
}

export type PracticeAttemptMap = Record<string, PracticeAttempt>;
export type BookmarkMap = Record<string, boolean>;
export type NoteMap = Record<string, string>;
export type CustomKeyMap = Record<string, CustomAnswerKey>;
export type CustomTagMap = Record<string, CustomTagOverride>;
export type ActiveMockMap = Record<string, ActiveMockSession>;
export type MockResultList = MockTestResult[];
