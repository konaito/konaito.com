#!/usr/bin/env node
// Compare Search Console exports (TSV/CSV) against the 2026-12-06 baseline for https://konaito.com/.
// Usage:
//   node scripts/evaluate-seo.mjs \
//     --pages path/to/pages.tsv \
//     --queries path/to/queries.tsv \
//     --indexed 8 \
//     --not-indexed 29 \
//     --reasons path/to/reasons.tsv \
//     --checkpoint day28
//
// Supported checkpoints: day28 (default), day56
import fs from 'node:fs';

const ORIGIN = 'https://konaito.com/';

const BASELINE = {
  exportedAt: '2026-12-06',
  period28d: { from: '2026-11-07', to: '2026-12-04', clicks: 0, impressions: 3, ctr: 0, position: 1.0, pagesWithImpressions: 1, articleOrThemePagesWithImpressions: 0, queriesCount: 0 },
  indexing: { updatedAt: '2026-11-30', indexed: 1, notIndexed: 32, discoveredNotIndexed: 31, redirect: 1, notFound404: 0 }
};

const THRESHOLDS = {
  day28: {
    label: '28日後チェック（2027-01-03目安）',
    indexedMin: 5,
    discoveredMax: 27,
    impressions28dMin: 10,
    pagesWithImpressionsMin: 3,
    articleOrThemePagesMin: 2,
    clicks28dMin: 1
  },
  day56: {
    label: '56日後チェック（2027-01-31目安）',
    indexedMin: 12,
    discoveredMax: 20,
    impressions28dMin: 30,
    pagesWithImpressionsMin: 6,
    articleOrThemePagesMin: 5,
    clicks28dMin: 3
  }
};

function parseArgs(argv) {
  const args = { checkpoint: 'day28' };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith('--')) continue;
    const name = key.slice(2);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) args[name] = true;
    else { args[name] = value; i++; }
  }
  return args;
}

