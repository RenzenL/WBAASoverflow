export type OptionKey = 'A' | 'B' | 'C' | 'D';

export const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export interface Question {
  id: string;
  exam: string;
  year: number;
  paper: string;
  series: string;
  question_number: number;
  subject: string;
  topic: string;
  question_text: string;
  options: Record<OptionKey, string>;
  correct_option: OptionKey | null;
  explanation?: string;
  marks: number;
  negative_marks: number;
  has_diagram: boolean;
  tags: string[];
}

export interface TestMeta {
  id: string;
  year: number;
  series: string;
  questions: number;
  keyed_questions?: number;
  duration_minutes: number;
  full_marks: number;
  negative_marking: number;
  file: string;
}

export interface SubjectMeta {
  total: number;
  keyed_questions?: number;
  file: string;
  topics: Record<string, number>;
}

export interface Manifest {
  exam: string;
  total_questions: number;
  keyed_questions?: number;
  tests: TestMeta[];
  subjects: Record<string, SubjectMeta>;
}

export interface CustomAnswerKey {
  correct_option: OptionKey | null;
  explanation?: string;
  updatedAt: string;
}

export interface CustomTagOverride {
  subject: string;
  topic: string;
  tags: string[];
  updatedAt: string;
}

export interface PracticeAttempt {
  selectedOption: OptionKey;
  attemptedAt: string;
}

export type PaletteStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked'
  | 'answered_marked';

export interface MockAnswerEntry {
  selectedOption: OptionKey | null;
  visited: boolean;
  markedForReview: boolean;
}

export interface ActiveMockSession {
  testId: string;
  startedAt: string;
  remainingSeconds: number;
  currentIndex: number;
  isPaused: boolean;
  answers: Record<string, MockAnswerEntry>;
}

export interface MockTestResult {
  id: string;
  testId: string;
  year: number;
  series: string;
  submittedAt: string;
  timeSpentSeconds: number;
  durationSeconds: number;
  autoSubmitted: boolean;
  answers: Record<string, MockAnswerEntry>;
}

export interface ScoreBreakdown {
  total: number;
  attempted: number;
  unattempted: number;
  correct: number;
  wrong: number;
  unkeyedAttempted: number;
  unkeyedTotal: number;
  positiveMarks: number;
  negativeMarks: number;
  netScore: number;
  maxEvaluatedMarks: number;
  accuracy: number | null; // null when 0 evaluated attempts
}

export interface GroupBreakdown extends ScoreBreakdown {
  name: string;
  subject?: string;
}
