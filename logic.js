'use strict';
/* ---------- helpers ---------- */
const KEY = 'money.v1';
/* Follow the phone's own time zone, so dates and the greeting are right wherever you are. */
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'; } catch (e) { return 'Asia/Jakarta'; } })();
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
const group = n => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const rp = n => (n < 0 ? '-' : '') + 'Rp' + group(n);
const rpShort = n => {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e6) return s + 'Rp' + (a / 1e6).toFixed(a % 1e6 ? 1 : 0).replace('.', ',') + 'jt';
  if (a >= 1e3) return s + 'Rp' + Math.round(a / 1e3) + 'rb';
  return s + 'Rp' + a;
};
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const ymOf = d => d.slice(0, 7);
const ymLabel = ym => MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
const addMonths = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
/* Weeks start on Monday by default. You can switch to Sunday in Profile and preferences. */
const weekStartsOn = () => { try { return S.settings.weekStartsOn === 0 ? 0 : 1; } catch (e) { return 1; } };
const weekStart = s => { const d = new Date(s + 'T00:00:00Z'); return addDays(s, -((d.getUTCDay() - weekStartsOn() + 7) % 7)); };
const weekdayName = s => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(s + 'T00:00:00Z').getUTCDay()];
const dateLabel = s => { const d = new Date(s + 'T00:00:00Z'); return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; };
const shortDate = s => +s.slice(8, 10) + ' ' + MONTHS[+s.slice(5, 7) - 1];

function parseAmt(str) {
  let s = String(str || '').toLowerCase().replace(/rp|\s/g, '');
  if (!s) return 0;
  let m = s.match(/^([\d.,]+)(jt|juta)$/);
  if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1e6) || 0;
  m = s.match(/^([\d.,]+)(k|rb|ribu)$/);
  if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1e3) || 0;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return parseInt(s.replace(/\./g, ''), 10);
  return parseInt(s.replace(/[^\d]/g, ''), 10) || 0;
}

/* ---------- static config ---------- */
const BASE_BUCKETS = [
  { id: 'weekly', name: 'Weekly allowance', kind: 'spend' },
  { id: 'travel', name: 'Travel fund', kind: 'save' },
  { id: 'recovery', name: 'Cash recovery', kind: 'save' },
  { id: 'mama', name: 'Family support', kind: 'spend' },
  { id: 'invest', name: 'Investments', kind: 'save' },
  { id: 'subs', name: 'Subscriptions', kind: 'spend' },
  { id: 'buffer', name: 'Irregular expense buffer', kind: 'spend' },
];
const DEFAULT_GUIDE = [
  { id: 'food', name: 'Food, coffee, jajan' },
  { id: 'transport', name: 'Transport & e-money' },
  { id: 'social', name: 'Social activities' },
  { id: 'misc', name: 'Miscellaneous' },
];
const guideGroups = () => S.guideGroups;
const TYPES = [
  { id: 'expense', label: 'Expense', impact: 'Lowers the account. Counts as spending and uses your budget.' },
  { id: 'income', label: 'Income', impact: 'Raises the account. Counts as income.' },
  { id: 'transfer', label: 'Transfer', impact: 'Moves money between your own accounts. Not income, not spending.' },
  { id: 'savings', label: 'Savings', impact: 'Moves money into a savings pocket or goal. Not lifestyle spending.' },
  { id: 'investment', label: 'Invest', impact: 'Moves money into an investment. An asset transfer, not spending.' },
  { id: 'reimbursement', label: 'Reimburse', impact: 'Money returned for something you paid. Offsets the original expense.' },
  { id: 'refund', label: 'Refund', impact: 'A merchant returned money. Reduces the original spending category.' },
  { id: 'loan_given', label: 'Lend', impact: 'Money you lent. Becomes a receivable, not spending.' },
  { id: 'loan_repaid', label: 'Repaid', impact: 'Someone paid you back. Reduces the receivable, not new income.' },
  { id: 'third_party', label: "Others' money", impact: 'Belongs to someone else. Excluded from your net worth.' },
];
const typeLabel = id => (TYPES.find(t => t.id === id) || {}).label || id;
const DEFAULT_INSTITUTIONS = ['BCA', 'blu', 'Superbank', 'Krom', 'Investments', 'Other'];
const DEFAULT_INCOME_KINDS = ['Salary', 'Bonus', 'Freelance', 'Interest', 'Gift', 'Insurance claim', 'Other'];

