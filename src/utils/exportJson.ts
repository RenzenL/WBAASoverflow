import type { Manifest, Question } from '../types/exam';

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Strips undefined explanation so exported JSON stays faithful to schema
 * while preserving explanation whenever set.
 */
export function normalizeForExport(questions: Question[]): Question[] {
  return questions.map((q) => {
    const out: Question = {
      id: q.id,
      exam: q.exam,
      year: q.year,
      paper: q.paper,
      series: q.series,
      question_number: q.question_number,
      subject: q.subject,
      topic: q.topic,
      question_text: q.question_text,
      options: q.options,
      correct_option: q.correct_option,
      marks: q.marks,
      negative_marks: q.negative_marks,
      has_diagram: q.has_diagram,
      tags: q.tags,
    };
    if (q.explanation && q.explanation.trim().length > 0) {
      out.explanation = q.explanation.trim();
    }
    return out;
  });
}

export function exportAllQuestionsJson(questions: Question[]): void {
  downloadJsonFile('all_questions.json', normalizeForExport(questions));
}

export function exportFullTestJson(questions: Question[], year: number): void {
  const testQuestions = questions
    .filter((q) => q.year === year)
    .sort((a, b) => a.question_number - b.question_number);
  downloadJsonFile(`wbaas_${year}_prelims.json`, normalizeForExport(testQuestions));
}

export function exportTopicWiseJson(
  questions: Question[],
  subject: string,
  manifest: Manifest | null
): void {
  const subjectMeta = manifest?.subjects[subject];
  const filePath = subjectMeta?.file ?? `topic_wise/${subject.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`;
  const filename = filePath.split('/').pop() ?? 'topic.json';
  const subjectQuestions = questions
    .filter((q) => q.subject === subject)
    .sort((a, b) => a.year - b.year || a.question_number - b.question_number);
  downloadJsonFile(filename, normalizeForExport(subjectQuestions));
}
