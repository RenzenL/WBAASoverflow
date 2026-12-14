import type {
  GroupBreakdown,
  MockAnswerEntry,
  PaletteStatus,
  Question,
  ScoreBreakdown,
} from '../types/exam';

export function getPaletteStatus(entry?: MockAnswerEntry): PaletteStatus {
  if (!entry || !entry.visited) return 'not_visited';
  const hasAnswer = entry.selectedOption !== null;
  if (hasAnswer && entry.markedForReview) return 'answered_marked';
  if (hasAnswer) return 'answered';
  if (entry.markedForReview) return 'marked';
  return 'not_answered';
}

function emptyScore(): ScoreBreakdown {
  return {
    total: 0,
    attempted: 0,
    unattempted: 0,
    correct: 0,
    wrong: 0,
    unkeyedAttempted: 0,
    unkeyedTotal: 0,
    positiveMarks: 0,
    negativeMarks: 0,
    netScore: 0,
    maxEvaluatedMarks: 0,
    accuracy: null,
  };
}

function finalizeScore(acc: ScoreBreakdown): ScoreBreakdown {
  const evaluatedAttempted = acc.correct + acc.wrong;
  const net = acc.positiveMarks - acc.negativeMarks;
  return {
    ...acc,
    positiveMarks: roundMarks(acc.positiveMarks),
    negativeMarks: roundMarks(acc.negativeMarks),
    netScore: roundMarks(net),
    accuracy: evaluatedAttempted > 0 ? (acc.correct / evaluatedAttempted) * 100 : null,
  };
}

export function roundMarks(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function computeMockAnalytics(
  questions: Question[],
  answers: Record<string, MockAnswerEntry>
): {
  overall: ScoreBreakdown;
  bySubject: GroupBreakdown[];
  byTopic: GroupBreakdown[];
} {
  const overall = emptyScore();
  const subjectMap = new Map<string, ScoreBreakdown>();
  const topicMap = new Map<string, { subject: string; score: ScoreBreakdown }>();

  for (const q of questions) {
    const ans = answers[q.id];
    const selected = ans?.selectedOption ?? null;
    const correctOption = q.correct_option;
    const pos = q.marks ?? 1;
    const neg = q.negative_marks ?? 0.333;

    if (!subjectMap.has(q.subject)) {
      subjectMap.set(q.subject, emptyScore());
    }
    const topicKey = `${q.subject}:::${q.topic}`;
    if (!topicMap.has(topicKey)) {
      topicMap.set(topicKey, { subject: q.subject, score: emptyScore() });
    }

    const buckets = [overall, subjectMap.get(q.subject)!, topicMap.get(topicKey)!.score];

    for (const b of buckets) {
      b.total += 1;
      if (correctOption === null) {
        b.unkeyedTotal += 1;
      } else {
        b.maxEvaluatedMarks += pos;
      }

      if (selected === null) {
        b.unattempted += 1;
      } else {
        b.attempted += 1;
        if (correctOption === null) {
          b.unkeyedAttempted += 1;
        } else if (selected === correctOption) {
          b.correct += 1;
          b.positiveMarks += pos;
        } else {
          b.wrong += 1;
          b.negativeMarks += neg;
        }
      }
    }
  }

  const bySubject: GroupBreakdown[] = Array.from(subjectMap.entries())
    .map(([name, score]) => ({
      name,
      ...finalizeScore(score),
    }))
    .sort((a, b) => b.total - a.total);

  const byTopic: GroupBreakdown[] = Array.from(topicMap.entries())
    .map(([key, val]) => ({
      name: key.split(':::')[1],
      subject: val.subject,
      ...finalizeScore(val.score),
    }))
    .sort((a, b) => (a.subject ?? '').localeCompare(b.subject ?? '') || b.total - a.total);

  return {
    overall: finalizeScore(overall),
    bySubject,
    byTopic,
  };
}

export function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatDurationHuman(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}