const CAT_RULES = [
  [/gojek|grab|gocar|goride|mrt|transjakarta|krl|commuter|bluebird|tol\b|parkir/i, 'transport'],
  [/top ?up|flazz|brizzi|e-?money|tapcash|jakcard/i, 'emoney'],
  [/kopi|coffee|starbucks|janji jiwa|fore\b|tomoro|kenangan|chatime/i, 'coffee'],
  [/spotify|icloud|chatgpt|netflix|youtube prem|subscription/i, 'subs'],
  [/indomaret|alfamart|supermarket|superindo|hypermart|sayur|beras|grocer/i, 'food'],
  [/jajan|snack|boba|es teh|gorengan/i, 'jajan'],
  [/mcd|kfc|burger|resto|sushi|pizza|bakmi|dinner|lunch/i, 'restaurants'],
  [/apotek|dokter|klinik|rumah sakit|obat/i, 'medical'],
  [/pln|listrik|pulsa|internet|wifi|indihome|pdam|token/i, 'bills'],
  [/\b(mama|mom|ibu|ayah|bapak|keluarga|family)\b/i, 'mama'],
];

function defaultCategories() {
  const c = (id, name, group, bucket, wg) => ({ id, name, group, bucket: bucket || null, wg: wg || null });
  return [
    c('food', 'Food & groceries', 'Needs', 'weekly', 'food'),
    c('transport', 'Transport', 'Needs', 'weekly', 'transport'),
    c('emoney', 'E-money', 'Needs', 'weekly', 'transport'),
    c('bills', 'Bills', 'Needs', 'buffer'),
    c('subs', 'Subscriptions', 'Needs', 'subs'),
    c('medical', 'Medical', 'Needs', 'buffer'),
    c('famess', 'Family essentials', 'Needs', 'buffer'),
    c('household', 'Household', 'Needs', 'buffer'),
    c('jajan', 'Jajan', 'Wants', 'weekly', 'food'),
    c('coffee', 'Coffee', 'Wants', 'weekly', 'food'),
    c('restaurants', 'Restaurants', 'Wants', 'weekly', 'social'),
    c('shopping', 'Shopping', 'Wants', 'weekly', 'misc'),
    c('beauty', 'Beauty & personal care', 'Wants', 'weekly', 'misc'),
    c('entertainment', 'Entertainment', 'Wants', 'weekly', 'social'),
    c('concerts', 'Concerts', 'Wants', 'weekly', 'social'),
    c('travel', 'Travel', 'Wants', null),
    c('sports', 'Sports & fitness', 'Wants', 'weekly', 'misc'),
    c('gifts', 'Gifts', 'Wants', 'buffer'),
    c('hobbies', 'Hobbies', 'Wants', 'weekly', 'misc'),
    c('mama', 'Family support', 'Family & giving', 'mama'),
    c('fammed', 'Family medical', 'Family & giving', 'buffer'),
    c('famgift', 'Family gifts', 'Family & giving', 'buffer'),
    c('siblings', 'Support for siblings', 'Family & giving', 'buffer'),
    c('donations', 'Donations', 'Family & giving', 'buffer'),
    c('famother', 'Other family assistance', 'Family & giving', 'buffer'),
    c('loanpay', 'Loan repayments', 'Financial', null),
    c('debtpay', 'Debt payments', 'Financial', null),
    c('unclassified', 'Unclassified', 'Unclassified', null),
  ];
}

function defaultBudget() {
  const lines = {}; BASE_BUCKETS.forEach(b => { lines[b.id] = 0; });
  const guide = {}; DEFAULT_GUIDE.forEach(g => { guide[g.id] = 0; });
  return { from: '0000-00', salary: 0, lines, weekly: { amount: 0, guide } };
}

