#!/usr/bin/env node
/**
 * Merges all WBAAS Prelims PYQ datasets from:
 *   1. ./public/data/full_tests/ (existing papers & any saved answer keys)
 *   2. ./resources/prelims/wb_audit_pyq_dataset/ (raw/unzipped year folders)
 *   3. ./dataset/ (drop future PYQ folders or wbaas_<year>_prelims.json files here)
 *
 * Normalizes subjects, deduplicates by question `id`, and regenerates:
 *   - public/data/full_tests/wbaas_<year>_prelims.json
 *   - public/data/all_questions.json
 *   - public/data/topic_wise/<subject_slug>.json
 *   - public/data/manifest.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');
const FULL_TESTS_DIR = path.join(PUBLIC_DATA_DIR, 'full_tests');
const TOPIC_WISE_DIR = path.join(PUBLIC_DATA_DIR, 'topic_wise');

const SOURCE_DIRS = [
  FULL_TESTS_DIR,
  path.join(ROOT, 'resources', 'prelims', 'wb_audit_pyq_dataset'),
  path.join(ROOT, 'dataset'),
];

const SUBJECT_ALIASES = {
  'Auditing, Economy & Public Finance': 'Auditing & Public Finance',
  'Auditing & Economy': 'Auditing & Public Finance',
  'English': 'English Composition',
  'General Studies': 'General Studies & Current Affairs',
};

const SUBJECT_SLUGS = {
  'English Composition': 'english_composition',
  'General Studies & Current Affairs': 'general_studies_current_affairs',
  'Accounting & Financial Management': 'accounting_financial_management',
  'Business Mathematics & Statistics': 'business_mathematics_statistics',
  'Auditing & Public Finance': 'auditing_public_finance',
  'Logical Reasoning': 'logical_reasoning',
};

function slugify(str) {
  return (
    SUBJECT_SLUGS[str] ??
    str
      .toLowerCase()
      .replace(/&/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
  );
}

function normalizeSubject(subject) {
  const trimmed = String(subject ?? '').trim();
  return SUBJECT_ALIASES[trimmed] ?? trimmed;
}

/**
 * Recursively finds full-test question JSON files (e.g. wbaas_2021_prelims.json)
 * while skipping manifest.json, all_questions.json, and topic_wise/*.json.
 */
function findQuestionJsonFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'topic_wise' || entry.name === 'node_modules') continue;
      findQuestionJsonFiles(fullPath, results);
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      const lower = entry.name.toLowerCase();
      if (lower === 'manifest.json' || lower === 'all_questions.json') continue;
      if (/wbaas_\d{4}_prelims\.json$/i.test(lower) || /full_tests?/i.test(path.dirname(fullPath))) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

function normalizeQuestion(raw) {
  const subject = normalizeSubject(raw.subject);
  const subjectSlug = slugify(subject);
  const year = Number(raw.year);
  const qNum = Number(raw.question_number);
  const paper = raw.paper ?? 'Prelims';
  const tagsSet = new Set(Array.isArray(raw.tags) ? raw.tags : []);
  tagsSet.add(String(year));
  tagsSet.add(String(paper).toLowerCase());
  tagsSet.delete('auditing_economy_public_finance');
  tagsSet.add(subjectSlug);

  const normalized = {
    id: String(raw.id),
    exam: raw.exam ?? 'WB Audit & Accounts Service',
    year,
    paper,
    series: String(raw.series ?? '').trim() || 'A',
    question_number: qNum,
    subject,
    topic: String(raw.topic ?? 'Miscellaneous').trim(),
    question_text: String(raw.question_text ?? ''),
    options: {
      A: String(raw.options?.A ?? ''),
      B: String(raw.options?.B ?? ''),
      C: String(raw.options?.C ?? ''),
      D: String(raw.options?.D ?? ''),
    },
    correct_option: raw.correct_option ?? null,
    marks: typeof raw.marks === 'number' ? raw.marks : 1,
    negative_marks: typeof raw.negative_marks === 'number' ? raw.negative_marks : 0.333,
    has_diagram: Boolean(raw.has_diagram),
    tags: Array.from(tagsSet),
  };

  if (typeof raw.explanation === 'string' && raw.explanation.trim().length > 0) {
    normalized.explanation = raw.explanation.trim();
  }

  return normalized;
}

