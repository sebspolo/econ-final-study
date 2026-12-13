'use strict';
/* Micro Final Study: plain JS, no dependencies. Data lives in data/*.json, images in images/. */

const FILES = ['Test1', 'Test2', 'Test3', 'Exam_C12-C13-C20',
  'C1_quiz', 'C2_quiz', 'C3_quiz', 'C4_quiz', 'C5_quiz', 'C6_quiz', 'C9_quiz', 'C10_quiz', 'C11_quiz', 'C12_quiz', 'C13_quiz'];
const SOURCES = ['Test 1', 'Test 2', 'Test 3', 'Exam C12-C13-C20',
  'C1 quiz', 'C2 quiz', 'C3 quiz', 'C4 quiz', 'C5 quiz', 'C6 quiz', 'C9 quiz', 'C10 quiz', 'C11 quiz', 'C12 quiz', 'C13 quiz'];
const CH_NAMES = {
  C1: 'Economic Perspective & Economizing Problem', C2: 'Economic Systems & Market Systems',
  C3: 'Demand, Supply & Equilibrium', C4: 'Efficiency, Surplus & Externalities', C5: 'Public & Private Goods',
  C6: 'Elasticity', C9: 'Costs & Short-Run Production', C10: 'Perfect Competition', C11: 'Monopoly',
  C12: 'Monopolistic Competition', C13: 'Oligopoly & Game Theory', C20: 'Public Finance & Tax Incidence'
};
const EXAMS = [
  { n: 1, chs: ['C1', 'C2', 'C3'], test: 'Test 1' },
  { n: 2, chs: ['C4', 'C5', 'C6'], test: 'Test 2' },
  { n: 3, chs: ['C9', 'C10', 'C11'], test: 'Test 3' },
  { n: 4, chs: ['C12', 'C13', 'C20'], test: 'Exam C12-C13-C20' }
];
const LEVELS = [{ k: 'N', label: 'Nothing' }, { k: 'S', label: 'Some' }, { k: 'H', label: 'Heavy' }, { k: 'M', label: 'Max' }];
const lvName = (k) => LEVELS.find((l) => l.k === k).label;
const LEVEL_N = { N: 0, S: 5, H: 15 };
const PRESET_SPLIT = { 1: 13, 2: 13, 3: 14, 4: 20 };
const KEY_CUR = 'mfs_current', KEY_HIST = 'mfs_history';

const S = {
  qs: [], byId: {}, byCh: {}, levels: {}, open: {}, shuffleQ: false, draft: [],
  view: 'home', tab: 'home', pending: null, attempt: null, status: 'all', rv: 0, lastKey: '', mode: 'end', lastTab: null, shuffleX: false, preset: false, examOpen: null, finishTimer: null,
  filter: new Set(), modal: null, histOpen: null
};

/* ---------- anonymous analytics (GoatCounter) ----------
   Never throws and never blocks: if count.js is blocked or missing, nothing happens.
   Only fixed labels are sent (page names, levels, question ids). No answers, text or ids stored for tracking. */
function track(path, isEvent) {
  try {
    let tries = 0;
    const go = () => {
      try {
        const gc = window.goatcounter;
        if (gc && typeof gc.count === 'function') gc.count(isEvent ? { path: path, event: true } : { path: path });
        else if (tries++ < 20) setTimeout(go, 500); // script still loading
      } catch (e) { /* ignore */ }
    };
    go();
  } catch (e) { /* ignore */ }
}
const TAB_PATH = { home: '/home', exams: '/exams-quizzes', history: '/history' };
const MISSED_CAP = 40, MISSED_GAP_MS = 500; // stagger missed-question events so they stay under rate limits
function trackSubmit(a) {
  const s = attemptScore(a), p = pctOf(s.c, s.t);
  track('complete', true);
  track(p >= 80 ? 'score/80-100' : p >= 60 ? 'score/60-79' : 'score/0-59', true);
  a.qids.filter((id) => a.answers[id] !== S.byId[id].correct_letter).slice(0, MISSED_CAP)
    .forEach((id, i) => setTimeout(() => track('missed/' + id, true), (i + 1) * MISSED_GAP_MS));
}

