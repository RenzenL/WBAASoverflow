#!/usr/bin/env node
/**
 * Merges extracted WBAAS Prelims answer keys and explanations from:
 *   - ./answer keys_prelims/
 *   - ./resources/answer keys_prelims/
 *
 * Supports:
 *   1. Lookup maps (answer_key_<year>.json): { "<id>": { question_number, correct_option, explanation } }
 *   2. Solved question arrays (wbaas_<year>_prelims_solved.json): [ { id, year, question_number, correct_option, explanation, ... } ]
 *   3. .zip archives containing either format
 *
 * Updates all dataset files in public/data/:
 *   - public/data/full_tests/wbaas_<year>_prelims.json
 *   - public/data/all_questions.json
 *   - public/data/topic_wise/*.json
 *   - public/data/manifest.json (adds keyed_questions counts)
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');
const FULL_TESTS_DIR = path.join(PUBLIC_DATA_DIR, 'full_tests');
const TOPIC_WISE_DIR = path.join(PUBLIC_DATA_DIR, 'topic_wise');

const ANSWER_KEY_DIRS = [
  path.join(ROOT, 'answer keys_prelims'),
  path.join(ROOT, 'resources', 'answer keys_prelims'),
];

const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D']);

function normalizeOption(val) {
  if (typeof val !== 'string') return null;
  const upper = val.trim().toUpperCase();
  return VALID_OPTIONS.has(upper) ? upper : null;
}

function normalizeExplanation(val) {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function inferYearFromString(str) {
  const m = String(str).match(/\b(20\d{2})\b/);
  return m ? Number(m[1]) : null;
}

function collectFiles(dir, jsonFiles = [], zipFiles = []) {
  if (!fs.existsSync(dir)) return { jsonFiles, zipFiles };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, jsonFiles, zipFiles);
    } else if (entry.isFile()) {
      const lower = entry.name.toLowerCase();
      if (lower.endsWith('.json')) jsonFiles.push(full);
      else if (lower.endsWith('.zip')) zipFiles.push(full);
    }
  }
  return { jsonFiles, zipFiles };
}

function extractZipToTemp(zipPath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wbaas-keys-'));
  try {
    if (process.platform === 'win32') {
      execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${tmpDir.replace(/'/g, "''")}' -Force`,
        ],
        { stdio: 'pipe' }
      );
    } else {
      execFileSync('unzip', ['-o', zipPath, '-d', tmpDir], { stdio: 'pipe' });
    }
  } catch (err) {
    console.warn(`Warning: failed to extract ${zipPath}:`, err.message);
  }
  return tmpDir;
}

function mergeEntry(map, key, next) {
  const existing = map.get(key);
  if (!existing) {
    map.set(key, { ...next });
    return;
  }
  if (!existing.correct_option && next.correct_option) {
    existing.correct_option = next.correct_option;
  }
  if (!existing.explanation && next.explanation) {
    existing.explanation = next.explanation;
  }
}

function ingestJsonFile(filePath, byId, byYearNum) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const fileYear = inferYearFromString(filePath);
  let count = 0;

  if (Array.isArray(raw)) {
    // Format B: solved question array (wbaas_<year>_prelims_solved.json)
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const correct_option = normalizeOption(item.correct_option);
      const explanation = normalizeExplanation(item.explanation);
      if (!correct_option && !explanation) continue;

      const entry = { correct_option, explanation };
      if (typeof item.id === 'string' && item.id.trim()) {
        mergeEntry(byId, item.id.trim(), entry);
      }
      const yr = Number(item.year) || inferYearFromString(item.id) || fileYear;
      const qNum = Number(item.question_number);
      if (yr && qNum) {
        mergeEntry(byYearNum, `${yr}:${qNum}`, entry);
      }
      count++;
    }
  } else if (raw && typeof raw === 'object') {
    // Format A: lookup map (answer_key_<year>.json)
    for (const [id, val] of Object.entries(raw)) {
      if (!val || typeof val !== 'object') continue;
      const correct_option = normalizeOption(val.correct_option);
      const explanation = normalizeExplanation(val.explanation);
      if (!correct_option && !explanation) continue;

      const entry = { correct_option, explanation };
      mergeEntry(byId, id.trim(), entry);

      const yr = Number(val.year) || inferYearFromString(id) || fileYear;
      const qNum = Number(val.question_number);
      if (yr && qNum) {
        mergeEntry(byYearNum, `${yr}:${qNum}`, entry);
      }
      count++;
    }
  }

  return count;
}

function applyKeysToQuestions(questions, byId, byYearNum) {
  let matched = 0;
  let missing = [];

  const updated = questions.map((q) => {
    const keyEntry = byId.get(q.id) ?? byYearNum.get(`${q.year}:${q.question_number}`);
    if (!keyEntry) {
      missing.push(q.id);
      return q;
    }

    matched++;
    const next = {
      ...q,
      correct_option: keyEntry.correct_option ?? q.correct_option ?? null,
    };
    const exp = keyEntry.explanation ?? normalizeExplanation(q.explanation);
    if (exp) {
      next.explanation = exp;
    }
    return next;
  });

  return { updated, matched, missing };
}

function main() {
  const jsonFiles = [];
  const zipFiles = [];
  for (const dir of ANSWER_KEY_DIRS) {
    collectFiles(dir, jsonFiles, zipFiles);
  }

  const tempDirs = [];
  for (const zipPath of zipFiles) {
    const tmpDir = extractZipToTemp(zipPath);
    tempDirs.push(tmpDir);
    collectFiles(tmpDir, jsonFiles, []);
  }

  if (jsonFiles.length === 0) {
    console.error('No answer key JSON files found in "answer keys_prelims/" or "resources/answer keys_prelims/".');
    process.exit(1);
  }

  // Prefer answer_key_<year>.json first, then solved arrays as fallback/enrichment
  const orderedFiles = [...jsonFiles].sort((a, b) => {
    const aIsMap = path.basename(a).startsWith('answer_key_') ? 0 : 1;
    const bIsMap = path.basename(b).startsWith('answer_key_') ? 0 : 1;
    return aIsMap - bIsMap || a.localeCompare(b);
  });

  const byId = new Map();
  const byYearNum = new Map();

  console.log(`Ingesting ${orderedFiles.length} answer key JSON file(s):`);
  for (const f of orderedFiles) {
    const n = ingestJsonFile(f, byId, byYearNum);
    console.log(`  - ${path.relative(ROOT, f)} (${n} entries)`);
  }

  // Clean up any temp zip extraction folders
  for (const tmp of tempDirs) {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  console.log(`\nUnified lookup: ${byId.size} unique IDs, ${byYearNum.size} (year, q#) pairs.`);

  // 1. Update all_questions.json
  const allQuestionsPath = path.join(PUBLIC_DATA_DIR, 'all_questions.json');
  const allQuestions = JSON.parse(fs.readFileSync(allQuestionsPath, 'utf8'));
  const allRes = applyKeysToQuestions(allQuestions, byId, byYearNum);
  fs.writeFileSync(allQuestionsPath, JSON.stringify(allRes.updated, null, 2) + '\n', 'utf8');

  // 2. Update full_tests/*.json
  const fullTestFiles = fs
    .readdirSync(FULL_TESTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const keyedByYear = new Map();
  for (const file of fullTestFiles) {
    const fullPath = path.join(FULL_TESTS_DIR, file);
    const arr = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    const res = applyKeysToQuestions(arr, byId, byYearNum);
    res.updated.sort((a, b) => a.question_number - b.question_number);
    fs.writeFileSync(fullPath, JSON.stringify(res.updated, null, 2) + '\n', 'utf8');
    const yr = res.updated[0]?.year;
    if (yr) {
      keyedByYear.set(yr, res.updated.filter((q) => q.correct_option !== null).length);
    }
  }

  // 3. Update topic_wise/*.json
  const topicFiles = fs
    .readdirSync(TOPIC_WISE_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const keyedBySubject = new Map();
  for (const file of topicFiles) {
    const fullPath = path.join(TOPIC_WISE_DIR, file);
    const arr = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    const res = applyKeysToQuestions(arr, byId, byYearNum);
    fs.writeFileSync(fullPath, JSON.stringify(res.updated, null, 2) + '\n', 'utf8');
    const subj = res.updated[0]?.subject;
    if (subj) {
      keyedBySubject.set(subj, res.updated.filter((q) => q.correct_option !== null).length);
    }
  }

  // 4. Update manifest.json with keyed_questions counts
  const manifestPath = path.join(PUBLIC_DATA_DIR, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const totalKeyed = allRes.updated.filter((q) => q.correct_option !== null).length;
  const totalExplained = allRes.updated.filter(
    (q) => typeof q.explanation === 'string' && q.explanation.trim().length > 0
  ).length;

  manifest.keyed_questions = totalKeyed;
  if (Array.isArray(manifest.tests)) {
    manifest.tests = manifest.tests.map((t) => ({
      ...t,
      keyed_questions: keyedByYear.get(t.year) ?? 0,
    }));
  }
  if (manifest.subjects && typeof manifest.subjects === 'object') {
    for (const [subj, meta] of Object.entries(manifest.subjects)) {
      meta.keyed_questions = keyedBySubject.get(subj) ?? 0;
    }
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('\nUpdate complete!');
  console.log(`  all_questions.json : ${allRes.matched}/${allQuestions.length} matched`);
  console.log(`  Keyed (A/B/C/D)    : ${totalKeyed}/${allQuestions.length}`);
  console.log(`  With explanations  : ${totalExplained}/${allQuestions.length}`);
  if (allRes.missing.length > 0) {
    console.log(`  Unmatched IDs (${allRes.missing.length}):`, allRes.missing.slice(0, 15));
  }
}

main();