function seedState() {
  return {
    v: 1, accounts: [], transactions: [], budgets: [defaultBudget()], categories: defaultCategories(), goals: [], people: [], receivablesOpening: {},
    buckets: BASE_BUCKETS.map(b => ({ ...b })), institutions: [], trips: [], guideGroups: DEFAULT_GUIDE.map(g => ({ ...g })), incomeKinds: DEFAULT_INCOME_KINDS.slice(),
    recurring: [], paydayPlan: null, settings: { name: '', calm: true, weekStartsOn: 1, goldGrams: 0, goldPrice: 0, liabilities: 0, lastAccount: '', dismissed: {}, home: {}, welcomed: false, exports: {}, exportSnooze: 0, lastBackupAt: 0 },
  };
}
function migrate() {
  const base = seedState();
  Object.keys(base).forEach(k => { if (S[k] === undefined) S[k] = base[k]; });
  S.settings = Object.assign({}, base.settings, S.settings || {});
  if (S.settings.welcomed === false && (S.accounts.length || S.transactions.length)) S.settings.welcomed = true;
  S.goals.forEach(g => { if (!g.type) g.type = 'savings'; });
  S.accounts.forEach(a => { a.opening = Number(String(a.opening || 0).replace(/[^\d.-]/g, '')) || 0; });
  S.trips.forEach(t => (t.countries || []).forEach(c => { if (c.budget === undefined) c.budget = 0; }));
}
const buckets = () => S.buckets.filter(b => !b.archived);
const instList = () => { const l = S.institutions.slice(); S.accounts.forEach(a => { if (!a.archived && !l.includes(a.inst)) l.push(a.inst); }); return l; };
function monthsLeft(due) { const t = todayStr(); return Math.max(1, (+due.slice(0, 4) - +t.slice(0, 4)) * 12 + (+due.slice(5, 7) - +t.slice(5, 7))); }
function goalMonthly(g, current) {
  if (g.type === 'sinking' && g.due) return Math.ceil(Math.max(0, g.target - current) / monthsLeft(g.due) / 1000) * 1000;
  return g.monthly || 0;
}
function addBudgetLine(id, amt) {
  const ym = todayStr().slice(0, 7);
  let b = S.budgets.find(x => x.from === ym);
  if (!b) { b = JSON.parse(JSON.stringify(budgetFor(ym))); b.from = ym; S.budgets.push(b); S.budgets.sort((a, c) => a.from.localeCompare(c.from)); }
  b.lines[id] = amt;
}

/* ---------- storage ---------- */
let S;
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { S = JSON.parse(raw); migrate(); return; }
  } catch (e) { /* ignore */ }
  S = seedState();
}
let onSaved = null;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } if (typeof onSaved === 'function') onSaved(); }

/* ---------- lookups ---------- */
const acct = id => S.accounts.find(a => a.id === id);
function defaultAccount() {
  const l = S.settings.lastAccount, a = l && acct(l);
  if (a && !a.archived) return l;
  const f = S.accounts.find(x => x.owner === 'me' && !x.archived && x.type !== 'investment');
  return f ? f.id : '';
}
const cat = id => S.categories.find(c => c.id === id) || S.categories.find(c => c.id === 'unclassified');
const goal = id => S.goals.find(g => g.id === id);
const person = id => (S.people.find(p => p.id === id) || {}).name || id;
const budgetFor = ym => { let b = S.budgets[0]; S.budgets.forEach(x => { if (x.from <= ym && x.from >= b.from) b = x; }); return b; };

/* ---------- ledger ---------- */
function effects(t) {
  const a = t.amount;
  switch (t.type) {
    case 'expense': case 'loan_given': return [[t.account, -a]];
    case 'income': case 'reimbursement': case 'refund': case 'loan_repaid': return [[t.account, a]];
    case 'transfer': case 'savings': case 'investment': return [[t.account, -a], [t.to, a]];
    case 'third_party': return [[t.account, t.direction === 'out' ? -a : a]];
    default: return [];
  }
}
function balance(id, cutoff) {
  const a = acct(id);
  let b = a.opening || 0;
  S.transactions.forEach(t => { if (cutoff && t.date > cutoff) return; effects(t).forEach(([acc, d]) => { if (acc === id) b += d; }); });
  return b;
}
function accStats(id, ym) {
  let received = 0, sent = 0, change = 0;
  S.transactions.forEach(t => effects(t).forEach(([acc, d]) => {
    if (acc !== id) return;
    if (d > 0) received += d; else sent += -d;
    if (!ym || ymOf(t.date) === ym) change += d;
  }));
  return { received, sent, change };
}
function spendEntry(t) {
  if (t.type === 'expense') return { cat: t.trip ? 'travel' : (t.category || 'unclassified'), amt: t.amount };
  if (t.type === 'refund' || t.type === 'reimbursement') {
    const o = t.link && S.transactions.find(x => x.id === t.link);
    return { cat: o ? (o.trip ? 'travel' : (o.category || 'unclassified')) : (t.category || 'unclassified'), amt: -t.amount, nw: o && o.nw };
  }
  return null;
}
const nwOf = (t, c) => t.nw || (c.group === 'Needs' ? 'needs' : c.group === 'Wants' ? 'wants' : null);