function main() {
  const discoveredFiles = [];
  for (const dir of SOURCE_DIRS) {
    findQuestionJsonFiles(dir, discoveredFiles);
  }

  // Deduplicate file paths while preserving order
  const uniqueFiles = Array.from(new Set(discoveredFiles.map((f) => path.resolve(f))));
  if (uniqueFiles.length === 0) {
    console.error('No WBAAS prelims question JSON files found.');
    process.exit(1);
  }

  console.log(`Found ${uniqueFiles.length} source JSON file(s):`);
  uniqueFiles.forEach((f) => console.log(`  - ${path.relative(ROOT, f)}`));

  // Merge & deduplicate by question id (preserving existing answer keys & explanations)
  const byId = new Map();
  for (const filePath of uniqueFiles) {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed)) continue;

    for (const raw of parsed) {
      if (!raw || !raw.id) continue;
      const q = normalizeQuestion(raw);
      const existing = byId.get(q.id);
      if (existing) {
        // Preserve any non-null answer key or explanation from earlier sources
        if (q.correct_option === null && existing.correct_option !== null) {
          q.correct_option = existing.correct_option;
        }
        if (!q.explanation && existing.explanation) {
          q.explanation = existing.explanation;
        }
      }
      byId.set(q.id, q);
    }
  }

  // Sort all questions: newest year first, then question_number ascending
  const allQuestions = Array.from(byId.values()).sort(
    (a, b) => b.year - a.year || a.question_number - b.question_number
  );

  // Group by year for full_tests
  const byYear = new Map();
  for (const q of allQuestions) {
    if (!byYear.has(q.year)) byYear.set(q.year, []);
    byYear.get(q.year).push(q);
  }

  fs.mkdirSync(FULL_TESTS_DIR, { recursive: true });
  fs.mkdirSync(TOPIC_WISE_DIR, { recursive: true });

  const tests = [];
  const sortedYearsDesc = Array.from(byYear.keys()).sort((a, b) => b - a);
  for (const year of sortedYearsDesc) {
    const yearQuestions = byYear.get(year).sort((a, b) => a.question_number - b.question_number);
    const filename = `wbaas_${year}_prelims.json`;
    const outPath = path.join(FULL_TESTS_DIR, filename);
    fs.writeFileSync(outPath, JSON.stringify(yearQuestions, null, 2) + '\n', 'utf8');

    const first = yearQuestions[0];
    tests.push({
      id: `wbaas-${year}-prelims`,
      year,
      series: first.series,
      questions: yearQuestions.length,
      duration_minutes: 150,
      full_marks: yearQuestions.reduce((sum, q) => sum + (q.marks ?? 1), 0),
      negative_marking: first.negative_marks ?? 0.333,
      file: `full_tests/${filename}`,
    });
  }

  // Group by normalized subject for topic_wise
  const bySubject = new Map();
  for (const q of allQuestions) {
    if (!bySubject.has(q.subject)) bySubject.set(q.subject, []);
    bySubject.get(q.subject).push(q);
  }

  // Remove stale topic_wise/*.json files before regenerating
  for (const existingFile of fs.readdirSync(TOPIC_WISE_DIR)) {
    if (existingFile.endsWith('.json')) {
      fs.unlinkSync(path.join(TOPIC_WISE_DIR, existingFile));
    }
  }

  const subjectsManifest = {};
  const sortedSubjects = Array.from(bySubject.entries()).sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])
  );

  for (const [subjectName, subQuestions] of sortedSubjects) {
    const slug = slugify(subjectName);
    const filename = `${slug}.json`;
    const sortedSub = [...subQuestions].sort(
      (a, b) => b.year - a.year || a.question_number - b.question_number
    );
    fs.writeFileSync(
      path.join(TOPIC_WISE_DIR, filename),
      JSON.stringify(sortedSub, null, 2) + '\n',
      'utf8'
    );

    const topicCounts = new Map();
    for (const q of sortedSub) {
      topicCounts.set(q.topic, (topicCounts.get(q.topic) ?? 0) + 1);
    }
    const sortedTopics = Object.fromEntries(
      Array.from(topicCounts.entries()).sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
      )
    );

    subjectsManifest[subjectName] = {
      total: sortedSub.length,
      file: `topic_wise/${filename}`,
      topics: sortedTopics,
    };
  }

  // Write all_questions.json
  fs.writeFileSync(
    path.join(PUBLIC_DATA_DIR, 'all_questions.json'),
    JSON.stringify(allQuestions, null, 2) + '\n',
    'utf8'
  );

  // Write manifest.json
  const manifest = {
    exam: 'West Bengal Audit & Accounts Service (WBAAS) Prelims',
    total_questions: allQuestions.length,
    tests,
    subjects: subjectsManifest,
  };
  fs.writeFileSync(
    path.join(PUBLIC_DATA_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  // Summary diagnostics
  const diagramIds = allQuestions.filter((q) => q.has_diagram).map((q) => q.id);
  const mathQuestions = allQuestions.filter((q) =>
    [q.question_text, q.options.A, q.options.B, q.options.C, q.options.D].some((t) =>
      t.includes('$')
    )
  ).length;

  console.log('\nMerge complete!');
  console.log(`  Total unique questions : ${allQuestions.length}`);
  console.log(`  Papers (${tests.length})            : ${tests.map((t) => `${t.year} (S-${t.series}: ${t.questions})`).join(', ')}`);
  console.log(`  Subjects (${sortedSubjects.length})          :`);
  for (const [subj, list] of sortedSubjects) {
    console.log(`    - ${subj}: ${list.length}`);
  }
  console.log(`  Questions with math ($): ${mathQuestions}`);
  console.log(`  Diagram questions (${diagramIds.length})  : ${diagramIds.join(', ')}`);
}

main();