/* ---------- helpers ---------- */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chNum = (ch) => parseInt(ch.slice(1), 10);
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function load(key, dflt) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }
function levelsFor(ch) { return ch === 'C20' ? LEVELS.filter((l) => l.k !== 'H') : LEVELS; }
function chCount(ch, k) { const n = S.byCh[ch].length; return k === 'M' ? n : Math.min(LEVEL_N[k], n); }
function srcLabel(src) { return src.replace(/ quiz$/, ' Quiz'); }
function examOf(ch) { return EXAMS.find((e) => e.chs.includes(ch)); }
function flagSvg() { return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 1.5v13M3.5 2.5h9l-2 3 2 3h-9"/></svg>'; }

/* question text: paragraphs plus markdown tables */
function fmt(text) {
  let out = '', para = [], tbl = [];
  const sep = /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/;
  const flushP = () => { if (para.length) { out += '<p>' + para.map(esc).join('<br>') + '</p>'; para = []; } };
  const flushT = () => {
    if (!tbl.length) return;
    const rows = tbl.filter((r) => !sep.test(r.trim())).map((r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()));
    out += '<div class="tw"><table>' + rows.map((r, i) => '<tr>' + r.map((c) => (i === 0 ? '<th>' : '<td>') + esc(c) + (i === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') + '</table></div>';
    tbl = [];
  };
  for (const line of text.split('\n')) {
    if (line.trim().startsWith('|')) { flushP(); tbl.push(line); }
    else if (!line.trim()) { flushP(); flushT(); }
    else { flushT(); para.push(line); }
  }
  flushP(); flushT();
  return out;
}
function snippet(q) {
  const line = q.question.split('\n').find((l) => l.trim() && !l.trim().startsWith('|')) || q.question;
  return line.length > 110 ? line.slice(0, 107) + '…' : line;
}

/* ---------- test generation ---------- */
function pickQuestions(counts) {
  const sel = [], rest = {};
  for (const ch of Object.keys(counts)) {
    const pool = shuffle(S.byCh[ch] || []);
    sel.push(...pool.slice(0, counts[ch]));
    rest[ch] = pool.slice(counts[ch]);
  }
  // at most one question per dup_group; keep the exam copy, replace the other from its own chapter if possible
  const groups = {};
  sel.forEach((q) => { if (q.dup_group) (groups[q.dup_group] = groups[q.dup_group] || []).push(q); });
  const drop = [];
  Object.values(groups).forEach((g) => {
    if (g.length < 2) return;
    const keep = g.find((q) => q.source_type === 'exam') || g[0];
    g.forEach((q) => { if (q !== keep) drop.push(q); });
  });
  const result = sel.filter((q) => !drop.includes(q));
  const present = new Set(result.map((q) => q.dup_group).filter(Boolean));
  drop.forEach((q) => {
    const pool = rest[q.chapter];
    const i = pool.findIndex((c) => !c.dup_group || !present.has(c.dup_group));
    if (i >= 0) { const c = pool.splice(i, 1)[0]; result.push(c); if (c.dup_group) present.add(c.dup_group); }
  });
  return result;
}
function sourceSort(a, b) {
  return chNum(a.chapter) - chNum(b.chapter) || SOURCES.indexOf(a.source) - SOURCES.indexOf(b.source) || a.source_number - b.source_number;
}
function orderQuestions(list, doShuffle) { return doShuffle ? shuffle(list) : list.slice().sort(sourceSort); }

function currentCounts() {
  const c = {};
  Object.keys(S.byCh).forEach((ch) => { c[ch] = chCount(ch, S.levels[ch]); });
  return c;
}
function regenDraft() { S.draft = pickQuestions(currentCounts()); }

function largestRemainder(total, sizes) { // sizes: {ch: n}
  const keys = Object.keys(sizes), sum = keys.reduce((s, k) => s + sizes[k], 0);
  const out = {}, rem = [];
  let used = 0;
  keys.forEach((k) => { const q = total * sizes[k] / sum; out[k] = Math.floor(q); used += out[k]; rem.push([q - out[k], k]); });
  rem.sort((a, b) => b[0] - a[0]);
  for (let i = 0; used < total; i++, used++) out[rem[i % rem.length][1]]++;
  return out;
}
function presetCounts() {
  const counts = {};
  EXAMS.forEach((e) => {
    const sizes = {};
    e.chs.forEach((ch) => { sizes[ch] = S.byCh[ch].length; });
    Object.assign(counts, largestRemainder(PRESET_SPLIT[e.n], sizes));
  });
  return counts;
}

function newAttempt(qs, label, fixed, mode) {
  const order = {};
  qs.forEach((q) => {
    const letters = q.choices.map((c) => c.letter);
    order[q.id] = (fixed || q.lock_choices) ? letters : shuffle(letters);
  });
  return { label, fixed: !!fixed, mode: mode || 'end', qids: qs.map((q) => q.id), order, answers: {}, flags: {}, struck: {}, cur: 0, done: false };
}
function persist() { if (S.attempt && !S.attempt.done) save(KEY_CUR, S.attempt); }

/* ---------- labels ---------- */
function examLevel(e) {
  for (const L of ['N', 'S', 'H', 'M']) {
    if (e.chs.every((ch) => S.levels[ch] === L || (L === 'H' && ch === 'C20' && S.levels[ch] === 'M'))) return L;
  }
  return null;
}
function chapterList(qs) {
  return [...new Set(qs.map((q) => q.chapter))].sort((a, b) => chNum(a) - chNum(b)).join(' · ');
}
function attemptLabel(a) { // history subtitle: only the chapters (or the preset / exam / quiz name)
  return (a.label === 'Mirror the final' || SOURCES.some((x) => srcLabel(x) === a.label)) ? a.label : chapterList(a.qids.map((id) => S.byId[id]));
}

/* ---------- rendering ---------- */
const pad2 = (n) => String(n).padStart(2, '0');
function chrome(body, o) {
  o = o || {};
  let mid = '', right = '', tabs = '';
  if (o.test) {
    const a = S.attempt, n = a.qids.length, ans = a.qids.filter((id) => a.answers[id]).length;
    mid = `<div class="prog"><div class="meter"><i style="width:${ans * 100 / n}%"></i></div><span>${ans} of ${n} answered</span></div>`;
    right = '<div class="barr"><button class="btn" data-act="saveExit">Save &amp; exit</button><button class="btn primary" data-act="submit">Submit</button></div>';
  } else {
    tabs = '<nav class="tabs">' + [['home', 'Home'], ['exams', 'Exams &amp; Quizzes'], ['history', 'History']].map((t) => `<button class="tab${S.tab === t[0] ? ' on' : ''}" data-act="tab" data-v="${t[0]}">${t[1]}</button>`).join('') + '</nav>';
    if (o.review) {
      const s = attemptScore(S.attempt);
      mid = `<div class="prog"><span>Reviewing · ${s.c} of ${s.t} correct</span></div>`;
      right = '<button class="btn primary" data-act="retake">Retake test</button>';
    }
  }
  return `<header class="bar"><div class="ttl"><b>Micro Final Study</b>${o.test ? '<small>Practice test</small>' : ''}</div>${tabs}<div class="grow"></div>${mid}${right}</header>${body}`;
}

function pickerHtml(levels, cur, attrs) {
  const idx = levels.findIndex((l) => l.k === cur);
  return '<div class="pick">' + levels.map((l, i) =>
    `<button class="stop${l.k === cur ? ' on' : (idx >= 0 && i < idx ? ' fill' : '')}" ${attrs} data-k="${l.k}"><i></i>${l.label}</button>`).join('') + '</div>';
}

function countsByExam(qs) {
  const by = {}; qs.forEach((q) => { by[q.chapter] = (by[q.chapter] || 0) + 1; });
  return EXAMS.map((e) => {
    const rows = e.chs.filter((ch) => by[ch]);
    if (!rows.length) return '';
    return `<div class="cx"><div class="cxh"><span>Exam ${e.n}</span><span>${rows.reduce((t, ch) => t + by[ch], 0)}</span></div>` + rows.map((ch) => `<div class="cxr"><span>${ch} ${esc(CH_NAMES[ch])}</span><span>${by[ch]}</span></div>`).join('') + '</div>';
  }).join('');
}
function modeToggle() {
  return `<div class="modes">
    <label><input type="radio" name="mode" data-act="setMode" data-v="end" ${S.mode === 'end' ? 'checked' : ''}> Show answers at the end</label>
    <label><input type="radio" name="mode" data-act="setMode" data-v="now" ${S.mode === 'now' ? 'checked' : ''}> Show answers immediately</label></div>`;
}
function renderHome() {
  const total = S.draft.length;
  const examsHtml = EXAMS.map((e) => {
    const L = examLevel(e), n = e.chs.reduce((s, ch) => s + chCount(ch, S.levels[ch]), 0);
    const open = S.open[e.n];
    const chRows = open ? '<div class="chapters">' + e.chs.map((ch) =>
      `<div class="row3"><span></span><div class="ch-name"><b>${ch}</b> ${esc(CH_NAMES[ch])}</div>${pickerHtml(levelsFor(ch), S.levels[ch], `data-act="setCh" data-ch="${ch}"`)}<div class="ex-count">${chCount(ch, S.levels[ch])} of ${S.byCh[ch].length}</div></div>`).join('') + '</div>' : '';
    return `<div class="card exam"><div class="row3">
      <button class="arrow${open ? ' open' : ''}" data-act="toggleOpen" data-ex="${e.n}" title="Show chapters">▶</button>
      <div class="ex-title">Exam ${e.n}<small>${e.chs.join(', ')}${L ? '' : ' · Mixed'}</small></div>
      ${pickerHtml(LEVELS, L, `data-act="setExam" data-ex="${e.n}"`)}
      <div class="ex-count">${n} question${n === 1 ? '' : 's'}</div></div>${chRows}</div>`;
  }).join('');
  const saved = load(KEY_CUR, null);
  const resume = saved && !saved.done ? `<button class="btn full" data-act="resume" style="margin-top:0">Resume test</button><div class="note" style="margin-top:6px">Unfinished test: ${Object.keys(saved.answers).length} of ${saved.qids.length} answered.</div><div class="hr"></div>` : '';
  return chrome(`<main class="grid"><div><h1>Build a practice test</h1><p class="sub">Choose how much of each exam or chapter to include.</p>${examsHtml}</div>
    <aside class="card side">${resume}<div class="label">${S.preset ? 'Mirror the final' : 'Selected'}</div><div class="big">${total}</div><div class="note">question${total === 1 ? '' : 's'}</div>
      <div class="counts">${countsByExam(S.draft)}</div>
      <label class="toggle"><input type="checkbox" data-act="shuffle" ${S.shuffleQ ? 'checked' : ''}> Shuffle question order</label>
      ${modeToggle()}
      <button class="btn primary full" data-act="start" ${total ? '' : 'disabled'}>Start</button>
      <div class="hr"></div>
      <button class="btn full${S.preset ? ' on' : ''}" data-act="preset" style="margin-top:0">Mirror the final</button>
</aside></main>`);
}

function renderExams() {
  const cnt = (src) => S.qs.filter((q) => q.source === src).length;
  const item = (src, title, desc, isExam) => {
    const open = S.examOpen === src;
    let more = '';
    if (open) {
      const chs = [...new Set(S.qs.filter((q) => q.source === src).map((q) => q.chapter))].sort((a, b) => chNum(a) - chNum(b));
      more = `<div class="xhint">${isExam ? 'Click again to begin' : 'Click again to start'}</div>` + (isExam ? '<ul class="xch">' + chs.map((ch) => `<li><b>${ch}</b> ${esc(CH_NAMES[ch])}</li>`).join('') + '</ul>' : '');
    }
    return `<button class="item xitem${open ? ' open' : ''}" data-act="examClick" data-src="${esc(src)}"><div><div class="t">${esc(title)}</div><div class="d">${esc(desc)}</div>${more}</div></button>`;
  };
  const exams = EXAMS.map((e) => item(e.test, e.test, `Exam ${e.n} · ${e.chs.join(', ')} · ${cnt(e.test)} questions`, true)).join('');
  const quizzes = SOURCES.filter((s) => / quiz$/.test(s)).map((s) => { const ch = s.split(' ')[0]; return item(s, srcLabel(s), `${CH_NAMES[ch]} · ${cnt(s)} questions`, false); }).join('');
  return chrome(`<main class="grid"><div><h1>Exams &amp; Quizzes</h1>
    <h2>Exams</h2>${exams}<h2>Chapter quizzes</h2>${quizzes}</div>
    <aside class="card side"><div class="label">Settings</div>
      <label class="toggle"><input type="checkbox" data-act="shuffleX" ${S.shuffleX ? 'checked' : ''}> Shuffle question order</label>
      ${modeToggle()}</aside></main>`);
}

function attemptScore(a) {
  let c = 0; const by = {};
  a.qids.forEach((id) => {
    const q = S.byId[id]; const ok = a.answers[id] === q.correct_letter;
    const b = by[q.chapter] = by[q.chapter] || { c: 0, t: 0 };
    b.t++; if (ok) { b.c++; c++; }
  });
  return { c, t: a.qids.length, by };
}
const pctOf = (c, t) => (t ? Math.round(c * 100 / t) : 0);

function renderHistory() {
  const hist = load(KEY_HIST, []);
  const items = hist.map((a, i) => {
    const s = attemptScore(a), open = S.histOpen === i;
    let panel = '';
    if (open) {
      const boxes = a.qids.map((id, k) => `<span class="hb ${a.answers[id] === S.byId[id].correct_letter ? 'g' : 'r'}">${k + 1}</span>`).join('');
      const nf = a.qids.filter((id) => a.flags[id]).length;
      panel = `<div class="hpanel"><div class="hboxes">${boxes}</div><div class="hsum">${s.c} / ${s.t} correct · ${pctOf(s.c, s.t)}% · ${s.t} questions · ${esc(attemptLabel(a))} · ${nf} marked for review</div><button class="btn primary small" data-act="seeDetails" data-i="${i}">See details</button></div>`;
    }
    return `<div class="hentry"><button class="item${open ? ' open' : ''}" data-act="openAttempt" data-i="${i}"><div><div class="t">Attempt ${i + 1}</div><div class="d">${esc(attemptLabel(a))}</div></div><div class="score">${s.c} / ${s.t} · ${pctOf(s.c, s.t)}% <span class="chev">${open ? '▴' : '▾'}</span></div></button>${panel}</div>`;
  }).reverse().join('');
  return chrome(`<main class="narrow"><h1>History</h1>
    ${hist.length ? `${items}<button class="btn small" data-act="clearHist" style="margin-top:10px">Clear history</button>` : '<div class="card">No attempts yet. Finish a test and it shows up here.</div>'}</main>`);
}

/* shared question card pieces */
function choicesInOrder(a, q) {
  const map = {}; q.choices.forEach((c) => { map[c.letter] = c; });
  return a.order[q.id].map((l) => map[l]);
}
function qBody(q, num) {
  return `<div class="qtext">${fmt(q.question)}</div>${q.image ? `<div class="plate"><img src="${esc(q.image)}" alt="Diagram for question ${num}"></div>` : ''}`;
}
function feedbackChoice(c, q, pos, mine) {
  const isC = c.letter === q.correct_letter, isM = c.letter === mine;
  const tag = isC ? `<span class="tag g">${isM ? 'Your answer · Correct answer' : 'Correct answer'}</span>` : (isM ? '<span class="tag r">Your answer</span>' : '');
  return `<div class="choice locked${isC ? ' right' : (isM ? ' wrong' : '')}"><span class="letter">${pos}</span><span class="ctext">${esc(c.text)}</span>${tag}</div>`;
}

function renderTest() {
  const a = S.attempt, i = a.cur, q = S.byId[a.qids[i]], n = a.qids.length;
  const flagged = !!a.flags[q.id], st = a.struck[q.id] || {}, mine = a.answers[q.id];
  const opts = choicesInOrder(a, q).map((c, k) => {
    const pos = String.fromCharCode(65 + k);
    if (a.mode === 'now' && mine) return feedbackChoice(c, q, pos, mine);
    return `<div class="choice${mine === c.letter ? ' sel' : ''}${st[c.letter] ? ' struck' : ''}" data-act="select" data-l="${c.letter}"><span class="letter">${pos}</span><span class="ctext">${esc(c.text)}</span><button class="xbtn${st[c.letter] ? ' on' : ''}" data-act="strike" data-l="${c.letter}" title="Cross out this choice" aria-label="Cross out choice ${pos}"><span>${pos}</span></button></div>`;
  }).join('');
  const last = i === n - 1;
  const chips = a.qids.map((id, k) => `<button class="chip${a.answers[id] ? ' ans' : ''}${k === i ? ' cur' : ''}${a.flags[id] ? ' mark' : ''}" data-act="goto" data-i="${k}" aria-label="Question ${k + 1}">${k + 1}</button>`).join('');
  return chrome(`<main class="grid wide"><section class="card">
      <div class="qhead"><span class="badge">${pad2(i + 1)}</span><span class="qof">Question ${i + 1} of ${n}</span><span class="grow"></span>
        <button class="btn small flagbtn${flagged ? ' on' : ''}" data-act="flag">${flagSvg()}Mark for review</button></div>
      ${qBody(q, i + 1)}<div class="opts">${opts}</div>
      <div class="qnav"><button class="btn" data-act="prev" ${i === 0 ? 'disabled' : ''}>← Back</button><span class="hint">← → move · A–D answer · Enter next</span>
        ${last ? '<button class="btn primary" data-act="submit">Review &amp; submit</button>' : '<button class="btn" data-act="next">Next →</button>'}</div></section>
    <aside class="card side"><div class="label">Questions</div><div class="chips">${chips}</div>
      <div class="legend"><span><i class="sw"></i>Unanswered</span><span><i class="sw a"></i>Answered</span><span><i class="sw m"></i>Marked</span><span><i class="sw c"></i>Current</span></div>
      <button class="btn primary full" data-act="submit">Submit</button></aside></main>`, { test: true });
}

/* results / review (one screen) */
function rvList() {
  const a = S.attempt;
  return a.qids.map((id, k) => k).filter((k) => {
    const q = S.byId[a.qids[k]], ok = a.answers[q.id] === q.correct_letter;
    if (S.filter.size && !S.filter.has(q.chapter)) return false;
    return S.status === 'all' || (S.status === 'missed' ? !ok : ok);
  });
}
function renderReview() {
  const a = S.attempt, s = attemptScore(a), list = rvList(), k = S.rv, q = S.byId[a.qids[k]];
  const mine = a.answers[q.id], ok = mine === q.correct_letter;
  const pill = ok ? '<span class="pill g">Correct</span>' : `<span class="pill r">${mine ? 'Incorrect' : 'Not answered'}</span>`;
  const opts = choicesInOrder(a, q).map((c, j) => feedbackChoice(c, q, String.fromCharCode(65 + j), mine)).join('');
  const blank = a.qids.filter((id) => !a.answers[id]).length;
  const chs = Object.keys(s.by).sort((x, y) => chNum(x) - chNum(y));
  const bars = chs.map((ch) => {
    const b = s.by[ch], p = pctOf(b.c, b.t), cls = p >= 80 ? 'g' : p >= 60 ? 'y' : 'r';
    return `<button class="cbar${S.filter.has(ch) ? ' sel' : ''}" data-act="barFilter" data-ch="${ch}" title="${esc(CH_NAMES[ch])}"><div class="bt"><span><b>${ch}</b> ${esc(CH_NAMES[ch].length > 24 ? CH_NAMES[ch].slice(0, 22) + '…' : CH_NAMES[ch])}</span><span>${b.c}/${b.t}</span></div><div class="track"><div class="fill ${cls}" style="width:${p}%"></div></div></button>`;
  }).join('');
  const chips = list.map((j) => { const id = a.qids[j], good = a.answers[id] === S.byId[id].correct_letter; return `<button class="chip ${good ? 'g' : 'r'}${j === k ? ' cur' : ''}${a.flags[id] ? ' mark' : ''}" data-act="rvGoto" data-i="${j}" aria-label="Question ${j + 1}">${j + 1}</button>`; }).join('');
  const hasPrev = list.some((j) => j < k), hasNext = list.some((j) => j > k);
  const filt = ['all', 'missed', 'correct'].map((v) => `<button class="${S.status === v ? 'on' : ''}" data-act="status" data-v="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('');
  return chrome(`<main class="grid wide"><section class="card">
      <div class="qhead"><span class="badge">${pad2(k + 1)}</span><span class="qof">Question ${k + 1} of ${a.qids.length}</span><span class="grow"></span>${pill}${a.flags[q.id] ? `<span class="btn small flagbtn on" style="cursor:default">${flagSvg()}Marked</span>` : ''}</div>
      ${qBody(q, k + 1)}<div class="opts">${opts}</div>
      <div class="srcline">Question Source: ${esc(srcLabel(q.source))}, Q${q.source_number}</div>
      <div class="qnav"><button class="btn" data-act="rvPrev" ${hasPrev ? '' : 'disabled'}>← Back</button><span class="hint">← → move between questions</span><button class="btn" data-act="rvNext" ${hasNext ? '' : 'disabled'}>Next →</button></div></section>
    <aside class="card side"><div class="label">${esc(attemptLabel(a))}</div><div class="score"><div class="big">${pctOf(s.c, s.t)}%</div><span>${s.c} / ${s.t}</span></div>
      <div class="note">${s.t - s.c} missed (${blank} left blank)</div>
      <div class="filters">${filt}</div>
      <div class="label" style="margin:14px 0 8px">By chapter</div>${bars}
      ${(S.filter.size || S.status !== 'all') ? '<button class="btn small full" data-act="showAll">Show all</button>' : ''}
      <div class="label" style="margin-top:16px">Questions</div><div class="chips">${chips || '<span class="note">No questions match.</span>'}</div></aside></main>`, { review: true });
}

function renderModal() {
  const m = S.modal;
  $('#modal-root').innerHTML = m ? `<div class="overlay" data-act="modalBackdrop"><div class="modal" role="dialog" aria-modal="true"><h3>${esc(m.title)}</h3><p>${esc(m.msg)}</p><div class="row">${m.buttons.map((b, i) => `<button class="btn${b.alt ? '' : ' primary'}" data-act="modalBtn" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div></div>` : '';
  if (m) { const b = $('#modal-root .btn'); if (b) b.focus(); }
}
function modal(title, msg, buttons) { S.modal = { title, msg, buttons }; renderModal(); }
function closeModal() { S.modal = null; renderModal(); }

function render() {
  const v = S.view;
  const html = v === 'home' ? renderHome() : v === 'exams' ? renderExams() : v === 'history' ? renderHistory()
     : v === 'test' ? renderTest() : renderReview();
  $('#app').innerHTML = html;
  renderModal();
  const key = v + ':' + (v === 'test' ? S.attempt.cur : v === 'review' ? S.rv : '');
  if (key !== S.lastKey) { window.scrollTo(0, 0); S.lastKey = key; }
}
function goTab(t) { const changed = S.tab !== t || S.lastTab !== t; S.tab = t; S.view = t; render(); if (changed) { S.lastTab = t; track(TAB_PATH[t]); } }

/* ---------- actions ---------- */
function setLevels(chs, k) { chs.forEach((ch) => { S.levels[ch] = (ch === 'C20' && k === 'H') ? 'M' : k; }); S.preset = false; regenDraft(); render(); }
function beginTest() {
  const p = S.pending;
  S.attempt = newAttempt(p.qs, p.label, p.fixed, p.mode);
  persist(); S.view = 'test'; S.preset = false; regenDraft(); render();
  (p.events || []).forEach((ev) => track(ev, true));
}
function stage(qs, label, fixed, events) { // start straight away (asks first only if an unfinished test is saved)
  S.pending = { qs, label, fixed, mode: S.mode, events: events || [] }; ACT.begin();
}
function enterReview(a) {
  S.attempt = a; S.filter = new Set(); S.status = 'all';
  const miss = a.qids.findIndex((id) => a.answers[id] !== S.byId[id].correct_letter);
  S.rv = miss >= 0 ? miss : 0; S.view = 'review'; render();
}
function submitNow() {
  const a = S.attempt; a.done = true;
  const hist = load(KEY_HIST, []); hist.push(a); save(KEY_HIST, hist);
  localStorage.removeItem(KEY_CUR);
  trackSubmit(a);
  enterReview(a);
}
function finishNow() { clearTimeout(S.finishTimer); S.finishTimer = null; submitNow(); }
function rvStep(dir) {
  const list = rvList();
  const t = dir > 0 ? list.find((j) => j > S.rv) : list.slice().reverse().find((j) => j < S.rv);
  if (t !== undefined) { S.rv = t; render(); }
}
function fixRv() { const l = rvList(); if (l.length && !l.includes(S.rv)) S.rv = l[0]; }
function chooseLetter(l) {
  const a = S.attempt, id = a.qids[a.cur];
  if (a.mode === 'now') {
    if (a.answers[id]) return;
    a.answers[id] = l;
    if (a.qids.every((x) => a.answers[x])) { // all answered: show the last feedback briefly, then go to results
      persist(); render(); clearTimeout(S.finishTimer);
      S.finishTimer = setTimeout(() => { if (S.view === 'test' && S.attempt === a) finishNow(); }, 1200);
      return;
    }
  }
  else if (a.answers[id] === l) delete a.answers[id]; // click again to clear
  else { a.answers[id] = l; if (a.cur < a.qids.length - 1) a.cur++; } // auto-advance in at-end mode
  persist(); render();
}

const ACT = {
  tab: (d) => goTab(d.v),
  toggleOpen: (d) => { S.open[d.ex] = !S.open[d.ex]; render(); },
  setCh: (d) => setLevels([d.ch], d.k),
  setExam: (d) => setLevels(EXAMS.find((e) => e.n == d.ex).chs, d.k),
  shuffle: (d, e) => { S.shuffleQ = e.target.checked; },
  shuffleX: (d, e) => { S.shuffleX = e.target.checked; },
  start: () => {
    if (!S.draft.length) return;
    const events = S.preset ? ['preset/final'] : Object.keys(S.byCh).filter((ch) => S.levels[ch] !== 'N').map((ch) => 'build/' + ch + '/' + lvName(S.levels[ch]).toLowerCase());
    stage(orderQuestions(S.draft, S.shuffleQ), S.preset ? 'Mirror the final' : chapterList(S.draft), false, events);
  },
  preset: () => { S.preset = true; S.draft = pickQuestions(presetCounts()); render(); },
  examClick: (d) => {
    if (S.examOpen !== d.src) { S.examOpen = d.src; render(); return; }
    S.examOpen = null;
    const qs = S.qs.filter((q) => q.source === d.src).sort((a, b) => a.source_number - b.source_number);
    // shuffle off: exactly as written (original question and answer order); on: shuffled questions and answers
    stage(S.shuffleX ? shuffle(qs) : qs, srcLabel(d.src), !S.shuffleX, ['replay/' + d.src]);
  },
  setMode: (d) => { S.mode = d.v; },
  begin: () => {
    if (load(KEY_CUR, null)) {
      modal('Discard unfinished test?', 'You have an unfinished test saved. Starting a new one will discard it.',
        [{ label: 'Keep it', alt: true, fn: closeModal }, { label: 'Discard and start', fn: () => { closeModal(); beginTest(); } }]);
    } else beginTest();
  },
  resume: () => { S.attempt = load(KEY_CUR, null); if (S.attempt) { S.view = 'test'; render(); } },
  select: (d) => chooseLetter(d.l),
  strike: (d, e) => {
    e.stopPropagation();
    const id = S.attempt.qids[S.attempt.cur], st = S.attempt.struck[id] = S.attempt.struck[id] || {};
    st[d.l] = !st[d.l]; persist(); render();
  },
  flag: () => { const id = S.attempt.qids[S.attempt.cur]; S.attempt.flags[id] = !S.attempt.flags[id]; persist(); render(); },
  next: () => { S.attempt.cur++; persist(); render(); },
  prev: () => { S.attempt.cur--; persist(); render(); },
  goto: (d) => { S.attempt.cur = +d.i; persist(); render(); },
  saveExit: () => { clearTimeout(S.finishTimer); persist(); goTab('home'); },
  submit: () => {
    clearTimeout(S.finishTimer);
    const a = S.attempt, n = a.qids.length, ans = a.qids.filter((id) => a.answers[id]).length, marked = a.qids.filter((id) => a.flags[id]).length;
    if (ans === n) { submitNow(); return; } // everything answered: no confirmation
    modal('Submit your test?', `You've answered ${ans} of ${n}. ${n - ans} blank (counted wrong) and ${marked} still marked for review. You can't change answers after submitting.`,
      [{ label: 'Keep working', alt: true, fn: closeModal }, { label: 'Submit', fn: () => { closeModal(); submitNow(); } }]);
  },
  barFilter: (d) => { S.filter.has(d.ch) ? S.filter.delete(d.ch) : S.filter.add(d.ch); fixRv(); render(); },
  status: (d) => { S.status = d.v; fixRv(); render(); },
  showAll: () => { S.filter.clear(); S.status = 'all'; render(); },
  rvGoto: (d) => { S.rv = +d.i; render(); },
  rvPrev: () => rvStep(-1),
  rvNext: () => rvStep(1),
  retake: () => {
    const a = S.attempt;
    S.pending = { qs: a.qids.map((id) => S.byId[id]), label: a.label, fixed: a.fixed, mode: a.mode || 'end' };
    ACT.begin();
  },
  openAttempt: (d) => { S.histOpen = S.histOpen === +d.i ? null : +d.i; render(); },
  seeDetails: (d) => enterReview(load(KEY_HIST, [])[+d.i]),
  clearHist: () => modal('Clear history?', 'This deletes every saved attempt. It cannot be undone.',
    [{ label: 'Cancel', alt: true, fn: closeModal }, { label: 'Clear history', fn: () => { localStorage.removeItem(KEY_HIST); S.histOpen = null; closeModal(); render(); } }]),
  modalBtn: (d) => S.modal.buttons[+d.i].fn(),
  modalBackdrop: (d, e) => { if (e.target.classList.contains('overlay')) closeModal(); }
};

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t || !ACT[t.dataset.act] || t.disabled) return;
  ACT[t.dataset.act](t.dataset, e);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.modal) { closeModal(); return; }
  if (S.modal || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (S.view === 'test') {
    const a = S.attempt, last = a.qids.length - 1;
    if (k === 'ArrowLeft' && a.cur > 0) ACT.prev();
    else if (k === 'Enter' && S.finishTimer) finishNow();
    else if ((k === 'ArrowRight' || k === 'Enter') && a.cur < last) ACT.next();
    else if (k.length === 1 && /[a-z]/i.test(k)) {
      const q = S.byId[a.qids[a.cur]], cs = choicesInOrder(a, q), u = k.toUpperCase();
      let c = null;
      if ((u === 'T' || u === 'F') && cs.length === 2 && cs.every((x) => /^(true|false)/i.test(x.text.trim()))) c = cs.find((x) => x.text.trim().toUpperCase().startsWith(u));
      else if (u.charCodeAt(0) - 65 < cs.length) c = cs[u.charCodeAt(0) - 65];
      if (!c) return;
      chooseLetter(c.letter);
    } else return;
    e.preventDefault();
  } else if (S.view === 'review') {
    if (k === 'ArrowLeft') rvStep(-1); else if (k === 'ArrowRight') rvStep(1); else return;
    e.preventDefault();
  }
});

/* ---------- start ---------- */
async function init() {
  try {
    const lists = await Promise.all(FILES.map((f) => fetch('data/' + f + '.json').then((r) => { if (!r.ok) throw new Error(f); return r.json(); })));
    S.qs = lists.flat();
  } catch (err) {
    $('#app').innerHTML = '<div class="err"><b>Could not load the question files.</b><p>Open the site from its web address (GitHub Pages), or run a local web server in this folder (for example <code>python3 -m http.server</code>). Opening index.html directly from disk blocks file loading.</p></div>';
    return;
  }
  S.qs.forEach((q) => { S.byId[q.id] = q; (S.byCh[q.chapter] = S.byCh[q.chapter] || []).push(q); });
  Object.keys(S.byCh).forEach((ch) => { S.levels[ch] = 'N'; });
  regenDraft();
  goTab('home'); // first page view (auto-count is off so it is not counted twice)
}
init();
