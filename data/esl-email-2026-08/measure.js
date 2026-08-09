#!/usr/bin/env node
// Recomputes every table in https://limato.app/blog/esl-email-writing-data/ from raw.jsonl.
// Offline: no network, no API calls.
// Usage:
//   node measure.js              recompute all tables from raw.jsonl
//   node measure.js --selftest   metric-function fixtures

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const DIR = __dirname;
const CORPUS_FILE = path.join(DIR, 'corpus.json');
const RAW_FILE = path.join(DIR, 'raw.jsonl');
// --- construction / AI-tell dictionaries --------------------------------

const ESL_CONSTRUCTIONS = {
  'hope-finds-you-well': /i hope this (email|message) finds you (well|healthy)/i,
  'i-am-writing-to': /i(?:'m| am) writing (?:to|this email|in order)/i,
  kindly: /\bkindly\b/i,
  'as-per': /\bas per\b/i,
  'earliest-convenience': /at your earliest convenience/i,
  'please-be-informed': /please be informed|i would like to inform you/i,
  hereby: /\bhereby\b/i,
  'in-order-to': /\bin order to\b/i,
  'dear-formal': /\bdear (?:mr|mrs|ms|sir|madam)\b/i,
  'find-attached': /please find (?:attached|enclosed)/i,
  'awaiting-reply': /awaiting your (?:kind )?(?:response|reply)/i,
  'thanks-in-advance': /thank(?:s|ing) you in advance|thanks in advance/i,
  'sorry-inconvenience': /sorry for (?:the|any) inconvenience/i,
  'revert-needful': /revert back|do the needful/i,
  'as-discussed': /as (?:previously |per our )?(?:discussed|discussion)|as i have mentioned/i,
  'appreciate-if': /i would (?:really )?appreciate (?:it )?if/i,
  'at-your-disposal': /at your (?:entire )?disposal/i,
  // the tell is the phrase itself, not the verb it governs ("...hesitate to share/invite/use")
  'do-not-hesitate': /do(?: not|n['’]t) hesitate/i,
};

const AI_TELLS = {
  'fast-paced': /in (?:a |today's )?fast-paced/i,
  delve: /\bdelve\b/i,
  'important-to-note': /it is important to note|it's important to note/i,
  moreover: /\bmoreover\b/i,
  furthermore: /\bfurthermore\b/i,
  'in-conclusion': /\bin conclusion\b/i,
  leverage: /\bleverage\b/i,
  robust: /\brobust\b/i,
  seamless: /\bseamless(?:ly)?\b/i,
  comprehensive: /\bcomprehensive\b/i,
  underscore: /\bunderscore[ds]?\b/i,
  pivotal: /\bpivotal\b/i,
  crucial: /\bcrucial\b/i,
  realm: /\brealm\b/i,
  landscape: /\blandscape\b/i,
  elevate: /\belevate[ds]?\b/i,
  unlock: /\bunlock[s]?\b/i,
  harness: /\bharness\b/i,
  foster: /\bfoster[s]?\b/i,
  empower: /\bempower[s]?\b/i,
  transformative: /\btransformative\b/i,
  'cutting-edge': /\bcutting-edge\b/i,
  streamline: /\bstreamline[ds]?\b/i,
  'navigate-complexities': /navigate the complexities/i,
  tapestry: /\btapestry\b/i,
};

// --- metric helpers ------------------------------------------------------

const words = (text) => text.trim().split(/\s+/).length;
const compression = (before, after) => 1 - words(after) / words(before);

function percentile(sorted, p) {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}
const median = (nums) => percentile([...nums].sort((a, b) => a - b), 0.5);
const pct = (n) => (n * 100).toFixed(1) + '%';

function sentences(text) {
  return text.split(/[.!?]+[\s"']|[.!?]+$/).map((s) => s.trim()).filter(Boolean);
}
const avgWordsPerSentence = (text) => {
  const s = sentences(text);
  return s.reduce((sum, x) => sum + words(x), 0) / s.length;
};

// counts both the straight ' and the typographic U+2019 apostrophe (API output uses smart quotes)
const CONTRACTION_RE = /\b\w+['’](?:s|t|re|ve|ll|d|m)\b/gi;
const contractionsPer100Words = (text) => ((text.match(CONTRACTION_RE) || []).length / words(text)) * 100;

// --- metrics phase -----------------------------------------------------

function loadRaw() {
  if (!fs.existsSync(RAW_FILE)) {
    console.error(`No raw.jsonl at ${RAW_FILE} — it ships alongside this script.`);
    process.exit(1);
  }
  return fs.readFileSync(RAW_FILE, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}

function survivalTable(title, dict, kind, raw) {
  console.log(`\n## ${title}\n`);
  console.log('| construction | planted | survived | removal rate |');
  console.log('|---|---|---|---|');
  const rows = raw.filter((r) => r.kind === kind);
  const results = [];
  for (const [key, re] of Object.entries(dict)) {
    const planted = rows.filter((r) => r.plants.includes(key));
    for (const r of planted) {
      if (!re.test(r.before)) console.warn(`WARNING: ${r.id} plants "${key}" but "before" does not match ${re}`);
    }
    if (!planted.length) continue;
    const survived = planted.filter((r) => re.test(r.after)).length;
    results.push({ key, planted: planted.length, survived, removal: 1 - survived / planted.length });
  }
  results.sort((a, b) => b.planted - a.planted);
  for (const r of results) console.log(`| ${r.key} | ${r.planted} | ${r.survived} | ${pct(r.removal)} |`);
}

function printMetrics() {
  const raw = loadRaw();
  for (const r of raw) {
    assert.strictEqual(r.detectedLang, 'en', `${r.key}: detectedLang was "${r.detectedLang}", expected "en"`);
  }

  console.log('## Table 1 — compression by tone\n');
  console.log('| tone | n | median | p25 | p75 | min | max | mean | % under 0.30 | % under 0.15 | words before -> after |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  let nativeMedian = null;
  for (const tone of ['native', 'humanize']) {
    const rows = raw.filter((r) => r.tone === tone);
    if (!rows.length) continue;
    const comps = rows.map((r) => compression(r.before, r.after)).sort((a, b) => a - b);
    const under30 = comps.filter((c) => c < 0.3).length / comps.length;
    const under15 = comps.filter((c) => c < 0.15).length / comps.length;
    const mean = comps.reduce((s, c) => s + c, 0) / comps.length;
    const before = rows.reduce((s, r) => s + words(r.before), 0);
    const after = rows.reduce((s, r) => s + words(r.after), 0);
    console.log(
      `| ${tone} | ${comps.length} | ${median(comps).toFixed(2)} | ${percentile(comps, 0.25).toFixed(2)} | ${percentile(comps, 0.75).toFixed(2)} | ${comps[0].toFixed(2)} | ${comps[comps.length - 1].toFixed(2)} | ${mean.toFixed(2)} | ${pct(under30)} | ${pct(under15)} | ${before} -> ${after} |`
    );
    if (tone === 'native') nativeMedian = median(comps);
  }

  survivalTable('Table 2 — ESL construction survival', ESL_CONSTRUCTIONS, 'esl', raw);
  survivalTable('Table 3 — AI-tell survival', AI_TELLS, 'ai', raw);

  console.log('\n## Table 4 — style shifts\n');
  console.log('| tone | words/sentence before | after | contractions/100w before | after |');
  console.log('|---|---|---|---|---|');
  for (const tone of ['native', 'humanize']) {
    const rows = raw.filter((r) => r.tone === tone);
    if (!rows.length) continue;
    const avg = (fn) => rows.reduce((sum, r) => sum + fn(r), 0) / rows.length;
    console.log(
      `| ${tone} | ${avg((r) => avgWordsPerSentence(r.before)).toFixed(1)} | ${avg((r) => avgWordsPerSentence(r.after)).toFixed(1)} | ${avg((r) => contractionsPer100Words(r.before)).toFixed(1)} | ${avg((r) => contractionsPer100Words(r.after)).toFixed(1)} |`
    );
  }

  console.log('\n## Table 5 — example pairs (native)\n');
  const nativeRows = raw.filter((r) => r.tone === 'native').map((r) => ({ ...r, comp: compression(r.before, r.after) }));
  if (nativeRows.length) {
    const byComp = [...nativeRows].sort((a, b) => a.comp - b.comp);
    const worst = byComp[0], best = byComp[byComp.length - 1];
    const closest = [...nativeRows].sort((a, b) => Math.abs(a.comp - nativeMedian) - Math.abs(b.comp - nativeMedian))[0];
    for (const [label, r] of [['closest to median', closest], ['best', best], ['worst', worst]]) {
      console.log(`\n### ${label}: ${r.id} (${pct(r.comp)})\n\nbefore:\n${r.before}\n\nafter:\n${r.after}\n`);
    }
  }

  if (nativeMedian !== null) {
    assert.ok(
      nativeMedian >= 0.25,
      `median native compression ${nativeMedian.toFixed(2)} is below 0.25 — raw.jsonl does not look like a native-tone run`
    );
  }
}

// --- selftest ------------------------------------------------------------

function selftest() {
  assert.strictEqual(median([1, 2, 3, 4]), 2.5, 'median even-length');
  assert.strictEqual(median([1, 2, 3, 4, 5]), 3, 'median odd-length');
  assert.strictEqual(percentile([1, 2, 3, 4], 0.25), 1.75);
  assert.strictEqual(percentile([1, 2, 3, 4], 0.75), 3.25);

  assert.strictEqual(compression('one two three four', 'one two'), 0.5);
  assert.ok(Math.abs(compression('a b c d e f g h i j', 'a b c d') - 0.6) < 1e-9);

  // every ESL construction regex matches a representative positive example
  const POS = {
    'hope-finds-you-well': 'I hope this email finds you well.',
    'i-am-writing-to': "I'm writing to ask about the invoice.",
    kindly: 'Kindly send the report.',
    'as-per': 'As per your request, attached is the file.',
    'earliest-convenience': 'Please reply at your earliest convenience.',
    'please-be-informed': 'Please be informed that the office is closed.',
    hereby: 'We hereby confirm receipt.',
    'in-order-to': 'We wrote in order to clarify the terms.',
    'dear-formal': 'Dear Mr. Peterson,',
    'find-attached': 'Please find attached the signed contract.',
    'awaiting-reply': 'Awaiting your kind response.',
    'thanks-in-advance': 'Thanks in advance for your help.',
    'sorry-inconvenience': 'Sorry for the inconvenience this may cause.',
    'revert-needful': 'Please revert back with the numbers.',
    'as-discussed': 'As previously discussed, we agreed on Friday.',
    'appreciate-if': 'I would appreciate it if you could confirm.',
    'at-your-disposal': 'I remain at your entire disposal.',
    'do-not-hesitate': 'Please do not hesitate to share your preferred dates.',
  };
  for (const [key, sample] of Object.entries(POS)) {
    assert.ok(ESL_CONSTRUCTIONS[key].test(sample), `${key} should match "${sample}"`);
  }
  assert.strictEqual(Object.keys(POS).length, Object.keys(ESL_CONSTRUCTIONS).length, 'every construction has a fixture');

  // near-misses that must NOT match
  assert.ok(!ESL_CONSTRUCTIONS['as-discussed'].test('we discussed it yesterday'), 'as-discussed near-miss');
  assert.ok(ESL_CONSTRUCTIONS['as-discussed'].test('as per our discussion last week'), 'as-discussed variant');
  assert.ok(ESL_CONSTRUCTIONS['dear-formal'].test('Dear Mr. Peterson,'), 'dear-formal tolerates trailing period');
  assert.ok(!ESL_CONSTRUCTIONS['kindly'].test('the kind woman smiled'), 'kindly near-miss');
  assert.ok(!ESL_CONSTRUCTIONS['hope-finds-you-well'].test('I hope you are doing well.'), 'hope-finds near-miss');

  // contraction counter: straight ' and typographic U+2019
  assert.strictEqual((`It's fine, it’s fine.`.match(CONTRACTION_RE) || []).length, 2);

  // sentence splitter, including a trailing sentence with no closing punctuation
  assert.deepStrictEqual(sentences('Hello there. How are you'), ['Hello there', 'How are you']);

  console.log('selftest ok');
  process.exit(0);
}

// --- entry -----------------------------------------------------------------

if (process.argv.includes("--selftest")) {
  selftest();
} else {
  printMetrics();
}
