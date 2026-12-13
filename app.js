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
const LEVELS = [{ k: 'N', label: 'Nothing' }, { k: 'S', label: 'Sprinkled' }, { k: 'H', label: 'Heavy' }, { k: 'M', label: 'Max' }];
const LEVEL_N = { N: 0, S: 5, H: 15 };
const PRESET_SPLIT = { 1: 13, 2: 13, 3: 14, 4: 20 };
const KEY_CUR = 'mfs_current', KEY_HIST = 'mfs_history';

const S = {
  qs: [], byId: {}, byCh: {}, levels: {}, open: {}, shuffleQ: false, draft: [],
  view: 'home', tab: 'home', pending: null, attempt: null, mapOpen: false,
  filter: new Set(), review: null, modal: null, histOpen: null
};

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
function flagSvg() { return '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M3 1.5v13h1.5V9.5h8l-2-3.5 2-3.5H4.5V1.5z"/></svg>'; }

/* question text: paragraphs plus markdown tables */
function fmt(text) {
  let out = '', para = [], tbl = [];
  const sep = /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/;
  const flushP = () => { if (para.length) { out += '<p>' + para.map(esc).join('<br>') + '</p>'; para = []; } };
  const flushT = () => {
    if (!tbl.length) return;
    const rows = tbl.filter((r) => !sep.test(r.trim())).map((r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()));
    out += '<table>' + rows.map((r, i) => '<tr>' + r.map((c) => (i === 0 ? '<th>' : '<td>') + esc(c) + (i === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') + '</table>';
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

/* ---------- settings summary ---------- */
function examLevel(e) {
  for (const L of ['N', 'S', 'H', 'M']) {
    if (e.chs.every((ch) => S.levels[ch] === L || (L === 'H' && ch === 'C20' && S.levels[ch] === 'M'))) return L;
  }
  return null;
}
const lvName = (k) => LEVELS.find((l) => l.k === k).label;
function settingsSummary() {
  const parts = [];
  EXAMS.forEach((e) => {
    const L = examLevel(e);
    if (L === 'N') return;
    if (L) parts.push('Exam ' + e.n + ' ' + lvName(L));
    else e.chs.forEach((ch) => { if (S.levels[ch] !== 'N') parts.push(ch + ' ' + lvName(S.levels[ch])); });
  });
  return parts.join(' · ') + (S.shuffleQ ? ' · shuffled order' : '');
}

/* ---------- rendering ---------- */
function chrome(inner, opts) {
  opts = opts || {};
  const tabs = [['home', 'Home'], ['exams', 'Exams'], ['history', 'History']];
  const tabHtml = opts.noTabs ? '' : '<nav class="tabs">' + tabs.map((t) => `<button class="tab${S.tab === t[0] ? ' on' : ''}" data-act="tab" data-v="${t[0]}">${t[1]}</button>`).join('') + '</nav>';
  return `<header class="top"><div class="brand">Micro Final Study</div>${tabHtml}<div class="spacer"></div>${opts.right || ''}</header>${inner}`;
}

function pickerHtml(levels, cur, attrs, mixed) {
  const idx = levels.findIndex((l) => l.k === cur);
  return `<div class="pick${mixed ? ' mixed' : ''}">` + levels.map((l, i) =>
    `<button class="stop${l.k === cur ? ' on' : (idx >= 0 && i < idx ? ' fill' : '')}" ${attrs} data-k="${l.k}"><i></i>${l.label}</button>`).join('') + '</div>';
}

function renderHome() {
  const total = S.draft.length;
  const examsHtml = EXAMS.map((e) => {
    const L = examLevel(e), n = e.chs.reduce((s, ch) => s + chCount(ch, S.levels[ch]), 0);
    const open = S.open[e.n];
    const chRows = open ? '<div class="chapters">' + e.chs.map((ch) =>
      `<div class="ch-row"><span></span><div class="ch-name"><b>${ch}</b> ${esc(CH_NAMES[ch])}</div>${pickerHtml(levelsFor(ch), S.levels[ch], `data-act="setCh" data-ch="${ch}"`)}<div class="ex-count">${chCount(ch, S.levels[ch])} of ${S.byCh[ch].length}</div></div>`).join('') + '</div>' : '';
    return `<div class="card exam"><div class="exam-head">
      <button class="arrow${open ? ' open' : ''}" data-act="toggleOpen" data-ex="${e.n}" title="Show chapters">▶</button>
      <div class="ex-title">Exam ${e.n}<small>${e.chs.join(', ')}${L ? '' : ' · Mixed'}</small></div>
      ${pickerHtml(LEVELS, L, `data-act="setExam" data-ex="${e.n}"`, !L)}
      <div class="ex-count">${n} question${n === 1 ? '' : 's'}</div></div>${chRows}</div>`;
  }).join('');
  const saved = load(KEY_CUR, null);
  const resume = saved && !saved.done ? `<button class="btn alt" data-act="resume">Resume test</button><div class="note" style="margin-top:6px">You have an unfinished test (${Object.keys(saved.answers).length} of ${saved.qids.length} answered).</div><div class="hr"></div>` : '';
  return chrome(`<main><h1>Build a practice test</h1><p class="sub">Choose how much of each exam or chapter to include. Quizzes and exams are pooled together.</p>
    <div class="home"><div>${examsHtml}</div>
    <aside class="card side">${resume}<div class="total">${total}</div><div class="tl">question${total === 1 ? '' : 's'} selected</div>
      <label class="toggle"><input type="checkbox" data-act="shuffle" ${S.shuffleQ ? 'checked' : ''}> Shuffle question order</label>
      <div class="note">Off: ordered by chapter. Answer choices are always shuffled.</div>
      <button class="btn" data-act="start" ${total ? '' : 'disabled'}>Start</button>
      <div class="hr"></div>
      <button class="btn alt" data-act="preset">Mirror the final</button>
      <div class="note" style="margin-top:6px">60 questions, weighted toward Exam 4 (20 questions).</div></aside></div></main>`);
}

function renderExams() {
  const item = (src, title, desc) => `<button class="item" data-act="examStart" data-src="${esc(src)}"><div><div class="t">${esc(title)}</div><div class="d">${esc(desc)}</div></div><span class="btn small">Start</span></button>`;
  const cnt = (src) => S.qs.filter((q) => q.source === src).length;
  const exams = EXAMS.map((e) => item(e.test, e.test, `Exam ${e.n} · ${e.chs.join(', ')} · ${cnt(e.test)} questions`)).join('');
  const quizzes = SOURCES.filter((s) => / quiz$/.test(s)).map((s) => { const ch = s.split(' ')[0]; return item(s, srcLabel(s), `${CH_NAMES[ch]} · ${cnt(s)} questions`); }).join('');
  return chrome(`<main><h1>Exams</h1><p class="sub">Replay an exam or chapter quiz exactly as written: original question order and original answer order.</p>
    <div class="list"><h2>Exams</h2>${exams}<h2>Chapter quizzes</h2>${quizzes}</div></main>`);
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
      panel = `<div class="hpanel"><div class="hboxes">${boxes}</div><div class="hsum">${s.c} / ${s.t} correct · ${pctOf(s.c, s.t)}% · ${s.t} questions · ${esc(a.label)} · ${nf} flagged</div><button class="btn small" data-act="seeDetails" data-i="${i}">See details</button></div>`;
    }
    return `<div class="hentry"><button class="item${open ? ' open' : ''}" data-act="openAttempt" data-i="${i}"><div><div class="t">Attempt ${i + 1}</div><div class="d">${esc(a.label)}</div></div><div class="score">${s.c} / ${s.t} · ${pctOf(s.c, s.t)}% <span class="chev">${open ? '▴' : '▾'}</span></div></button>${panel}</div>`;
  }).reverse().join('');
  return chrome(`<main><h1>History</h1><p class="sub">Every submitted test. Click one to see its results again.</p>
    ${hist.length ? `<div class="list">${items}</div><button class="btn alt small" data-act="clearHist" style="margin-top:10px">Clear history</button>` : '<div class="card">No attempts yet. Finish a test and it shows up here.</div>'}</main>`);
}

function countsTable(qs) {
  const by = {}; qs.forEach((q) => { by[q.chapter] = (by[q.chapter] || 0) + 1; });
  return '<table>' + Object.keys(by).sort((a, b) => chNum(a) - chNum(b)).map((ch) => `<tr><td>${ch} ${esc(CH_NAMES[ch])}</td><td>${by[ch]}</td></tr>`).join('') + '</table>';
}
function renderConfirm() {
  const p = S.pending;
  return chrome(`<main><div class="card confirm"><h1>Ready to begin?</h1><p class="sub">${esc(p.label)}</p>
    <p><b>${p.qs.length}</b> questions${p.fixed ? ', in their original order with the original answer order.' : '.'}</p>${countsTable(p.qs)}
    <div class="modes"><b>Feedback</b>
      <label><input type="radio" name="mode" data-act="setMode" data-v="end" ${p.mode === 'end' ? 'checked' : ''}> Show correct/incorrect at the end <span class="note">(answers can be changed; moves to the next question when you pick one)</span></label>
      <label><input type="radio" name="mode" data-act="setMode" data-v="now" ${p.mode === 'now' ? 'checked' : ''}> Show correct/incorrect immediately <span class="note">(answers lock once picked)</span></label></div>
    <div class="row"><button class="btn" data-act="begin">Begin</button><button class="btn alt" data-act="confirmBack">Back</button></div></div></main>`);
}

/* test screen */
function choicesInOrder(a, q) {
  const map = {}; q.choices.forEach((c) => { map[c.letter] = c; });
  return a.order[q.id].map((l) => map[l]);
}
function qLeft(q, num) {
  return `<div class="qhead"><span class="qnum">${num}</span>__FLAG__</div><div class="qtext">${fmt(q.question)}${q.image ? `<img class="qimg" src="${esc(q.image)}" alt="Diagram for question ${num}">` : ''}</div>`;
}
function renderTest() {
  const a = S.attempt, i = a.cur, q = S.byId[a.qids[i]], n = a.qids.length;
  const flagged = !!a.flags[q.id], st = a.struck[q.id] || {};
  const flagBtn = `<button class="flagbtn${flagged ? ' on' : ''}" data-act="flag">${flagSvg()}${flagged ? 'Flagged' : 'Flag for review'}</button>`;
  const choices = choicesInOrder(a, q).map((c, k) => {
    const pos = String.fromCharCode(65 + k), mine = a.answers[q.id], fb = a.mode === 'now' && mine;
    if (fb) {
      const isC = c.letter === q.correct_letter, isM = c.letter === mine;
      const tag = isC ? `<span class="tag g">${isM ? 'Your answer · Correct' : 'Correct answer'}</span>` : (isM ? '<span class="tag r">Your answer</span>' : '');
      return `<div class="choice locked${isC ? ' right' : (isM ? ' wrong' : '')}"><span class="letter">${pos}</span><span class="ctext">${esc(c.text)}</span>${tag}</div>`;
    }
    return `<div class="choice${mine === c.letter ? ' sel' : ''}${st[c.letter] ? ' struck' : ''}" data-act="select" data-l="${c.letter}"><span class="letter">${pos}</span><span class="ctext">${esc(c.text)}</span><button class="xbtn${st[c.letter] ? ' on' : ''}" data-act="strike" data-l="${c.letter}" title="Cross out this choice"><span>${pos}</span></button></div>`;
  }).join('');
  const last = i === n - 1;
  let map = '';
  if (S.mapOpen) {
    map = `<div class="mappop"><h3>Questions</h3><div class="legend"><span><i class="dot a"></i>Answered</span><span><i class="dot"></i>Unanswered</span><span style="color:#b45309">${flagSvg().replace('<svg', '<svg width="14" height="14"')} Flagged</span></div><div class="cells">` +
      a.qids.map((id, k) => `<button class="cell${a.answers[id] ? ' ans' : ''}${k === i ? ' cur' : ''}" data-act="goto" data-i="${k}">${k + 1}${a.flags[id] ? flagSvg().replace('<svg', '<svg class="fl"') : ''}</button>`).join('') +
      `</div><div class="row" style="justify-content:center"><button class="btn small" data-act="submit">Submit test</button></div></div>`;
  }
  return chrome(`<div class="testwrap"><div class="qgrid">
      <div class="qleft">${qLeft(q, i + 1).replace('__FLAG__', '<span></span>')}</div>
      <div class="qright"><div class="qhead"><span>Choose the best answer</span>${flagBtn}</div>${choices}</div></div></div>
    ${map}<div class="bottom"><button class="mapbtn" data-act="map">Question ${i + 1} of ${n} ▴</button>
    <div class="nav"><button class="btn alt" data-act="prev" ${i === 0 ? 'disabled' : ''}>Back</button>${last ? '<button class="btn" data-act="submit">Submit</button>' : '<button class="btn" data-act="next">Next</button>'}</div></div>`,
    { noTabs: true, right: '<button class="ghost" data-act="saveExit">Save &amp; exit</button>' });
}

/* results */
function renderResults() {
  const a = S.attempt, s = attemptScore(a);
  const chs = Object.keys(s.by).sort((x, y) => chNum(x) - chNum(y));
  const bars = chs.map((ch) => {
    const b = s.by[ch], p = pctOf(b.c, b.t), cls = p >= 80 ? 'g' : p >= 60 ? 'y' : 'r';
    return `<button class="bar${S.filter.has(ch) ? ' sel' : ''}" data-act="barFilter" data-ch="${ch}"><div class="bt"><span><b>${ch}</b> ${esc(CH_NAMES[ch])}</span><span>${b.c}/${b.t}</span></div><div class="track"><div class="fill ${cls}" style="width:${p}%"></div></div></button>`;
  }).join('');
  const rows = [];
  a.qids.forEach((id, k) => {
    const q = S.byId[id];
    if (S.filter.size && !S.filter.has(q.chapter)) return;
    const ok = a.answers[id] === q.correct_letter;
    rows.push(`<button class="qrow" data-act="openReview" data-k="${k}"><span class="n">${k + 1}</span><span class="mark ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'}</span><span class="s">${esc(snippet(q))}</span>${a.flags[id] ? flagSvg() : ''}</button>`);
  });
  return chrome(`<main><div class="card score-head"><div class="big">${s.c} / ${s.t}</div><div class="pct">${pctOf(s.c, s.t)}% · ${esc(a.label)}</div>
      <div class="row" style="justify-content:center"><button class="btn" data-act="retake">Retake Test</button></div></div>
    <div class="bars">${bars}</div>${S.filter.size ? '<button class="btn alt small showall" data-act="showAll">Show all</button>' : ''}
    <div class="qlist">${rows.join('')}</div></main>`);
}
function renderReview() {
  const a = S.attempt, r = S.review, k = r.list[r.pos], q = S.byId[a.qids[k]];
  const mine = a.answers[q.id];
  const choices = choicesInOrder(a, q).map((c, j) => {
    const pos = String.fromCharCode(65 + j), isC = c.letter === q.correct_letter, isM = c.letter === mine;
    const cls = isC ? ' right' : (isM ? ' wrong' : '');
    const tag = isC ? `<span class="tag g">${isM ? 'Your answer · Correct' : 'Correct answer'}</span>` : (isM ? '<span class="tag r">Your answer</span>' : '');
    return `<div class="choice${cls}"><span class="letter">${pos}</span><span class="ctext">${esc(c.text)}</span>${tag}</div>`;
  }).join('');
  const note = mine ? (mine === q.correct_letter ? 'You answered this correctly.' : 'You answered this incorrectly.') : 'You did not answer this question.';
  const flagged = a.flags[q.id] ? `<span class="flagbtn on" style="cursor:default">${flagSvg()}Flagged</span>` : '';
  return chrome(`<div class="testwrap rv"><div class="qgrid"><div class="qleft">${qLeft(q, k + 1).replace('__FLAG__', flagged)}</div>
    <div class="qright"><div class="qhead"><span>${esc(note)}</span></div>${choices}
    <div class="srcline">Question Source: ${esc(srcLabel(q.source))}, Q${q.source_number}</div></div></div></div>
    <div class="bottom"><button class="mapbtn" data-act="backResults">Back to results</button><div class="nav">
    <span class="note" style="align-self:center">${r.pos + 1} of ${r.list.length}</span>
    <button class="btn alt" data-act="rvPrev" ${r.pos === 0 ? 'disabled' : ''}>Back</button><button class="btn" data-act="rvNext" ${r.pos === r.list.length - 1 ? 'disabled' : ''}>Next</button></div></div>`);
}

function renderModal() {
  const m = S.modal;
  $('#modal-root').innerHTML = m ? `<div class="overlay"><div class="modal"><h3>${esc(m.title)}</h3><p>${esc(m.msg)}</p><div class="row">${m.buttons.map((b, i) => `<button class="btn${b.alt ? ' alt' : ''}" data-act="modalBtn" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div></div>` : '';
}
function modal(title, msg, buttons) { S.modal = { title, msg, buttons }; renderModal(); }
function closeModal() { S.modal = null; renderModal(); }

function render() {
  const v = S.view;
  const html = v === 'home' ? renderHome() : v === 'exams' ? renderExams() : v === 'history' ? renderHistory()
    : v === 'confirm' ? renderConfirm() : v === 'test' ? renderTest() : v === 'results' ? renderResults() : renderReview();
  $('#app').innerHTML = html;
  renderModal();
  if (v === 'test' || v === 'review') window.scrollTo(0, 0);
}
function goTab(t) { S.tab = t; S.view = t; S.mapOpen = false; render(); }

/* ---------- actions ---------- */
function setLevels(chs, k) { chs.forEach((ch) => { S.levels[ch] = (ch === 'C20' && k === 'H') ? 'M' : k; }); regenDraft(); render(); }
function beginTest() {
  const p = S.pending;
  S.attempt = newAttempt(p.qs, p.label, p.fixed, p.mode);
  persist(); S.view = 'test'; S.mapOpen = false; S.draft && regenDraft(); render();
}
function stage(qs, label, fixed) {
  S.pending = { qs, label, fixed, mode: 'end' }; S.view = 'confirm'; render();
}
function submitNow() {
  const a = S.attempt; a.done = true;
  const hist = load(KEY_HIST, []); hist.push(a); save(KEY_HIST, hist);
  localStorage.removeItem(KEY_CUR);
  S.filter = new Set(); S.mapOpen = false; S.view = 'results'; render();
}
function unanswered() { return S.attempt.qids.filter((id) => !S.attempt.answers[id]).length; }

const ACT = {
  tab: (d) => goTab(d.v),
  toggleOpen: (d) => { S.open[d.ex] = !S.open[d.ex]; render(); },
  setCh: (d) => setLevels([d.ch], d.k),
  setExam: (d) => setLevels(EXAMS.find((e) => e.n == d.ex).chs, d.k),
  shuffle: (d, e) => { S.shuffleQ = e.target.checked; },
  start: () => {
    if (!S.draft.length) return;
    stage(orderQuestions(S.draft, S.shuffleQ), settingsSummary(), false);
  },
  preset: () => {
    const qs = orderQuestions(pickQuestions(presetCounts()), S.shuffleQ);
    stage(qs, 'Mirror the final', false);
  },
  examStart: (d) => {
    const qs = S.qs.filter((q) => q.source === d.src).sort((a, b) => a.source_number - b.source_number);
    stage(qs, srcLabel(d.src), true);
  },
  confirmBack: () => { S.view = S.tab === 'exams' ? 'exams' : 'home'; render(); },
  begin: () => {
    if (load(KEY_CUR, null)) {
      modal('Discard unfinished test?', 'You have an unfinished test saved. Starting a new one will discard it.',
        [{ label: 'Discard and start', fn: () => { closeModal(); beginTest(); } }, { label: 'Keep it', alt: true, fn: closeModal }]);
    } else beginTest();
  },
  resume: () => { S.attempt = load(KEY_CUR, null); if (S.attempt) { S.view = 'test'; render(); } },
  select: (d) => {
    const a = S.attempt, id = a.qids[a.cur];
    if (a.mode === 'now' && a.answers[id]) return; // locked
    a.answers[id] = d.l;
    if (a.mode !== 'now' && a.cur < a.qids.length - 1) a.cur++; // auto-advance (at-end mode only)
    persist(); render();
  },
  setMode: (d) => { S.pending.mode = d.v; },
  strike: (d, e) => {
    e.stopPropagation();
    const id = S.attempt.qids[S.attempt.cur], st = S.attempt.struck[id] = S.attempt.struck[id] || {};
    st[d.l] = !st[d.l]; persist(); render();
  },
  flag: () => { const id = S.attempt.qids[S.attempt.cur]; S.attempt.flags[id] = !S.attempt.flags[id]; persist(); render(); },
  next: () => { S.attempt.cur++; S.mapOpen = false; persist(); render(); },
  prev: () => { S.attempt.cur--; S.mapOpen = false; persist(); render(); },
  goto: (d) => { S.attempt.cur = +d.i; S.mapOpen = false; persist(); render(); },
  map: () => { S.mapOpen = !S.mapOpen; render(); },
  saveExit: () => { persist(); S.mapOpen = false; goTab('home'); },
  submit: () => {
    const u = unanswered();
    if (u) modal('Submit test?', `You have ${u} unanswered question${u === 1 ? '' : 's'}, submit anyway?`,
      [{ label: 'Submit', fn: () => { closeModal(); submitNow(); } }, { label: 'Keep working', alt: true, fn: closeModal }]);
    else submitNow();
  },
  barFilter: (d) => { S.filter.has(d.ch) ? S.filter.delete(d.ch) : S.filter.add(d.ch); render(); },
  showAll: () => { S.filter.clear(); render(); },
  openReview: (d) => {
    const a = S.attempt;
    const list = a.qids.map((id, k) => k).filter((k) => !S.filter.size || S.filter.has(S.byId[a.qids[k]].chapter));
    S.review = { list, pos: list.indexOf(+d.k) }; S.view = 'review'; render();
  },
  rvPrev: () => { S.review.pos--; render(); },
  rvNext: () => { S.review.pos++; render(); },
  backResults: () => { S.view = 'results'; render(); },
  retake: () => {
    const a = S.attempt;
    S.pending = { qs: a.qids.map((id) => S.byId[id]), label: a.label, fixed: a.fixed, mode: a.mode || 'end' };
    ACT.begin();
  },
  openAttempt: (d) => { S.histOpen = S.histOpen === +d.i ? null : +d.i; render(); },
  seeDetails: (d) => { S.attempt = load(KEY_HIST, [])[+d.i]; S.filter = new Set(); S.view = 'results'; render(); },
  clearHist: () => modal('Clear history?', 'This deletes every saved attempt. It cannot be undone.',
    [{ label: 'Clear history', fn: () => { localStorage.removeItem(KEY_HIST); S.histOpen = null; closeModal(); render(); } }, { label: 'Cancel', alt: true, fn: closeModal }]),
  modalBtn: (d) => S.modal.buttons[+d.i].fn()
};

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t || !ACT[t.dataset.act] || t.disabled) return;
  ACT[t.dataset.act](t.dataset, e);
});

document.addEventListener('keydown', (e) => {
  if (S.modal || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (S.view === 'test') {
    const a = S.attempt, last = a.qids.length - 1;
    if (k === 'ArrowLeft' && a.cur > 0) ACT.prev();
    else if ((k === 'ArrowRight' || k === 'Enter') && a.cur < last) ACT.next();
    else return;
    e.preventDefault();
  } else if (S.view === 'review') {
    if (k === 'ArrowLeft' && S.review.pos > 0) ACT.rvPrev();
    else if (k === 'ArrowRight' && S.review.pos < S.review.list.length - 1) ACT.rvNext();
    else return;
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
  render();
}
init();