function parseDelimited(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0 || (lines.length === 1 && lines[0].includes('行なし'))) return [];
  const sep = lines[0].includes('\t') ? '\t' : ',';
  const splitLine = line => {
    if (sep === '\t') return line.split('\t').map(s => s.trim());
    const out = []; let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (inQ && line[i + 1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
      else if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitLine(lines[0]);
  return lines.slice(1).map(line => {
    const cols = splitLine(line);
    const row = {};
    headers.forEach((h, i) => { row[h] = cols[i] ?? ''; });
    return row;
  });
}

function toNumber(value) {
  if (typeof value === 'number') return value;
  const cleaned = String(value ?? '').replace(/[,%\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function firstField(row, candidates) {
  for (const key of candidates) {
    if (key in row) return row[key];
  }
  return undefined;
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log('Usage: node scripts/evaluate-seo.mjs --pages <file> [--queries <file>] --indexed <n> --not-indexed <n> [--reasons <file>] [--checkpoint day28|day56]');
  process.exit(0);
}

const checkpoint = THRESHOLDS[args.checkpoint];
if (!checkpoint) {
  console.error(`Unknown checkpoint: ${args.checkpoint}. Use day28 or day56.`);
  process.exit(1);
}

const pageRows = args.pages ? parseDelimited(fs.readFileSync(args.pages, 'utf8')) : [];
const queryRows = args.queries ? parseDelimited(fs.readFileSync(args.queries, 'utf8')) : [];
const reasonRows = args.reasons ? parseDelimited(fs.readFileSync(args.reasons, 'utf8')) : [];

// Filter page rows strictly to https://konaito.com/ (excluding subdomains in sc-domain:konaito.com).
const konaitoPages = pageRows
  .map(row => ({
    url: firstField(row, ['上位のページ', 'Top pages', 'ページ', 'Page']) || '',
    clicks: toNumber(firstField(row, ['クリック数', 'Clicks'])),
    impressions: toNumber(firstField(row, ['表示回数', 'Impressions'])),
    ctr: toNumber(firstField(row, ['CTR'])),
    position: toNumber(firstField(row, ['掲載順位', 'Position']))
  }))
  .filter(p => p.url.startsWith(ORIGIN));

const totalClicks = konaitoPages.reduce((s, p) => s + p.clicks, 0);
const totalImpressions = konaitoPages.reduce((s, p) => s + p.impressions, 0);
const pagesWithImpressions = konaitoPages.filter(p => p.impressions > 0).length;
const articleOrThemePages = konaitoPages.filter(p => p.impressions > 0 && (p.url.startsWith(`${ORIGIN}articles/`) || p.url.startsWith(`${ORIGIN}themes/`))).length;
const queriesCount = queryRows.filter(r => toNumber(firstField(r, ['表示回数', 'Impressions'])) > 0).length;

const indexed = args.indexed !== undefined ? toNumber(args.indexed) : null;
const notIndexed = args['not-indexed'] !== undefined ? toNumber(args['not-indexed']) : null;
const reasonMap = Object.fromEntries(reasonRows.map(r => [
  firstField(r, ['理由', 'Reason']) || '',
  toNumber(firstField(r, ['件数', 'Pages', 'Count']))
]));
const discoveredNotIndexed = reasonMap['検出 - インデックス未登録'] ?? reasonMap['Discovered - currently not indexed'] ?? null;
const crawledNotIndexed = reasonMap['クロール済み - インデックス未登録'] ?? reasonMap['Crawled - currently not indexed'] ?? null;
const duplicateCanonical = reasonMap['重複しています。Google により、ユーザーがマークしたページとは異なるページが正規ページとして選択されました'] ?? reasonMap['Duplicate, Google chose different canonical than user'] ?? null;

const checks = [
  { metric: '登録済みページ数', baseline: BASELINE.indexing.indexed, current: indexed, target: `>= ${checkpoint.indexedMin}`, pass: indexed !== null ? indexed >= checkpoint.indexedMin : null },
  { metric: '検出 - インデックス未登録', baseline: BASELINE.indexing.discoveredNotIndexed, current: discoveredNotIndexed, target: `<= ${checkpoint.discoveredMax}`, pass: discoveredNotIndexed !== null ? discoveredNotIndexed <= checkpoint.discoveredMax : null },
  { metric: '28日間合計表示回数（konaito.com）', baseline: BASELINE.period28d.impressions, current: totalImpressions, target: `>= ${checkpoint.impressions28dMin}`, pass: totalImpressions >= checkpoint.impressions28dMin },
  { metric: '表示回数>=1のページ数', baseline: BASELINE.period28d.pagesWithImpressions, current: pagesWithImpressions, target: `>= ${checkpoint.pagesWithImpressionsMin}`, pass: pagesWithImpressions >= checkpoint.pagesWithImpressionsMin },
  { metric: '記事/テーマページの表示あり件数', baseline: BASELINE.period28d.articleOrThemePagesWithImpressions, current: articleOrThemePages, target: `>= ${checkpoint.articleOrThemePagesMin}`, pass: articleOrThemePages >= checkpoint.articleOrThemePagesMin },
  { metric: '28日間合計クリック数（konaito.com）', baseline: BASELINE.period28d.clicks, current: totalClicks, target: `>= ${checkpoint.clicks28dMin}`, pass: totalClicks >= checkpoint.clicks28dMin }
];

const evaluated = checks.filter(c => c.pass !== null);
const passed = evaluated.filter(c => c.pass).length;
const status = evaluated.length === 0 ? 'NO_DATA' : passed === evaluated.length ? 'PASS' : passed >= Math.ceil(evaluated.length / 2) ? 'PARTIAL' : 'FAIL';

console.log(JSON.stringify({
  checkpoint: args.checkpoint,
  label: checkpoint.label,
  originFilter: ORIGIN,
  status,
  passedChecks: `${passed}/${evaluated.length}`,
  summary: {
    indexed,
    notIndexed,
    discoveredNotIndexed,
    crawledNotIndexed,
    duplicateCanonical,
    totalImpressions,
    totalClicks,
    ctrPercent: totalImpressions ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0,
    pagesWithImpressions,
    articleOrThemePages,
    queriesCount
  },
  checks
}, null, 2));