function monthStats(ym) {
  const r = { income: 0, spend: 0, byCat: {}, byBucket: {}, saved: {}, needs: 0, wants: 0, family: 0, invest: 0, savings: 0, unclassified: 0, expenses: [] };
  S.transactions.forEach(t => {
    if (ymOf(t.date) !== ym) return;
    if (t.type === 'income') r.income += t.amount;
    const sp = spendEntry(t);
    if (sp) {
      const c = cat(sp.cat);
      r.spend += sp.amt;
      r.byCat[c.id] = (r.byCat[c.id] || 0) + sp.amt;
      if (c.bucket) r.byBucket[c.bucket] = (r.byBucket[c.bucket] || 0) + sp.amt;
      const k = nwOf(t, c) || sp.nw;
      if (k === 'needs') r.needs += sp.amt; else if (k === 'wants') r.wants += sp.amt;
      if (c.group === 'Family & giving') r.family += sp.amt;
      if (c.id === 'unclassified') r.unclassified += 1;
      if (t.type === 'expense') r.expenses.push(t);
    }
    if (t.type === 'savings') {
      const g = goal((acct(t.to) || {}).goal);
      const b = g ? g.bucket : 'recovery';
      r.saved[b] = (r.saved[b] || 0) + t.amount;
      r.savings += t.amount;
    }
    if (t.type === 'investment') { r.saved.invest = (r.saved.invest || 0) + t.amount; r.invest += t.amount; }
  });
  return r;
}
function budgetRows(ym) {
  const b = budgetFor(ym), st = monthStats(ym);
  return buckets().map(k => {
    const planned = b.lines[k.id] || 0;
    const actual = k.kind === 'spend' ? (st.byBucket[k.id] || 0) : (st.saved[k.id] || 0);
    return { ...k, planned, actual, remaining: planned - actual, pct: pct(actual, planned) };
  });
}

function weekStats(ws) {
  const we = addDays(ws, 6), b = budgetFor(ymOf(ws)), w = b.weekly;
  const groups = {}; guideGroups().forEach(g => (groups[g.id] = 0));
  let spent = 0, biggest = null;
  S.transactions.forEach(t => {
    if (t.date < ws || t.date > we) return;
    const sp = spendEntry(t); if (!sp) return;
    const c = cat(sp.cat);
    if (c.bucket !== 'weekly') return;
    spent += sp.amt;
    if (c.wg && c.wg in groups) groups[c.wg] += sp.amt;
    if (t.type === 'expense' && (!biggest || t.amount > biggest.amount)) biggest = t;
  });
  const now = todayStr();
  const elapsed = now > we ? 7 : now < ws ? 0 : daysBetween(ws, now) + 1;
  return { ws, we, allowance: w.amount, guide: Object.fromEntries(guideGroups().map(g => [g.id, w.guide[g.id] || 0])), groups, spent, remaining: w.amount - spent, elapsed, avg: elapsed ? spent / elapsed : 0, biggest, isCurrent: now >= ws && now <= we };
}

function receivable(pid, cutoff) {
  let r = (S.receivablesOpening || {})[pid] || 0;
  S.transactions.forEach(t => {
    if (t.person !== pid || (cutoff && t.date > cutoff)) return;
    if (t.type === 'loan_given') r += t.amount;
    if (t.type === 'loan_repaid') r -= t.amount;
  });
  return r;
}
function heldForOthers(cutoff) {
  let h = 0;
  S.transactions.forEach(t => {
    if (t.type !== 'third_party' || (cutoff && t.date > cutoff)) return;
    const a = acct(t.account);
    if (a && a.owner === 'me') h += t.direction === 'out' ? -t.amount : t.amount;
  });
  return h;
}
function netWorth(cutoff) {
  let banks = 0, invest = 0, thirdParty = 0;
  S.accounts.forEach(a => {
    const b = balance(a.id, cutoff);
    if (a.owner === 'third') thirdParty += b;
    else if (a.type === 'investment') invest += b; else banks += b;
  });
  const held = heldForOthers(cutoff);
  const recv = S.people.reduce((s, p) => s + Math.max(0, receivable(p.id, cutoff)), 0);
  const gold = (S.settings.goldGrams || 0) * (S.settings.goldPrice || 0);
  const liabilities = S.settings.liabilities || 0;
  const assets = banks - held + invest + recv + gold;
  return { banks: banks - held, invest, recv, gold, assets, liabilities, net: assets - liabilities, thirdParty: thirdParty + held, goldMissing: S.settings.goldGrams > 0 && !S.settings.goldPrice };
}
function goalProgress(g) {
  const current = S.accounts.filter(a => a.goal === g.id && a.owner === 'me').reduce((s, a) => s + balance(a.id), 0);
  return { current, pct: g.target ? Math.min(100, pct(current, g.target)) : 0 };
}

/* ---------- suggestions ---------- */
function suggestCategory(text) {
  const q = (text || '').trim().toLowerCase();
  if (q.length < 2) return null;
  const hist = [...S.transactions].reverse().find(t => t.type === 'expense' && t.category && (t.description || '').toLowerCase() === q);
  if (hist) return hist.category;
  for (const [re, id] of CAT_RULES) if (re.test(q)) return id;
  return null;
}
function frequentCategories(n) {
  const cnt = {};
  S.transactions.slice(-200).forEach(t => { if (t.type === 'expense' && t.category) cnt[t.category] = (cnt[t.category] || 0) + 1; });
  const base = ['food', 'coffee', 'transport', 'emoney', 'jajan', 'restaurants', 'shopping', 'mama'];
  const ids = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
  base.forEach(b => { if (!ids.includes(b)) ids.push(b); });
  return ids.filter(id => S.categories.some(c => c.id === id && !c.archived && c.id !== 'unclassified')).slice(0, n).map(cat);
}

/* ---------- csv ---------- */
function toCSV() {
  const rows = [['date', 'type', 'amount', 'description', 'category', 'account', 'to_account', 'needs_wants', 'merchant', 'person', 'tags', 'notes']];
  [...S.transactions].sort((a, b) => a.date.localeCompare(b.date)).forEach(t => {
    rows.push([t.date, t.type, t.amount, t.description, t.category ? cat(t.category).name : '', (acct(t.account) || {}).name || '', t.to ? (acct(t.to) || {}).name : '', t.nw || '', t.merchant || '', t.person ? person(t.person) : '', (t.tags || []).join(' '), t.notes || '']);
  });
  return rows.map(r => r.map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\n');
}

/* ---------- numbers with decimals / currencies ---------- */
function fmtNum(n) {
  if (Number.isInteger(n)) return group(n);
  const [i, d] = Math.abs(n).toFixed(2).split('.');
  return (n < 0 ? '-' : '') + group(+i) + ',' + d;
}
function parseMoney(str, decimals) {
  const s = String(str || '').trim().toLowerCase().replace(/\s/g, '');
  if (decimals && /^\d+([.,]\d{1,2})?$/.test(s)) return parseFloat(s.replace(',', '.')) || 0;
  return parseAmt(s);
}
function parseRate(str) {
  const s = String(str == null ? '' : str).trim().replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return parseInt(s.replace(/\./g, ''), 10);
  return parseFloat(s.replace(',', '.')) || 0;
}

/* ---------- trips ---------- */
const TRIP_PRESETS = [{ name: 'Hong Kong', cur: 'HKD' }, { name: 'Singapore', cur: 'SGD' }, { name: 'Macau', cur: 'MOP' }, { name: 'Japan', cur: 'JPY' }, { name: 'Malaysia', cur: 'MYR' }, { name: 'Thailand', cur: 'THB' }];
function tripBudget(tr) { return tr.budget || (tr.countries || []).reduce((s, c) => s + Math.round((c.budget || 0) * (c.rate || 0)), 0); }
function tripStatus(t) { const n = todayStr(); if (t.closed) return 'closed'; if (t.finished) return 'ended'; if (n < t.start) return 'upcoming'; if (n <= t.end) return 'active'; return 'ended'; }
function tripStats(tr) {
  const ex = S.transactions.filter(t => t.trip === tr.id && t.type === 'expense');
  const ids = new Set(ex.map(t => t.id));
  const refunds = S.transactions.filter(t => (t.type === 'refund' || t.type === 'reimbursement') && ids.has(t.link));
  const spent = ex.reduce((s, t) => s + t.amount, 0) - refunds.reduce((s, t) => s + t.amount, 0);
  const byCountry = {}, byCat = {}, byDay = {};
  ex.forEach(t => {
    const k = t.country || 'Rupiah';
    const c = byCountry[k] || (byCountry[k] = { idr: 0, foreign: 0, cur: t.cur || 'IDR' });
    c.idr += t.amount; if (t.foreign) c.foreign += t.foreign;
    const cid = t.category || 'unclassified'; byCat[cid] = (byCat[cid] || 0) + t.amount;
    byDay[t.date] = (byDay[t.date] || 0) + t.amount;
  });
  const days = Math.max(1, daysBetween(tr.start, tr.end) + 1), now = todayStr();
  const elapsed = now < tr.start ? 0 : Math.min(days, daysBetween(tr.start, now) + 1);
  const biggestDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || null;
  return { ex, spent, count: ex.length, byCountry, byCat, byDay, days, elapsed, avg: elapsed ? spent / elapsed : 0, plan: tripBudget(tr) ? tripBudget(tr) / days : 0, left: tripBudget(tr) - spent, today: byDay[now] || 0, top: [...ex].sort((a, b) => b.amount - a.amount).slice(0, 5), biggestDay };
}
const tripLeftover = tr => (tr.fund && acct(tr.fund) ? Math.max(0, balance(tr.fund)) : Math.max(0, tripBudget(tr) - tripStats(tr).spent));
function tripDefaults(tr) {
  const c = tr.countries[0] || {};
  return { trip: tr.id, country: c.id || '', rate: c.rate ? String(c.rate) : '', account: tr.fund && acct(tr.fund) && !acct(tr.fund).archived ? tr.fund : defaultAccount() };
}
function convDraft(D) {
  const tr = D.type === 'expense' && D.trip ? S.trips.find(x => x.id === D.trip) : null;
  if (!tr) return { idr: parseAmt(D.amount) };
  const c = tr.countries.find(x => x.id === D.country);
  if (!c) return { idr: parseAmt(D.amount), tr };
  const foreign = parseMoney(D.amount, true), rate = parseRate(D.rate);
  return { idr: Math.round(foreign * rate), foreign, rate, c, tr };
}

/* ---------- monthly report ---------- */
const lastDay = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
function reportData(ym) {
  const st = monthStats(ym), prev = monthStats(addMonths(ym, -1)), now = todayStr(), cur = ym === now.slice(0, 7);
  const start = ym + '-01', end = ym + '-' + String(lastDay(ym)).padStart(2, '0'), cutoff = cur ? now : end;
  const daily = {};
  S.transactions.forEach(t => { if (ymOf(t.date) !== ym) return; const sp = spendEntry(t); if (sp) daily[t.date] = (daily[t.date] || 0) + sp.amt; });
  const rows = budgetRows(ym), done = !cur && ym < now.slice(0, 7);
  const nwStart = netWorth(addDays(start, -1)).net, nwEnd = netWorth(cutoff).net;
  const goals = S.goals.filter(g => !g.archived).map(g => {
    const contrib = S.transactions.filter(t => t.type === 'savings' && ymOf(t.date) === ym && (acct(t.to) || {}).goal === g.id).reduce((s, t) => s + t.amount, 0);
    return { g, current: goalProgress(g).current, contrib };
  });
  let weeksOver = 0, weeksTotal = 0;
  for (let ws = weekStart(start); ws <= cutoff; ws = addDays(ws, 7)) {
    if (addDays(ws, 6) < start) continue;
    weeksTotal++; const w = weekStats(ws); if (w.spent > w.allowance) weeksOver++;
  }
  const amts = st.expenses.map(t => t.amount).sort((a, b) => a - b), median = amts.length ? amts[Math.floor(amts.length / 2)] : 0;
  const unusual = st.expenses.filter(t => !t.trip && cat(t.category).bucket !== 'mama' && t.amount >= Math.max(500000, median * 4)).sort((a, b) => b.amount - a.amount).slice(0, 5);
  const spikes = Object.keys(st.byCat).map(id => ({ id, now: st.byCat[id], was: prev.byCat[id] || 0 })).filter(x => x.now - x.was >= 150000 && (x.was === 0 || x.now / x.was >= 1.5)).sort((a, b) => (b.now - b.was) - (a.now - a.was)).slice(0, 4);
  const saved = st.savings + st.invest, rate = st.income ? Math.round((saved / st.income) * 100) : null;
  const R = { ym, st, prev, rows, done, cur, daily, days: lastDay(ym), nwStart, nwEnd, goals, weeksOver, weeksTotal, unusual, spikes, saved, rate, median };
  R.advice = buildAdvice(R);
  return R;
}
function buildAdvice(R) {
  const out = [], good = t => out.push({ tone: 'good', text: t }), note = t => out.push({ tone: 'note', text: t });
  const { st, rows, ym } = R;
  if (!st.spend && !st.income && !R.saved) return [{ tone: 'note', text: 'Nothing logged for this month yet. Log a few transactions and this section fills in.' }];
  const over = rows.filter(r => r.kind === 'spend' && r.actual > r.planned), prevRows = budgetRows(addMonths(ym, -1));
  over.forEach(r => {
    const p = prevRows.find(x => x.id === r.id);
    if (p && p.actual > p.planned) note(`${r.name} has run over two months in a row (${rp(r.actual)} against ${rp(r.planned)}). It may be more realistic to raise this line to about ${rp(Math.ceil((r.actual + p.actual) / 2 / 10000) * 10000)} and take the difference from a line with room.`);
    else note(`${r.name} ran ${rp(r.actual - r.planned)} over its ${rp(r.planned)} plan. One month is normal. If it repeats, adjust the line rather than squeeze yourself.`);
  });
  if (!over.length) good('Every spending line stayed within its plan. Steady.');
  if (R.done) {
    const under = rows.filter(r => r.kind === 'save' && r.planned && r.actual < r.planned);
    under.forEach(r => note(`${r.name}: ${rp(r.actual)} of ${rp(r.planned)} was set aside. Adding ${rp(r.planned - r.actual)} next month would catch you up.`));
    if (!under.length && rows.some(r => r.kind === 'save' && r.planned)) good('All your saving lines were fully funded.');
  }
  if (R.weeksTotal) { if (R.weeksOver) note(`${R.weeksOver} of ${R.weeksTotal} weeks went past the weekly allowance. If that keeps happening, a slightly higher allowance may be more sustainable than a stricter one.`); else good('You stayed within the weekly allowance every week.'); }
  if (R.spikes[0]) note(`${cat(R.spikes[0].id).name} rose by ${rp(R.spikes[0].now - R.spikes[0].was)} compared with last month. Worth a quick look to see if it was a one-off.`);
  if (st.unclassified) note(`${st.unclassified} transaction${st.unclassified > 1 ? 's are' : ' is'} still Unclassified. Sorting them keeps this report accurate.`);
  if (R.rate !== null) { if (R.rate >= 20) good(`You set aside ${R.rate}% of your income.`); else if (R.done) note(`You set aside ${R.rate}% of your income. Around 20% is a common aim, but a rate you can keep up matters more.`); }
  const ef = S.goals.find(g => g.id === 'ef' && !g.archived);
  if (ef && ef.target) { const p = goalProgress(ef); if (p.current >= ef.target) good('Your emergency fund has reached its target.'); else if (ef.monthly) note(`Emergency fund: ${rp(p.current)} of ${rp(ef.target)}. At ${rp(ef.monthly)} a month you would reach the target in about ${Math.ceil((ef.target - p.current) / ef.monthly)} months.`); }
  return out;
}
function reportText(R) {
  const { st } = R, L = [`Monthly report: ${ymLabel(R.ym)}`, ''];
  L.push(`Income: ${rp(st.income)}`, `Spending: ${rp(st.spend)}`, `Savings contributions: ${rp(st.savings)}`, `Investment contributions: ${rp(st.invest)}`, `Family spending: ${rp(st.family)}`, `Needs / wants: ${rp(st.needs)} / ${rp(st.wants)}`, `Net worth: ${rp(R.nwStart)} to ${rp(R.nwEnd)} (${R.nwEnd - R.nwStart >= 0 ? '+' : '-'}${rp(Math.abs(R.nwEnd - R.nwStart))})`, '', 'Budget vs actual');
  R.rows.forEach(r => L.push(`- ${r.name}: ${rp(r.actual)} of ${rp(r.planned)} (${r.pct}%)`));
  L.push('', 'Goals'); R.goals.forEach(x => L.push(`- ${x.g.name}: ${rp(x.current)}${x.g.target ? ' of ' + rp(x.g.target) : ''}, set aside this month ${rp(x.contrib)}`));
  L.push('', 'Notes'); R.advice.forEach(a => L.push('- ' + a.text));
  return L.join('\n');
}
