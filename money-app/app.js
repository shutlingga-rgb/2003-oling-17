'use strict';
/* ---------- UI state ---------- */
const U = {
  tab: 'home', more: null, month: todayStr().slice(0, 7), sheet: null, draft: null, bdraft: null, adraft: null,
  filters: { q: '', type: '', acct: '', cat: '', nw: '' }, budgetTab: 'month', week: weekStart(todayStr()), detail: null,
  open: {}, gdraft: null, dialog: null, trip: null, tdraft: null, cdraft: null, catSel: null, showFilters: false, rdraft: null, pdraft: null, wname: '', persisted: false,
};
const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pie: '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M16 13h2M3 10h18"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2L17.5 7M10 11v5.5M14 11v5.5"/>',
  select: '<path d="M3.5 6.2l1.4 1.4 2.4-2.6M3.5 12.2l1.4 1.4 2.4-2.6M3.5 18.2l1.4 1.4 2.4-2.6M11 6.5h9.5M11 12.5h9.5M11 18.5h9.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
  edit: '<path d="M4 20h4L19.5 8.5l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
};
const svg = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const $ = s => document.querySelector(s);
const calm = () => S.settings.calm !== false;

/* ---------- small components ---------- */
const barCls = p => (p > 100 ? 'bad' : p >= 85 ? 'warn' : '');
const bar = (p, cls) => `<div class="bar ${cls == null ? barCls(p) : cls}"><i style="width:${Math.min(100, Math.max(0, p))}%"></i></div>`;
const stat = (l, v, sub) => `<div class="card stat"><div class="lbl">${l}</div><div class="val">${v}</div>${sub ? `<div class="muted">${sub}</div>` : ''}</div>`;
const PLANE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor;stroke:none"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>';
const monthNav = plane => `<div class="navgroup">${plane ? `<button class="icon-btn travel-btn" data-act="open-travel" aria-label="Travel">${PLANE}</button>` : ''}<div class="monthnav"><button class="icon-btn" data-act="month" data-n="-1" aria-label="Previous month">${svg('back')}</button><b>${ymLabel(U.month)}</b><button class="icon-btn" data-act="month" data-n="1" aria-label="Next month">${svg('chev')}</button></div></div>`;

function acctOptions(sel, filter, blank) {
  let out = blank ? `<option value="">${blank}</option>` : '';
  [...new Set([...instList(), ...(sel && acct(sel) ? [acct(sel).inst] : [])])].forEach(inst => {
    const list = S.accounts.filter(a => a.inst === inst && (!a.archived || a.id === sel) && (!filter || filter(a)));
    if (!list.length) return;
    out += `<optgroup label="${esc(inst)}">` + list.map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.name)}${a.owner === 'third' ? ' (not mine)' : ''}</option>`).join('') + '</optgroup>';
  });
  return out;
}
function catOptions(sel, blank) {
  const groups = [...new Set(S.categories.filter(c => !c.archived || c.id === sel).map(c => c.group))];
  return (blank ? `<option value="">${blank}</option>` : '') + groups.map(g => `<optgroup label="${esc(g)}">` + S.categories.filter(c => c.group === g && (!c.archived || c.id === sel)).map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('') + '</optgroup>').join('');
}

function txRow(t) {
  const c = t.category ? cat(t.category) : null;
  const from = (acct(t.account) || {}).name || '?', to = t.to ? (acct(t.to) || {}).name : '';
  let sub, sign = '-', cls = 'out';
  switch (t.type) {
    case 'expense': sub = `${t.foreign ? esc(t.cur) + ' ' + fmtNum(t.foreign) + ' · ' : ''}${c ? esc(c.name) : 'Unclassified'} · ${esc(from)}${t.trip ? ' · ' + esc((S.trips.find(x => x.id === t.trip) || { name: 'Trip' }).name) : ''}`; break;
    case 'income': sub = `${esc(t.incomeKind || 'Income')} · ${esc(from)}`; sign = '+'; cls = 'in'; break;
    case 'transfer': case 'savings': case 'investment': sub = `${typeLabel(t.type)}: ${esc(from)} → ${esc(to)}`; sign = ''; cls = 'neutral'; break;
    case 'reimbursement': case 'refund': sub = `${typeLabel(t.type)} · ${c ? esc(c.name) : ''} · ${esc(from)}`; sign = '+'; cls = 'in'; break;
    case 'loan_given': sub = `Lent to ${esc(person(t.person))} · ${esc(from)}`; break;
    case 'loan_repaid': sub = `Repaid by ${esc(person(t.person))} · ${esc(from)}`; sign = '+'; cls = 'in'; break;
    case 'third_party': sub = `${esc(person(t.person))}'s money (${t.direction === 'out' ? 'paid out' : 'received'}) · ${esc(from)}`; sign = t.direction === 'out' ? '-' : '+'; cls = 'neutral'; break;
    default: sub = '';
  }
  return `<div class="item" data-act="edit-tx" data-id="${t.id}"><div class="main"><div class="t">${esc(t.description || typeLabel(t.type))}</div><div class="s">${sub}</div></div><div class="amt ${cls}">${sign}${rp(t.amount)}</div></div>`;
}

/* ---------- alerts ---------- */
function alerts() {
  const out = [], dis = S.settings.dismissed || {};
  const mine = S.accounts.filter(a => a.owner === 'me' && !a.archived);
  if (!mine.length) out.push(`<div class="alert"><div>Add your first bank or account to get started.</div><button class="btn small pink" data-act="tab" data-tab="accounts">Add</button></div>`);
  else if (mine.every(a => !a.opening) && S.transactions.length === 0) out.push(`<div class="alert"><div>Set your opening balances so your totals start right.</div><button class="btn small pink" data-act="tab" data-tab="accounts">Open</button></div>`);
  const dueM = exportDueMonth();
  if (dueM && +todayStr().slice(8, 10) > 7) out.push(`<div class="alert bad"><div>${ymLabel(dueM)} has not been exported yet.</div><button class="btn small" data-act="export-json">Export now</button></div>`);
  const wk = weekStats(weekStart(todayStr())), wp = pct(wk.spent, wk.allowance);
  if (wp >= 90) out.push(`<div class="alert bad"><div>Weekly allowance is at ${wp}%. ${rp(Math.max(0, wk.remaining))} left until ${weekdayName(addDays(wk.ws, 6))}.</div></div>`);
  else if (wp >= 75) out.push(`<div class="alert warn"><div>Weekly allowance is at ${wp}%. ${rp(wk.remaining)} left.</div></div>`);
  const rows = budgetRows(todayStr().slice(0, 7)).filter(r => r.kind === 'spend' && r.id !== 'weekly' && r.planned > 0 && r.actual > r.planned);
  rows.forEach(r => out.push(`<div class="alert warn"><div>${r.name} is over budget by ${rp(r.actual - r.planned)} this month.</div></div>`));
  const unc = S.transactions.filter(t => t.type === 'expense' && (!t.category || t.category === 'unclassified')).length;
  if (unc) out.push(`<div class="alert"><div>${unc} unclassified transaction${unc > 1 ? 's' : ''} to review.</div><button class="btn small pink" data-act="show-unclassified">Review</button></div>`);
  const ef = acct('ef');
  if (ef && S.settings.efFloor && balance('ef') < S.settings.efFloor && !dis.ef) out.push(`<div class="alert bad"><div>Emergency fund is below ${rp(S.settings.efFloor)}.</div></div>`);
  const list = (extraAlerts() + out.join('')).split(/(?=<div class="alert)/).filter(Boolean);
  const rank = h => (h.includes('alert bad') ? 0 : h.includes('alert warn') ? 1 : 2);
  list.sort((a, b) => rank(a) - rank(b));
  const keep = calm() ? 1 : 3;
  if (list.length <= keep) return list.join('');
  return (U.alertsAll ? list : list.slice(0, keep)).join('') + `<button class="link" style="margin:-2px 0 8px" data-act="alerts-more">${U.alertsAll ? 'Show fewer' : 'Show ' + (list.length - keep) + ' more'}</button>`;
}

/* ---------- Home ---------- */
const show = id => (S.settings.home || {})[id] !== false;
const HOME_SECTIONS = [['trips', 'Trips'], ['net', 'Net worth'], ['stats', 'Income, spent, budget left'], ['week', 'Weekly allowance'], ['budget', 'Budget overview'], ['cats', 'Where it went'], ['trend', 'Weekly spending trend'], ['top', 'Top expenses and changes'], ['accts', 'Account totals']];
function viewHome() {
  const ym = U.month, curYm = todayStr().slice(0, 7), isCur = ym === curYm, isPast = ym < curYm;
  const cutoff = isPast ? `${ym}-${String(lastDay(ym)).padStart(2, '0')}` : undefined, refDay = isPast ? cutoff : todayStr();
  const st = monthStats(ym), rows = budgetRows(ym), nw = netWorth(cutoff);
  const wk = weekStats(weekStart(todayStr())), wp = pct(wk.spent, wk.allowance);
  const plannedSpend = rows.filter(r => r.kind === 'spend').reduce((s, r) => s + r.planned, 0);
  const actualSpend = rows.filter(r => r.kind === 'spend').reduce((s, r) => s + r.actual, 0);
  const ns = st.needs + st.wants || 1;
  const topCats = Object.entries(st.byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const topMax = topCats.length ? topCats[0][1] : 1;
  const trend = [];
  for (let i = 5; i >= 0; i--) trend.push(weekStats(addDays(weekStart(refDay), -7 * i)));
  const allowRef = isCur ? wk.allowance : (budgetFor(ym).weekly.amount || 0);
  const tmax = Math.max(1, ...trend.map(w => Math.max(w.spent, 0)), allowRef);
  const top5 = [...st.expenses].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const prev = monthStats(addMonths(ym, -1));
  const changes = Object.keys({ ...st.byCat, ...prev.byCat }).map(id => ({ id, d: (st.byCat[id] || 0) - (prev.byCat[id] || 0) })).filter(x => Math.abs(x.d) > 0).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 4);
  const daysLeft = Math.max(1, 7 - Math.max(0, daysBetween(wk.ws, todayStr())));
  const safe = Math.max(0, wk.remaining) / daysLeft;
  let h = `<div class="top"><div><div class="muted" id="greet" style="font-size:13px">${greetLine()}</div><h1>Hi, ${esc(S.settings.name || 'there')}</h1></div>${monthNav(true)}</div>${isCur ? alerts() : ''}`;
  if (show('trips')) h += isCur ? tripHomeCards() : tripMonthRows(ym);
  if (show('net')) h += `
  <div class="card choc" data-act="goto-more" data-v="assets" style="cursor:pointer">
    <div class="row"><span class="muted">Net worth${isPast ? ' at the end of ' + ymLabel(ym) : ''} ${nw.goldMissing ? '(gold price not set)' : ''}</span><span style="color:rgba(255,255,255,.6)">${svg('chev')}</span></div>
    <div class="big">${rp(nw.net)}</div>
    <div class="row top-gap muted"><span>Assets ${rp(nw.assets)}</span><span>Liabilities ${rp(nw.liabilities)}</span></div>
    <div class="muted" style="margin-top:4px">Excludes ${rp(nw.thirdParty)} held for others. Tap to see everything.</div>
  </div>`;
  if (show('stats')) h += `<div class="grid3">${stat('Income', rp(st.income))}${stat('Spent', rp(st.spend))}${stat('Budget left', rp(plannedSpend - actualSpend))}</div>`;
  if (show('week')) h += !isCur ? monthWeeklyCard(ym, st) : !wk.allowance ? `<div class="card"><b>Weekly allowance</b><div class="muted" style="margin-top:4px">Set it up and this card shows what is safe to spend today.</div><button class="link" data-act="goto-more" data-v="weekly">Set it up</button></div>` : `
  <div class="card">
    <div class="row"><b>This week's allowance</b><span class="pill ${wp > 100 ? 'bad' : wp >= 75 ? 'warn' : 'ok'}">${wp}% used</span></div>
    <div class="row top-gap"><div><div class="big" style="font-size:24px${wk.remaining < 0 ? ';color:var(--bad)' : ''}">${rp(Math.abs(wk.remaining))}</div><div class="muted">${wk.remaining < 0 ? 'over your ' + rp(wk.allowance) + ' allowance' : 'left of ' + rp(wk.allowance)}</div></div><div style="text-align:right"><div class="muted">Safe to spend today</div><b>${rp(safe)}</b></div></div>
    ${bar(wp)}
    <div class="row top-gap muted"><span>Spent ${rp(wk.spent)} · avg ${rp(wk.avg)}/day</span><button class="link" data-act="goto-week">Details</button></div>
  </div>`;
  if (show('budget')) h += `
  <h2>Budget ${ymLabel(ym)} <button class="link" data-act="tab" data-tab="budget">All</button></h2>
  <div class="card">${rows.map(r => `<div style="margin-bottom:10px"><div class="row"><span>${esc(r.name)}</span><span class="muted">${rpShort(r.actual)} / ${rpShort(r.planned)}</span></div>${bar(r.pct, r.kind === 'save' ? 'ok' : undefined)}</div>`).join('')}</div>`;
  if (show('cats')) h += `
  <h2>Where it went</h2>
  <div class="card">
    ${topCats.length ? topCats.map(([id, v]) => `<div style="margin-bottom:9px"><div class="row"><span>${esc(cat(id).name)}</span><b>${rp(v)}</b></div>${bar((v / topMax) * 100, '')}</div>`).join('') : '<div class="empty">No spending logged in this month yet.</div>'}
    ${st.needs + st.wants > 0 ? `<div class="muted" style="margin-top:6px">Needs vs wants</div><div class="split"><i style="width:${pct(st.needs, ns)}%;background:var(--choc2)"></i><i style="width:${pct(st.wants, ns)}%;background:var(--pink)"></i></div><div class="legend"><span><b style="background:var(--choc2)"></b>Needs ${rp(st.needs)}</span><span><b style="background:var(--pink)"></b>Wants ${rp(st.wants)}</span></div>` : ''}
  </div>`;
  if (show('trend')) h += `
  <div class="card"><b>Weekly spending</b> <span class="muted">(6 weeks to ${shortDate(refDay)}, allowance ${rpShort(allowRef)})</span>
    <div class="trend">${trend.map((w, i) => `<div><span>${rpShort(w.spent)}</span><i class="${i === 5 ? 'cur' : ''}" style="height:${Math.max(2, (Math.max(w.spent, 0) / tmax) * 62)}px"></i><span>${shortDate(w.ws)}</span></div>`).join('')}</div>
  </div>`;
  if (show('top')) h += `
  <div class="grid2">
    <div class="card"><b>Top expenses</b><table class="mini">${top5.length ? top5.map(t => `<tr><td>${esc(t.description || cat(t.category).name)}</td><td>${rp(t.amount)}</td></tr>`).join('') : '<tr><td class="muted">None yet</td><td></td></tr>'}</table></div>
    <div class="card"><b>Vs last month</b><table class="mini">${changes.length ? changes.map(x => `<tr><td>${esc(cat(x.id).name)}</td><td style="color:${x.d > 0 ? 'var(--bad)' : 'var(--ok)'}">${x.d > 0 ? '+' : '-'}${rpShort(Math.abs(x.d))}</td></tr>`).join('') : '<tr><td class="muted">No changes yet</td><td></td></tr>'}</table></div>
  </div>`;
  if (show('accts')) h += `
  <h2>Accounts <button class="link" data-act="tab" data-tab="accounts">All</button></h2>
  <div class="card list">${instTotals(cutoff).map(i => `<div class="item" data-act="tab" data-tab="accounts"><div class="main"><div class="t">${esc(i.inst)}</div></div><div class="amt">${rp(i.total)}</div></div>`).join('')}</div>`;
  return h;
}
function instTotals(cutoff) {
  return instList().filter(i => S.accounts.some(a => a.inst === i && a.owner === 'me' && a.type !== 'investment' && !a.archived))
    .map(inst => ({ inst, total: S.accounts.filter(a => a.inst === inst && a.owner === 'me').reduce((s, a) => s + balance(a.id, cutoff), 0) }));
}
function monthWeeklyCard(ym, st) {
  const b = budgetFor(ym), plan = b.lines.weekly || 0, spent = st.byBucket.weekly || 0, p = pct(spent, plan);
  if (!plan && !spent) return `<div class="card"><b>Weekly allowance in ${esc(ymLabel(ym))}</b><div class="muted" style="margin-top:4px">No allowance was set and nothing was spent from it.</div></div>`;
  return `<div class="card">
    <div class="row"><b>Weekly allowance in ${esc(ymLabel(ym))}</b>${plan ? `<span class="pill ${p > 100 ? 'bad' : p >= 75 ? 'warn' : 'ok'}">${p}% used</span>` : ''}</div>
    <div class="row top-gap"><div><div class="big" style="font-size:24px">${rp(spent)}</div><div class="muted">${plan ? 'spent of ' + rp(plan) : 'spent, no allowance set'}</div></div>${plan ? `<div style="text-align:right"><div class="muted">${plan - spent >= 0 ? 'Left over' : 'Over by'}</div><b>${rp(Math.abs(plan - spent))}</b></div>` : ''}</div>
    ${plan ? bar(p) : ''}
  </div>`;
}
function tripMonthRows(ym) {
  const first = ym + '-01', last = ym + '-' + String(lastDay(ym)).padStart(2, '0');
  const list = S.trips.filter(t => t.start <= last && t.end >= first);
  if (!list.length) return '';
  return list.map(tr => { const st = tripStats(tr); return `<div class="card" data-act="open-trip" data-id="${tr.id}" style="cursor:pointer"><div class="row"><b>${esc(tr.name)}</b>${tripPill(tripStatus(tr))}</div><div class="muted">${tripDates(tr)}</div><div class="row top-gap"><span class="muted">${st.count} purchase${st.count === 1 ? '' : 's'}</span><b>${rp(st.spent)} spent</b></div></div>`; }).join('');
}

/* ---------- Transactions ---------- */
function filteredTx() {
  const f = U.filters, q = f.q.trim().toLowerCase();
  return S.transactions.filter(t => {
    if (ymOf(t.date) !== U.month) return false;
    if (f.type && t.type !== f.type) return false;
    if (f.acct && t.account !== f.acct && t.to !== f.acct) return false;
    if (f.cat && t.category !== f.cat) return false;
    if (f.nw) { const c = t.category ? cat(t.category) : null; if (!c || nwOf(t, c) !== f.nw) return false; }
    if (q && !((t.description || '') + ' ' + (t.merchant || '') + ' ' + (t.notes || '') + ' ' + (t.tags || []).join(' ')).toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}
function txListHTML() {
  const list = filteredTx();
  if (!list.length) return '<div class="empty">No transactions match.<br>Tap + to add one.</div>';
  let out = '', day = '';
  list.forEach(t => { if (t.date !== day) { if (day) out += '</div>'; day = t.date; out += `<div class="dayhead">${dateLabel(day)}</div><div class="card list" style="padding:2px 14px">`; } out += txRow(t); });
  return out + '</div>';
}
function viewTx() {
  const f = U.filters, nAct = ['type', 'acct', 'cat', 'nw'].filter(k => f[k]).length, open = U.showFilters || nAct > 0;
  return `
  <div class="top"><h1>Activity</h1>${monthNav()}</div>
  <div class="searchrow"><input class="inp search" id="q" placeholder="Search" value="${esc(f.q)}"><button class="icon-btn filterbtn ${open ? 'on' : ''}" data-act="toggle-filters" aria-label="Filters">${svg('filter')}${nAct ? `<i class="badge">${nAct}</i>` : ''}</button></div>
  ${open ? `<div class="grid2" style="margin-top:10px">
    <select class="inp" data-filter="type"><option value="">All types</option>${TYPES.map(t => `<option value="${t.id}" ${f.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}</select>
    <select class="inp" data-filter="acct">${acctOptions(f.acct, null, 'All accounts')}</select>
    <select class="inp" data-filter="cat">${catOptions(f.cat, 'All categories')}</select>
    <select class="inp" data-filter="nw"><option value="">Needs and wants</option><option value="needs" ${f.nw === 'needs' ? 'selected' : ''}>Needs</option><option value="wants" ${f.nw === 'wants' ? 'selected' : ''}>Wants</option></select>
  </div>` : ''}
  <div class="row top-gap" style="margin:12px 2px 0"><span class="muted" id="txcount">${filteredTx().length} transactions</span><span>${nAct || f.q ? '<button class="link" data-act="clear-filters">Clear</button> &nbsp; ' : ''}<button class="link" data-act="export-csv">Export CSV</button></span></div>
  <div id="txlist">${txListHTML()}</div>`;
}

/* ---------- Budget ---------- */
function viewBudget() {
  const seg = `<div class="seg"><button class="${U.budgetTab === 'month' ? 'on' : ''}" data-act="btab" data-v="month">Monthly</button><button class="${U.budgetTab === 'week' ? 'on' : ''}" data-act="btab" data-v="week">Weekly allowance</button></div>`;
  return U.budgetTab === 'month' ? budgetMonth(seg) : budgetWeek(seg);
}
function budgetMonth(seg) {
  const ym = U.month, b = budgetFor(ym), rows = budgetRows(ym);
  const planned = rows.reduce((s, r) => s + r.planned, 0), actual = rows.reduce((s, r) => s + r.actual, 0);
  const st = monthStats(ym);
  const none = Object.entries(st.byCat).filter(([id, v]) => v > 0 && !cat(id).bucket);
  return `
  <div class="top"><h1>Budget</h1>${monthNav()}</div>${seg}
  <div class="card choc"><div class="muted">Salary plan ${ymLabel(ym)}</div><div class="big">${rp(b.salary)}</div>
    <div class="row top-gap muted"><span>Planned ${rp(planned)}</span><span>${planned === b.salary ? 'Fully allocated' : (planned < b.salary ? rp(b.salary - planned) + ' unallocated' : rp(planned - b.salary) + ' over salary')}</span></div></div>
  ${rows.map(r => {
    const over = r.kind === 'spend' && r.actual > r.planned;
    return `<div class="card"><div class="row"><b>${r.name}</b><span class="pill ${over ? 'bad' : r.pct >= 85 && r.kind === 'spend' ? 'warn' : r.kind === 'save' ? '' : 'ok'}">${r.pct}%${r.kind === 'save' ? ' saved' : ' used'}</span></div>
    ${bar(r.pct, r.kind === 'save' ? 'ok' : undefined)}
    <div class="grid3 top-gap"><div class="stat"><div class="lbl">Planned</div><div class="val" style="font-size:14px">${rp(r.planned)}</div></div><div class="stat"><div class="lbl">${r.kind === 'save' ? 'Contributed' : 'Actual'}</div><div class="val" style="font-size:14px">${rp(r.actual)}</div></div><div class="stat"><div class="lbl">${r.kind === 'save' ? 'To go' : 'Remaining'}</div><div class="val" style="font-size:14px;color:${r.remaining < 0 ? 'var(--bad)' : 'inherit'}">${rp(r.remaining)}</div></div></div></div>`;
  }).join('')}
  <div class="card"><div class="row"><b>Monthly variance</b><b>${rp(planned - actual)}</b></div><div class="muted">Planned ${rp(planned)} minus actual ${rp(actual)} across all lines.</div></div>
  ${none.length ? `<div class="card"><b>Spending outside budget lines</b><div class="muted" style="margin-bottom:4px">Travel spending is funded from your travel pockets. Unclassified needs review.</div><table class="mini">${none.map(([id, v]) => `<tr><td>${esc(cat(id).name)}</td><td>${rp(v)}</td></tr>`).join('')}</table></div>` : ''}
  <button class="btn block" data-act="edit-budget">Edit salary and allocations</button>
  <div class="hint" style="text-align:center">Changes apply from the month you choose. Past months keep their old budget.</div>`;
}
function budgetWeek(seg) {
  const ws = U.week, w = weekStats(ws), pw = weekStats(addDays(ws, -7));
  const wp = pct(w.spent, w.allowance);
  const topG = guideGroups().slice().sort((a, b) => w.groups[b.id] - w.groups[a.id])[0];
  const summary = w.spent <= 0 ? 'No allowance spending logged for this week yet.' : `You spent ${rp(w.spent)} this week, ${w.remaining >= 0 ? 'leaving ' + rp(w.remaining) : 'which is ' + rp(-w.remaining) + ' over the allowance'}. Your biggest group was ${topG.name.toLowerCase()}. ${w.remaining >= 0 ? 'You stayed within your weekly allowance.' : 'No stress: adjust next week or cover it from the buffer.'}`;
  const diff = w.spent - pw.spent;
  return `
  <div class="top"><h1>Budget</h1><div class="monthnav"><button class="icon-btn" data-act="week" data-n="-1" aria-label="Previous week">${svg('back')}</button><b style="min-width:120px;text-align:center">${shortDate(w.ws)} – ${shortDate(w.we)}</b><button class="icon-btn" data-act="week" data-n="1" aria-label="Next week">${svg('chev')}</button></div></div>${seg}
  <div class="card choc"><div class="muted">${w.remaining < 0 ? 'Over the allowance by' : 'Remaining allowance'}</div><div class="big">${rp(Math.abs(w.remaining))}</div>${bar(wp)}
    <div class="row top-gap muted"><span>Start ${rp(w.allowance)}</span><span>Spent ${rp(w.spent)}</span></div></div>
  <div class="grid2">${stat('Daily average', rp(w.avg), w.elapsed + ' of 7 days')}${stat('Vs previous week', (diff > 0 ? '+' : diff < 0 ? '-' : '') + rp(Math.abs(diff)), 'Last week ' + rp(pw.spent))}</div>
  <h2>By category guide</h2>
  <div class="card">${guideGroups().map(g => { const v = w.groups[g.id], gd = w.guide[g.id], p = pct(v, gd); return `<div style="margin-bottom:10px"><div class="row"><span>${g.name}</span><span class="muted">${rpShort(v)} / ${rpShort(gd)}</span></div>${bar(p, p > 100 ? 'warn' : '')}</div>`; }).join('')}${w.spent - Object.values(w.groups).reduce((a, b) => a + b, 0) > 0 ? `<div style="margin-bottom:10px"><div class="row"><span>Other (no group)</span><span class="muted">${rpShort(w.spent - Object.values(w.groups).reduce((a, b) => a + b, 0))}</span></div></div>` : ''}<div class="hint">Guides are flexible, not hard limits.</div></div>
  <div class="card"><b>Weekly check-in</b><p style="margin:6px 0">${summary}</p>${w.biggest ? `<div class="muted">Largest expense: ${esc(w.biggest.description || cat(w.biggest.category).name)} (${rp(w.biggest.amount)})</div>` : ''}</div>
  ${w.remaining > 0 ? `<button class="btn pink block" data-act="move-unused" data-ws="${ws}">Move unused ${rp(w.remaining)} to cash buffer</button><div class="hint" style="text-align:center">Unused allowance is never added to next week's spending money.</div>` : ''}`;
}

/* ---------- Accounts ---------- */
function acctRow(a) {
  const s = accStats(a.id, U.month);
  return `<div class="item" data-act="acct-detail" data-id="${a.id}"><div class="main"><div class="t">${esc(a.name)} ${a.owner === 'third' ? '<span class="pill gray">not mine</span>' : a.type === 'pocket' ? '<span class="pill">pocket</span>' : ''}</div><div class="s">${ymLabel(U.month)} ${s.change >= 0 ? '+' : '−'}${rpShort(Math.abs(s.change))}</div></div><div class="amt">${rp(balance(a.id))}</div><button class="icon-btn dots" data-act="acct-menu" data-id="${a.id}" aria-label="Options for ${esc(a.name)}">${svg('more')}</button></div>`;
}
function viewAccounts() {
  const nw = netWorth();
  let out = `<div class="top"><h1>Accounts</h1><div class="row" style="gap:6px"><button class="btn small ghost" data-act="new-inst">+ Bank</button><button class="btn small" data-act="new-account">+ Account</button></div></div>
  <div class="card choc"><div class="muted">Your bank balances</div><div class="big">${rp(nw.banks)}</div><div class="muted">Excludes others' money and investments. Tap a bank to see its pockets.</div></div>`;
  if (!instList().length) out += `<div class="card"><div class="empty">No accounts yet.<br>Tap + Bank to add your first one, like BCA or Krom, then add pockets inside it.</div></div>`;
  instList().forEach(inst => {
    const all = S.accounts.filter(a => a.inst === inst), list = all.filter(a => !a.archived);
    const total = list.filter(a => a.owner === 'me').reduce((s, a) => s + balance(a.id), 0);
    const thirdTotal = list.filter(a => a.owner === 'third').reduce((s, a) => s + balance(a.id), 0);
    const open = !!U.open[inst], n = list.length;
    out += `<div class="card acc">
      <div class="acchead" data-act="toggle-inst" data-inst="${esc(inst)}" role="button" aria-expanded="${open}">
        <div><b style="font-size:16px">${esc(inst)}</b><div class="muted">${n} ${n === 1 ? 'account' : 'accounts'}${thirdTotal ? ' · ' + rp(thirdTotal) + ' not yours' : ''}</div></div>
        <div class="row" style="gap:10px"><div class="amt" style="font-size:17px">${rp(total)}</div><span class="chev ${open ? 'open' : ''}">${svg('chev')}</span></div>
      </div>
      ${open ? `<div class="accbody list">${list.map(acctRow).join('') || '<div class="muted" style="padding:10px 0">No accounts here yet.</div>'}<div class="row" style="padding-top:10px"><button class="link" data-act="new-pocket" data-inst="${esc(inst)}">+ Add pocket</button><span class="row" style="gap:16px"><button class="link" style="color:var(--ink2)" data-act="rename-inst" data-inst="${esc(inst)}">Rename</button><button class="link" style="color:var(--bad)" data-act="del-inst" data-inst="${esc(inst)}">Remove bank</button></span></div></div>` : ''}
    </div>`;
  });
  const arch = S.accounts.filter(a => a.archived);
  if (arch.length) out += `<h2>Archived</h2><div class="card list">${arch.map(acctRow).join('')}</div>`;
  return out;
}
function sheetAcctDetail() {
  const a = acct(U.detail), s = accStats(a.id, U.month), all = accStats(a.id);
  const txs = S.transactions.filter(t => t.account === a.id || t.to === a.id).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 40);
  return `<div class="head"><h3>${esc(a.name)}</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <div class="card choc"><div class="muted">${esc(a.inst)} · ${a.type}${a.owner === 'third' ? ' · not yours (excluded from net worth)' : ''}${a.archived ? ' · archived' : ''}</div><div class="big">${rp(balance(a.id))}</div></div>
  <div class="grid2">${stat('Opening balance', rp(a.opening))}${stat(ymLabel(U.month) + ' change', (s.change >= 0 ? '+' : '-') + rp(Math.abs(s.change)))}${stat('Total received', rp(all.received))}${stat('Total sent', rp(all.sent))}</div>
  ${a.note ? `<div class="alert">${esc(a.note)}</div>` : ''}
  <div class="row" style="margin:8px 0"><b>Transactions</b><button class="btn small ghost" data-act="edit-account" data-id="${a.id}">Edit or remove</button></div>
  <div class="card list" style="padding:2px 14px">${txs.length ? txs.map(txRow).join('') : '<div class="empty">No transactions yet.</div>'}</div>`;
}
function accountRemoveHTML(id) {
  const a = acct(id);
  if (a.archived) return `<button class="btn ghost block" style="margin-top:8px" data-act="unarchive-account">Restore this account</button>`;
  return `<button class="btn danger block" style="margin-top:8px" data-act="remove-account-edit">Remove account…</button>`;
}
function sheetAccount() {
  const A = U.adraft;
  return `<div class="head"><h3>${A.id ? 'Edit account' : A.type === 'pocket' ? 'New pocket' : 'New account'}</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <label class="f" style="margin-top:0">Name</label><input class="inp" data-a="name" value="${esc(A.name)}" placeholder="e.g. Krom Japan pocket">
  <div class="two"><div><label class="f">Bank</label><input class="inp" data-a="inst" list="instlist" value="${esc(A.inst)}" placeholder="e.g. BCA"><datalist id="instlist">${instList().map(i => `<option value="${esc(i)}">`).join('')}</datalist></div>
  <div><label class="f">Type</label><select class="inp" data-a="type">${['bank', 'pocket', 'cash', 'investment'].map(i => `<option ${i === A.type ? 'selected' : ''}>${i}</option>`).join('')}</select></div></div>
  <label class="f">Opening balance</label><input class="inp" data-a="opening" inputmode="numeric" value="${A.opening ? group(A.opening) : ''}" placeholder="0">
  <div class="two"><div><label class="f">Belongs to</label><select class="inp" data-a="owner"><option value="me" ${A.owner === 'me' ? 'selected' : ''}>Me</option><option value="third" ${A.owner === 'third' ? 'selected' : ''}>Someone else</option></select></div>
  <div><label class="f">Linked goal</label><select class="inp" data-a="goal"><option value="">None</option>${S.goals.filter(g => !g.archived || g.id === A.goal).map(g => `<option value="${g.id}" ${A.goal === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div></div>
  <label class="f">Note</label><input class="inp" data-a="note" value="${esc(A.note)}">
  <div class="err" id="err"></div>
  <div class="sticky-save"><button class="btn pink block" data-act="save-account">Save</button>${A.id ? accountRemoveHTML(A.id) : ''}</div>`;
}

/* ---------- Goals / Investments / Reports / Settings ---------- */
const MARK = 'budgie boogie ling v1';
const markHTML = () => `<div class="mark">${MARK}</div>`;
const backBtn = title => `<div class="top"><div class="row" style="gap:8px"><button class="icon-btn" data-act="more" data-v="" aria-label="Back">${svg('back')}</button><h1>${title}</h1></div></div>`;
function greetLine() {
  const h = new Date().getHours();
  return h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : h >= 17 && h < 21 ? 'Good evening' : 'Good night';
}
function refreshGreeting() {
  const el = document.getElementById('greet'); if (el && el.textContent !== greetLine()) el.textContent = greetLine();
  // a new day started while the app stayed open: redraw, unless you are in the middle of something
  if (U.dayStamp && U.dayStamp !== todayStr() && !U.sheet && !U.dialog && !(document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) { U.month = todayStr().slice(0, 7); render(); }
}
function editBudgetNow(fn) {
  const ym = todayStr().slice(0, 7);
  let b = S.budgets.find(x => x.from === ym);
  if (!b) { b = JSON.parse(JSON.stringify(budgetFor(ym))); b.from = ym; S.budgets.push(b); S.budgets.sort((a, c) => a.from.localeCompare(c.from)); }
  fn(b); save();
}
const listRow = (act, attrs, title, sub) => `<div class="item" data-act="${act}" ${attrs}><div class="main"><div class="t">${title}</div><div class="s">${sub}</div></div><span class="muted">${svg('chev')}</span></div>`;

function viewMore() {
  const pages = { trips: viewTrips, trip: viewTrip, goals: viewGoals, invest: viewInvest, reports: viewReports, settings: viewSettings, weekly: viewWeeklyManage, categories: viewCategories, lines: viewLines, recurring: viewRecurring, assets: viewAssets, people: viewPeople, income: viewIncomeKinds };
  if (U.more && pages[U.more]) return pages[U.more]();
  const rowOf = ([id, t, s, tab]) => listRow(tab ? 'tab' : 'more', `data-${tab ? 'tab' : 'v'}="${id}"`, t, s);
  const live = S.accounts.filter(a => !a.archived).length;
  return `<div class="top"><div><div class="muted" style="font-size:13px">Everything you can change</div><h1>More</h1></div></div>
  <button class="btn pink block" data-act="open-payday" style="margin:4px 0 6px">Payday split</button><h2>Plan and review</h2><div class="card list">${[['assets', 'Assets and savings', 'Everything you own, in one place'], ['recurring', 'Subscriptions and recurring', `${rp(recMonthly())} a month, logged automatically`], ['trips', 'Trips', 'Plan, log and review your trips'], ['goals', 'Goals and sinking funds', 'Add, edit or archive'], ['invest', 'Investments', 'Stocks and mutual funds'], ['reports', 'Monthly report', 'Where your money went and what to try next']].map(rowOf).join('')}</div>
  <h2>Edit your lists</h2><div class="card list">${[
    ['accounts', 'Banks and accounts', `${live} account${live === 1 ? '' : 's'}. Add, rename, remove`, true],
    ['lines', 'Budget lines', `${buckets().length} lines`],
    ['weekly', 'Weekly allowance and category guide', `${rp(budgetFor(todayStr().slice(0, 7)).weekly.amount)} a week`],
    ['categories', 'Categories', `${S.categories.filter(c => !c.archived).length} categories`],
    ['people', 'People and receivables', `${S.people.length} ${S.people.length === 1 ? 'person' : 'people'}`],
    ['income', 'Income types', `${S.incomeKinds.length} types`],
    ['settings', 'Profile and preferences', 'Name, home screen, backup'],
  ].map(rowOf).join('')}</div>${markHTML()}`;
}

/* ----- budget lines ----- */
function viewLines() {
  const b = budgetFor(todayStr().slice(0, 7));
  return backBtn('Budget lines') + `<div class="card list">${buckets().map(k => listRow('edit-line', `data-id="${k.id}"`, esc(k.name), `${k.kind === 'save' ? 'Saving' : 'Spending'} · ${rp(b.lines[k.id] || 0)} a month`)).join('') || '<div class="empty">No budget lines yet.</div>'}</div>
  <button class="btn pink block" data-act="add-line-page">+ Add a budget line</button>
  <div class="hint">A line is a pot of money. Spending lines track categories, saving lines track goals. Change the amounts in Budget → Edit.</div>`;
}

/* ----- weekly allowance and guide ----- */
function viewWeeklyManage() {
  const w = budgetFor(todayStr().slice(0, 7)).weekly, cats = S.categories.filter(c => c.bucket === 'weekly' && !c.archived);
  const sum = guideGroups().reduce((s, g) => s + (w.guide[g.id] || 0), 0);
  return backBtn('Weekly allowance') + `
  <div class="card"><label class="f" style="margin-top:0">Allowance per week</label><input class="inp" data-w="amount" inputmode="numeric" value="${w.amount ? group(w.amount) : ''}" placeholder="0">
    <div class="hint">About ${rp(Math.round(w.amount * 52 / 12))} a month. Changes apply from this month. Earlier months keep their own numbers.</div></div>
  <h2>Category guide <span class="muted">${rp(sum)} of ${rp(w.amount)}</span></h2>
  <div class="card">${guideGroups().map(g => `<div class="row" style="margin-bottom:8px;gap:6px"><button class="link" style="flex:1;text-align:left;color:var(--ink)" data-act="rename-guide" data-id="${g.id}">${esc(g.name)} <span class="ic-s">${svg('edit')}</span></button><input class="inp" style="width:130px;text-align:right" data-wg="${g.id}" inputmode="numeric" value="${group(w.guide[g.id] || 0)}"><button class="icon-btn" data-act="del-guide" data-id="${g.id}" aria-label="Remove ${esc(g.name)}">${svg('close')}</button></div>`).join('')}
    <button class="link" data-act="add-guide">+ Add a group</button><div class="hint">Guides are flexible, not hard limits.</div></div>
  <h2>Which group each category belongs to</h2>
  <div class="card">${cats.map(c => `<div class="row" style="margin-bottom:8px;gap:8px"><span>${esc(c.name)}</span><select class="inp" style="width:190px" data-cw="${c.id}"><option value="">No group</option>${guideGroups().map(g => `<option value="${g.id}" ${c.wg === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>`).join('') || '<div class="muted">No categories use the weekly allowance yet. Link one in Categories.</div>'}</div>`;
}

/* ----- categories ----- */
function catUsage(id) { return S.transactions.filter(t => t.category === id).length + (S.recurring || []).filter(r => r.category === id).length; }
function viewCategories() {
  const sel = U.catSel, groups = [...new Set(S.categories.map(c => c.group))];
  const lineName = id => (S.buckets.find(b => b.id === id) || {}).name;
  const row = c => {
    const n = catUsage(c.id), sub = `${c.bucket && lineName(c.bucket) ? esc(lineName(c.bucket)) : 'No budget line'}${c.wg && guideGroups().find(x => x.id === c.wg) ? ' · ' + esc(guideGroups().find(x => x.id === c.wg).name) : ''} · ${n} use${n === 1 ? '' : 's'}${c.archived ? ' · hidden' : ''}`;
    if (!sel) return listRow('edit-cat', `data-id="${c.id}"`, esc(c.name), sub);
    const locked = c.id === 'unclassified', on = sel.has(c.id);
    return `<div class="item" ${locked ? 'style="opacity:.6"' : `data-act="cat-pick" data-id="${c.id}"`}><span class="chk ${on ? 'on' : ''}">${on ? svg('check') : ''}</span><div class="main"><div class="t">${esc(c.name)}</div><div class="s">${locked ? 'Built in, cannot be removed' : sub}</div></div></div>`;
  };
  const list = (title, arr) => arr.length ? `<h2>${esc(title)}</h2><div class="card list">${arr.map(row).join('')}</div>` : '';
  const head = `<div class="top"><div class="row" style="gap:10px"><button class="icon-btn" data-act="more" data-v="" aria-label="Back">${svg('back')}</button><h1>Categories</h1></div>${sel
    ? `<button class="icon-btn" data-act="cat-select" aria-label="Cancel selection">${svg('close')}</button>`
    : `<div class="row" style="gap:8px"><button class="icon-btn" data-act="cat-select" aria-label="Select categories">${svg('select')}</button><button class="icon-btn" data-act="new-cat" aria-label="New category">${svg('plus')}</button></div>`}</div>`;
  const bar = sel ? `<div class="selbar"><b>${sel.size ? sel.size + ' selected' : 'Select categories'}</b><button class="link" data-act="cat-all">${sel.size === S.categories.length - 1 ? 'Clear' : 'Select all'}</button></div>` : '';
  const body = groups.map(g => list(g, S.categories.filter(c => c.group === g && !c.archived))).join('') + list('Hidden', S.categories.filter(c => c.archived));
  const action = sel ? `<div class="selact"><button class="btn danger block" data-act="cat-del-sel" ${sel.size ? '' : 'disabled'}>${svg('trash')}${sel.size ? 'Delete ' + sel.size : 'Delete'}</button></div>` : '';
  return head + bar + body + action;
}
async function deleteCats(ids) {
  ids = ids.filter(id => id !== 'unclassified' && S.categories.some(c => c.id === id));
  if (!ids.length) return false;
  const names = ids.map(id => cat(id).name), label = ids.length === 1 ? `"${names[0]}"` : `${ids.length} categories`;
  const txUsing = S.transactions.filter(t => ids.includes(t.category)), recUsing = (S.recurring || []).filter(r => ids.includes(r.category));
  const used = txUsing.length + recUsing.length;
  let dest = null, hideOnly = false;
  if (!used) { if (!(await ask(`Delete ${label}? This cannot be undone.`, { ok: 'Delete', danger: true }))) return false; }
  else {
    const pick = await ask(`${used} transaction${used === 1 ? '' : 's'} (or recurring entries) use ${label}. What should happen to them?`, { choices: [{ label: 'Move them to another category', value: 'move' }, { label: 'Keep them and just hide the category', value: 'hide' }], cancel: 'Cancel' });
    if (!pick) return false;
    if (pick === 'hide') hideOnly = true;
    else {
      const opts = S.categories.filter(c => !ids.includes(c.id) && !c.archived).map(c => ({ label: c.name + (c.group ? '  (' + c.group + ')' : ''), value: c.id }));
      dest = await ask(`Move those ${used} to which category?`, { select: opts, ok: 'Move and delete' });
      if (!dest) return false;
    }
  }
  const before = { cats: JSON.parse(JSON.stringify(S.categories)), tx: txUsing.map(t => [t.id, t.category]), rec: recUsing.map(r => [r.id, r.category]) };
  if (hideOnly) S.categories.forEach(c => { if (ids.includes(c.id)) c.archived = true; });
  else {
    if (dest) { txUsing.forEach(t => { t.category = dest; }); recUsing.forEach(r => { r.category = dest; }); }
    S.categories = S.categories.filter(c => !ids.includes(c.id));
  }
  U.catSel = null; save(); render();
  toast(hideOnly ? `${label} hidden` : `${label} deleted`, dest ? `Moved ${used} to ${cat(dest).name}.` : hideOnly ? 'History is kept.' : '', {
    label: 'Undo', fn: () => { S.categories = before.cats; before.tx.forEach(([id, c]) => { const t = S.transactions.find(x => x.id === id); if (t) t.category = c; }); before.rec.forEach(([id, c]) => { const r = (S.recurring || []).find(x => x.id === id); if (r) r.category = c; }); save(); render(); },
  });
  return true;
}
function sheetCat() {
  const C = U.cdraft, groups = [...new Set(S.categories.map(c => c.group))].filter(g => g !== 'Unclassified'), spendB = buckets().filter(b => b.kind === 'spend');
  const locked = C.id === 'unclassified';
  return `<div class="head"><h3>${C.id ? 'Edit category' : 'New category'}</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <label class="f" style="margin-top:0">Name</label><input class="inp" data-c="name" value="${esc(C.name)}" ${locked ? 'disabled' : ''}>
  <label class="f">Group</label><select class="inp" data-c="group" ${locked ? 'disabled' : ''}>${groups.map(g => `<option ${C.group === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}<option value="__new" ${C.group === '__new' ? 'selected' : ''}>New group…</option></select>
  ${C.group === '__new' ? `<input class="inp" style="margin-top:8px" data-c="newGroup" value="${esc(C.newGroup || '')}" placeholder="Group name">` : ''}
  <label class="f">Counts toward budget line</label><select class="inp" data-c="bucket" ${locked ? 'disabled' : ''}><option value="">None</option>${spendB.map(b => `<option value="${b.id}" ${C.bucket === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
  ${C.bucket === 'weekly' ? `<label class="f">Weekly guide group</label><select class="inp" data-c="wg"><option value="">None</option>${guideGroups().map(g => `<option value="${g.id}" ${C.wg === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}
  <div class="err" id="err"></div>
  <div class="sticky-save">${locked ? '<div class="hint">Unclassified is built in. It catches anything you have not sorted yet.</div>' : `<button class="btn pink block" data-act="save-cat">Save</button>${C.id ? (C.archived ? `<button class="btn ghost block" style="margin-top:8px" data-act="restore-cat">Restore category</button>` : `<button class="btn danger block" style="margin-top:8px" data-act="delete-cat">${S.transactions.some(t => t.category === C.id) ? 'Hide category (history is kept)' : 'Delete category'}</button>`) : ''}`}</div>`;
}

/* ----- people ----- */
function viewPeople() {
  return backBtn('People and receivables') + `<div class="card list">${S.people.map(p => { const r = receivable(p.id); return listRow('person-menu', `data-id="${p.id}"`, esc(p.name), r ? `Owes you ${rp(r)}` : 'Settled'); }).join('') || '<div class="empty">No people yet.</div>'}</div>
  <button class="btn pink block" data-act="add-person">+ Add a person</button>
  <div class="hint">People appear when you log money you lent, money you got back, or money held for someone. Tap a person to rename, set what they owe you at the start, or remove.</div>`;
}

/* ----- income types ----- */
function viewIncomeKinds() {
  return backBtn('Income types') + `<div class="card list">${S.incomeKinds.map((k, i) => listRow('income-menu', `data-i="${i}"`, esc(k), 'Tap to rename or remove')).join('')}</div><button class="btn pink block" data-act="add-income">+ Add an income type</button>`;
}

function goalCard(g) {
  const p = goalProgress(g), sink = g.type === 'sinking', monthly = goalMonthly(g, p.current), left = Math.max(0, g.target - p.current);
  let foot;
  if (sink && g.due) foot = `<span>Due ${shortDate(g.due)} ${g.due.slice(0, 4)} · ${monthsLeft(g.due)} mo left</span><span>Set aside ${rp(monthly)}/mo</span>`;
  else {
    const eta = g.target && monthly && left > 0 ? ymLabel(addMonths(todayStr().slice(0, 7), Math.ceil(left / monthly))) : g.target ? 'Reached' : '';
    foot = `<span>${rp(monthly)} / month</span><span>${eta ? 'Est. ' + eta : ''}</span>`;
  }
  return `<div class="card"><div class="row"><b>${esc(g.name)}</b><span class="row" style="gap:8px">${g.target ? `<span class="pill">${p.pct}%</span>` : ''}<button class="link" data-act="edit-goal" data-id="${g.id}">Edit</button></span></div>
    <div class="big" style="font-size:22px">${rp(p.current)}</div>
    ${g.target ? `<div class="muted">of ${rp(g.target)} target</div>${bar(p.pct, 'ok')}` : '<div class="muted">No target. Flexible buffer.</div>'}
    <div class="row top-gap muted">${foot}</div></div>`;
}
function viewGoals() {
  const act = S.goals.filter(g => !g.archived);
  const sav = act.filter(g => g.type !== 'sinking'), sink = act.filter(g => g.type === 'sinking');
  const sinkTotal = sink.reduce((s, g) => s + goalMonthly(g, goalProgress(g).current), 0);
  const hk = acct('krom-hk');
  return backBtn('Goals') + `<button class="btn pink block" data-act="new-goal" style="margin-bottom:12px">+ New goal or sinking fund</button>`
    + sav.map(goalCard).join('')
    + (sink.length ? `<h2>Sinking funds <span class="muted">${rp(sinkTotal)}/month in total</span></h2>${sink.map(goalCard).join('')}` : `<div class="card"><b>Sinking funds</b><div class="muted">Save a little each month for a known big cost, like insurance, gifts or Lebaran. Add one with the button above and the app works out the monthly amount.</div></div>`)
    + (hk && !hk.archived ? `<div class="card"><div class="row"><b>Hong Kong trip</b><span class="pill gray">earmarked</span></div><div class="big" style="font-size:22px">${rp(balance('krom-hk'))}</div><div class="muted">Separate from the 2027 Travel goal. Not double-counted.</div></div>` : '')
    + `<div class="hint">Create a pocket together with a goal and savings you log into it are tracked automatically.</div>`;
}
function sheetGoal() {
  const G = U.gdraft, sink = G.type === 'sinking', saveB = buckets().filter(b => b.kind === 'save');
  const ex = G.id ? S.goals.find(g => g.id === G.id) : null, cur = ex ? goalProgress(ex).current : 0;
  return `<div class="head"><h3>${G.id ? 'Edit goal' : 'New goal'}</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <label class="f" style="margin-top:0">Name</label><input class="inp" data-g="name" value="${esc(G.name)}" placeholder="${sink ? 'e.g. Annual insurance' : 'e.g. Japan 2028'}">
  <label class="f">Type</label><select class="inp" data-g="type"><option value="savings" ${!sink ? 'selected' : ''}>Savings goal</option><option value="sinking" ${sink ? 'selected' : ''}>Sinking fund (known future cost)</option></select>
  <div class="two"><div><label class="f">Target</label><input class="inp" data-g="target" inputmode="numeric" value="${G.target ? group(G.target) : ''}" placeholder="0"></div>
  <div>${sink ? `<label class="f">Needed by</label><input class="inp" type="date" data-g="due" value="${G.due || ''}">` : `<label class="f">Monthly</label><input class="inp" data-g="monthly" inputmode="numeric" value="${G.monthly ? group(G.monthly) : ''}" placeholder="0">`}</div></div>
  ${sink && G.due && G.target ? `<div class="impact">Set aside ${rp(goalMonthly({ type: 'sinking', target: G.target, due: G.due }, cur))} per month for ${monthsLeft(G.due)} month${monthsLeft(G.due) > 1 ? 's' : ''} to be ready on time.</div>` : ''}
  <label class="f">Budget line</label><select class="inp" data-g="bucket">${G.id ? '' : `<option value="__new" ${G.bucket === '__new' ? 'selected' : ''}>Create a new budget line for it</option>`}<option value="" ${!G.bucket ? 'selected' : ''}>None (counted under Cash recovery)</option>${saveB.map(b => `<option value="${b.id}" ${G.bucket === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
  ${G.id ? '' : `<label class="f">Pocket</label><select class="inp" data-g="pocket"><option value="">Link a pocket later</option>${instList().map(i => `<option value="${esc(i)}" ${G.pocket === i ? 'selected' : ''}>Create a pocket in ${esc(i)}</option>`).join('')}</select>`}
  <div class="err" id="err"></div>
  <div class="sticky-save"><button class="btn pink block" data-act="save-goal">Save goal</button>${G.id ? `<button class="btn danger block" style="margin-top:8px" data-act="archive-goal">Archive goal</button>` : ''}</div>`;
}
function viewInvest() {
  const list = S.accounts.filter(a => a.type === 'investment' && a.owner === 'me' && !a.archived);
  const total = list.reduce((t, a) => t + balance(a.id), 0);
  const month = a => S.transactions.filter(t => t.to === a.id && t.type === 'investment' && ymOf(t.date) === U.month).reduce((s, t) => s + t.amount, 0);
  return backBtn('Investments') + (list.length ? `
  <div class="card choc"><div class="muted">Total invested</div><div class="big">${rp(total)}</div><div class="muted">${list.length} account${list.length === 1 ? '' : 's'}</div></div>
  <div class="card list">${list.map(a => `<div class="item" data-act="acct-detail" data-id="${a.id}"><div class="main"><div class="t">${esc(a.name)}</div><div class="s">${esc(a.inst)} · ${ymLabel(U.month)} +${rpShort(month(a))}</div></div><div class="amt">${rp(balance(a.id))}</div></div>`).join('')}</div>
  <button class="link" data-act="new-invest">+ Add another investment account</button>
  <div class="hint">The balance is the money you have put in, not today's market value. The app does not track gains or losses yet. Contributions are transfers, not spending.</div>`
  : `<div class="card"><div class="empty">No investment accounts yet.<br>Add your stocks, mutual funds or crypto account here, then log contributions with the Invest type.</div></div>
  <button class="btn pink block" data-act="new-invest">+ Add an investment account</button>`);
}
function viewReports() {
  const ym = U.month, R = reportData(ym), st = R.st;
  const over = R.rows.filter(r => r.kind === 'spend' && r.actual > r.planned);
  const nwDelta = R.nwEnd - R.nwStart;
  const empty = !st.spend && !st.income && !R.saved;
  const narrative = empty ? `Nothing has been logged for ${ymLabel(ym)} yet.` :
    `In ${ymLabel(ym)}${R.cur ? ' so far' : ''} you ${st.income ? `earned ${rp(st.income)} and ` : ''}spent ${rp(st.spend)}${st.family ? `, including ${rp(st.family)} for family` : ''}. You set aside ${rp(R.saved)}${R.rate !== null ? ` (${R.rate}% of income)` : ''}. ${over.length ? `${over.length === 1 ? 'One spending line' : over.length + ' spending lines'} went over plan: ${over.map(r => r.name).join(', ')}.` : 'You stayed within every spending line.'} Your net worth ${nwDelta >= 0 ? 'grew' : 'dipped'} by ${rp(Math.abs(nwDelta))}.`;
  const cats = Object.entries(st.byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 8), cmax = cats.length ? cats[0][1] : 1;
  const dayKeys = Array.from({ length: R.days }, (_, i) => ym + '-' + String(i + 1).padStart(2, '0'));
  const dmax = Math.max(1, ...dayKeys.map(d => R.daily[d] || 0));
  const ns = st.needs + st.wants || 1;
  return `<div class="top"><div class="row" style="gap:8px"><button class="icon-btn" data-act="more" data-v="" aria-label="Back">${svg('back')}</button><h1>Report</h1></div>${monthNav()}</div>
  <div class="card choc"><div class="muted">${ymLabel(ym)}${R.cur ? ' · so far' : ''}</div><p style="margin:6px 0 0;font-size:15px;line-height:1.5">${narrative}</p></div>
  <div class="grid3">${stat('Income', rp(st.income))}${stat('Spent', rp(st.spend))}${stat('Set aside', rp(R.saved))}</div>
  <div class="grid3" style="margin-top:8px">${stat('Savings rate', R.rate === null ? '—' : R.rate + '%')}${stat('Family', rp(st.family))}${stat('Net worth', (nwDelta >= 0 ? '+' : '-') + rpShort(Math.abs(nwDelta)))}</div>
  ${empty ? '' : `
  <h2>Where it went</h2>
  <div class="card">${cats.length ? cats.map(([id, v]) => { const was = R.prev.byCat[id] || 0, d = v - was; return `<div style="margin-bottom:9px"><div class="row"><span>${esc(cat(id).name)}</span><span><b>${rp(v)}</b> <span class="muted" style="color:${d > 0 ? 'var(--bad)' : 'var(--ok)'}">${was || d ? (d > 0 ? '+' : '-') + rpShort(Math.abs(d)) : ''}</span></span></div>${bar((v / cmax) * 100, '')}</div>`; }).join('') + '<div class="hint">Change is against last month.</div>' : '<div class="empty">No spending this month.</div>'}
    ${st.needs + st.wants > 0 ? `<div class="muted" style="margin-top:8px">Needs vs wants</div><div class="split"><i style="width:${pct(st.needs, ns)}%;background:var(--choc2)"></i><i style="width:${pct(st.wants, ns)}%;background:var(--pink)"></i></div><div class="legend"><span><b style="background:var(--choc2)"></b>Needs ${rp(st.needs)}</span><span><b style="background:var(--pink)"></b>Wants ${rp(st.wants)}</span></div>` : ''}</div>
  <div class="card"><b>Day by day</b><div class="daily">${dayKeys.map(d => `<i title="${shortDate(d)}: ${rp(R.daily[d] || 0)}" style="height:${Math.max(2, ((R.daily[d] || 0) / dmax) * 64)}px"></i>`).join('')}</div><div class="row muted" style="font-size:11px"><span>1</span><span>${Math.round(R.days / 2)}</span><span>${R.days}</span></div></div>
  <h2>Budget vs actual</h2>
  <div class="card">${R.rows.map(r => `<div style="margin-bottom:10px"><div class="row"><span>${esc(r.name)}</span><span class="row" style="gap:8px"><span class="muted">${rpShort(r.actual)} / ${rpShort(r.planned)}</span><span class="pill ${r.kind === 'spend' ? (r.actual > r.planned ? 'bad' : 'ok') : (r.actual >= r.planned && r.planned ? 'ok' : 'gray')}">${r.kind === 'spend' ? (r.actual > r.planned ? 'over' : 'within') : (r.actual >= r.planned && r.planned ? 'funded' : r.pct + '%')}</span></span></div>${bar(r.pct, r.kind === 'save' ? 'ok' : undefined)}</div>`).join('')}</div>
  <h2>Goals</h2>
  <div class="card list">${R.goals.map(x => `<div class="item" style="cursor:default"><div class="main"><div class="t">${esc(x.g.name)}</div><div class="s">${x.contrib ? '+' + rp(x.contrib) : 'No change'}${x.g.target ? ' · ' + pct(x.current, x.g.target) + '%' : ''}</div></div><div class="amt">${rp(x.current)}</div></div>`).join('') || '<div class="empty">No goals yet.</div>'}</div>
  <div class="card"><b>Net worth</b><table class="mini"><tr><td>Start of month</td><td>${rp(R.nwStart)}</td></tr><tr><td>${R.cur ? 'Today' : 'End of month'}</td><td>${rp(R.nwEnd)}</td></tr><tr><td>Change</td><td style="color:${nwDelta >= 0 ? 'var(--ok)' : 'var(--bad)'}">${nwDelta >= 0 ? '+' : '-'}${rp(Math.abs(nwDelta))}</td></tr></table><div class="hint">Excludes money held for other people.</div></div>
  ${R.unusual.length || R.spikes.length ? `<h2>Worth a look</h2><div class="card"><table class="mini">${R.unusual.map(t => `<tr><td>${esc(t.description)} <span class="muted">${shortDate(t.date)}</span></td><td>${rp(t.amount)}</td></tr>`).join('')}${R.spikes.map(x => `<tr><td>${esc(cat(x.id).name)} <span class="muted">up vs last month</span></td><td>+${rp(x.now - x.was)}</td></tr>`).join('')}</table></div>` : ''}
  <h2>Notes for next month</h2>
  <div class="card">${R.advice.map(a => `<div style="display:flex;gap:10px;padding:7px 0"><span class="pill ${a.tone === 'good' ? 'ok' : ''}" style="align-self:flex-start;flex:none">${a.tone === 'good' ? 'Going well' : 'Idea'}</span><span>${esc(a.text)}</span></div>`).join('')}<div class="hint">Based only on what you've logged.</div></div>
  <button class="btn ghost block" data-act="export-report">Download this report</button>`}`;
}


const APPS_SCRIPT = [
  "// Money tracker backup. Change the secret word below, then deploy as a Web app.",
  "var SECRET = 'change-this-secret-word';",
  "var CHUNK = 40000;",
  "function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }",
  "function doGet() { return out_({ ok: true, message: 'Money tracker backup is running.' }); }",
  "function doPost(e) {",
  "  try {",
  "    var body = JSON.parse(e.postData.contents);",
  "    if (body.token !== SECRET) return out_({ ok: false, error: 'bad token' });",
  "    var ss = SpreadsheetApp.getActiveSpreadsheet();",
  "    if (body.action === 'save') {",
  "      var data = ss.getSheetByName('Data') || ss.insertSheet('Data');",
  "      data.clearContents();",
  "      var rows = [];",
  "      for (var i = 0; i < body.data.length; i += CHUNK) rows.push([body.data.substr(i, CHUNK)]);",
  "      data.getRange(1, 1, rows.length, 1).setValues(rows);",
  "      var tx = ss.getSheetByName('Transactions') || ss.insertSheet('Transactions');",
  "      tx.clearContents();",
  "      if (body.rows && body.rows.length) tx.getRange(1, 1, body.rows.length, body.rows[0].length).setValues(body.rows);",
  "      return out_({ ok: true, savedAt: new Date().toISOString() });",
  "    }",
  "    if (body.action === 'load') {",
  "      var sh = ss.getSheetByName('Data');",
  "      if (!sh || sh.getLastRow() === 0) return out_({ ok: false, error: 'No backup found in this sheet yet.' });",
  "      var vals = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();",
  "      return out_({ ok: true, data: vals.map(function (r) { return r[0]; }).join('') });",
  "    }",
  "    return out_({ ok: false, error: 'unknown action' });",
  "  } catch (err) { return out_({ ok: false, error: String(err) }); }",
  "}",
].join('\n');

function viewSettings() {
  const s = S.settings, c = sheetCfg(), due = exportDueMonth();
  const fmtD = ms => new Date(ms).toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return backBtn('Profile and preferences') + `
  <div class="card"><label class="f" style="margin-top:0">Your name</label><input class="inp" data-s="name" value="${esc(s.name)}" placeholder="Used in the greeting"></div>
  <h2>Comfort</h2><div class="card"><label class="row" style="padding:2px 0;align-items:flex-start"><span><b>Calm mode</b><div class="muted">One note at a time instead of a stack, no confetti or motion, softer colors.</div></span><input type="checkbox" data-calm ${calm() ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--pink);flex:none;margin-top:3px"></label>
    <label class="f">Week starts on</label><select class="inp" data-s="weekStartsOn"><option value="1" ${weekStartsOn() === 1 ? 'selected' : ''}>Monday</option><option value="0" ${weekStartsOn() === 0 ? 'selected' : ''}>Sunday</option></select><div class="grid2 top-gap"><button class="btn ghost" data-act="home-simple">Simpler Home</button><button class="btn ghost" data-act="home-all">Show everything</button></div><div class="hint">Simpler Home keeps net worth, this month, your weekly allowance and the budget. You can switch any section back below.</div></div>
  <h2>Home screen</h2><div class="card"><div class="muted">Choose what shows on Home.</div>
    ${HOME_SECTIONS.map(([id, l]) => `<label class="row" style="padding:7px 0"><span>${l}</span><input type="checkbox" data-home="${id}" ${show(id) ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--pink)"></label>`).join('')}</div>
  <h2>Assets and alerts</h2><div class="card">
    <div class="two"><div><label class="f" style="margin-top:0">Gold (grams)</label><input class="inp" data-s="goldGrams" inputmode="decimal" value="${s.goldGrams || ''}" placeholder="0"></div><div><label class="f" style="margin-top:0">Price per gram</label><input class="inp" data-s="goldPrice" inputmode="numeric" value="${s.goldPrice ? group(s.goldPrice) : ''}" placeholder="not set"></div></div>
    <label class="f">Liabilities</label><input class="inp" data-s="liabilities" inputmode="numeric" value="${s.liabilities ? group(s.liabilities) : ''}" placeholder="0">
    <label class="f">Warn me if the emergency fund drops below</label><input class="inp" data-s="efFloor" inputmode="numeric" value="${s.efFloor ? group(s.efFloor) : ''}" placeholder="off">
    <div class="hint">Gold is left out of net worth until you enter a price.</div></div>
  <h2>Backup and storage</h2><div class="card">
    <div class="row"><span>Last backup file</span><b>${s.lastBackupAt ? fmtD(s.lastBackupAt) : 'never'}</b></div>
    <div class="row top-gap"><span>Monthly export</span>${due ? `<span class="pill bad">${ymLabel(due)} not exported</span>` : '<span class="pill ok">Up to date</span>'}</div>
    <div class="row top-gap"><span>Storage protection</span><span class="pill ${U.persisted ? 'ok' : 'warn'}">${U.persisted ? 'On' : 'Not guaranteed'}</span></div>
    <div class="hint">Your data lives only in this browser. On iPhone, tap Share → Add to Home Screen so Safari never clears it, and export a backup file every month.</div>
    <div class="grid2 top-gap"><button class="btn" data-act="export-json">Export backup</button><button class="btn ghost" data-act="import-json">Import backup</button></div>
    <button class="btn ghost block" style="margin-top:8px" data-act="import-sheet">Import from a spreadsheet (CSV)</button>
    <input type="file" id="importfile" accept="application/json" style="display:none"></div>
  <h2>Google Sheet backup <span class="muted">optional</span></h2><div class="card">
    <div class="muted">An extra copy in your own Google Sheet. Nothing is sent anywhere unless you set this up. Use your personal Google account.</div>
    <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Set it up (about 5 minutes)</summary>
      <ol style="padding-left:18px;margin:10px 0;line-height:1.6"><li>Create a new Google Sheet.</li><li>Open Extensions → Apps Script, delete the sample code, paste the script below, and change the secret word on line 2.</li><li>Tap Deploy → New deployment → Web app. Set Execute as "Me" and Who has access "Anyone", then Deploy and allow access. Google may warn that the app is unverified. That is your own script.</li><li>Copy the Web app URL and paste it below with the same secret word, then tap Back up now.</li></ol>
      <textarea id="scriptbox" class="inp" readonly rows="7" style="font-family:ui-monospace,Menlo,monospace;font-size:12px">${esc(APPS_SCRIPT)}</textarea>
      <button class="btn small ghost" style="margin-top:8px" data-act="copy-script">Copy script</button></details>
    <label class="f">Web app URL</label><input class="inp" data-sh="url" value="${esc(c.url || '')}" placeholder="https://script.google.com/macros/s/…/exec" autocapitalize="off" autocorrect="off">
    <label class="f">Secret word</label><input class="inp" data-sh="token" value="${esc(c.token || '')}" placeholder="the word from line 2 of the script" autocapitalize="off" autocorrect="off">
    <label class="row" style="padding:10px 0 0"><span>Back up automatically after changes</span><input type="checkbox" data-sh="auto" ${c.auto ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--pink)"></label>
    <div class="grid2 top-gap"><button class="btn" data-act="sheet-backup">Back up now</button><button class="btn ghost" data-act="sheet-restore">Restore from sheet</button></div>
    <div class="hint" id="sheetstatus">${c.lastError ? 'Last attempt failed: ' + esc(c.lastError) : c.lastAt ? 'Last backup ' + fmtD(c.lastAt) : 'Not backed up yet.'}</div></div>
  <h2>Danger zone</h2><div class="card"><button class="btn danger block" data-act="reset-all">Erase all data on this device</button></div>`;
}

/* ---------- Trips ---------- */
const backTo = (title, v) => `<div class="top"><div class="row" style="gap:8px"><button class="icon-btn" data-act="more" data-v="${v}" aria-label="Back">${svg('back')}</button><h1>${title}</h1></div></div>`;
const tripPill = s => ({ upcoming: '<span class="pill gray">Upcoming</span>', active: '<span class="pill ok">On now</span>', ended: '<span class="pill warn">Finished</span>', closed: '<span class="pill gray">Closed</span>' }[s]);
const tripDates = tr => `${shortDate(tr.start)} – ${shortDate(tr.end)} ${tr.end.slice(0, 4)}`;
const openTrips = () => S.trips.filter(t => !t.closed);

function tripTiles(tr, st) {
  if (!tr.countries.length) return '';
  return '<div class="ctiles">' + tr.countries.map(c => {
    const sp = ((st.byCountry[c.name] || {}).foreign) || 0;
    if (!c.budget) return `<div class="ctile"><div class="c">${esc(c.name)}</div><div class="v">${esc(c.cur)} ${fmtNum(sp)}</div><div class="s">spent, no budget</div></div>`;
    const left = c.budget - sp;
    return `<div class="ctile"><div class="c">${esc(c.name)} · ${esc(c.cur)}</div><div class="v">${left >= 0 ? fmtNum(left) + ' left' : 'Over ' + fmtNum(-left)}</div><div class="s">${fmtNum(sp)} of ${fmtNum(c.budget)}</div>${bar(pct(sp, c.budget))}</div>`;
  }).join('') + '</div>';
}
function tripHomeCards() {
  const n = todayStr();
  return S.trips.map(tr => {
    const s = tripStatus(tr), st = tripStats(tr), p = tripBudget(tr) ? pct(st.spent, tripBudget(tr)) : 0;
    if (s === 'active') return `<div class="card tripcard" data-act="open-trip" data-id="${tr.id}" style="cursor:pointer">
      <div class="row"><b>${esc(tr.name)}</b><span class="pill">Day ${st.elapsed} of ${st.days}</span></div>
      <div class="muted" style="margin-top:10px">${tripBudget(tr) ? (st.left >= 0 ? 'Left to spend' : 'Over budget by') : 'Spent so far'}</div>
      <div class="big" style="font-size:30px">${rp(tripBudget(tr) ? Math.abs(st.left) : st.spent)}</div>
      ${tripBudget(tr) ? `<div class="muted" style="font-size:12.5px">${rp(st.spent)} of ${rp(tripBudget(tr))}</div>${bar(p)}` : ''}
      ${tripTiles(tr, st)}
      <div class="row" style="margin-top:12px"><span class="muted">Today <b style="color:#fff">${rp(st.today)}</b>${st.plan ? `<br>Plan ${rpShort(st.plan)} a day` : ''}</span><button class="btn pink" data-act="trip-log" data-id="${tr.id}">+ Log expense</button></div></div>`;
    if (s === 'ended') return `<div class="alert warn" data-act="open-trip" data-id="${tr.id}" style="cursor:pointer"><div><b>${esc(tr.name)} is over.</b> See your trip report${tr.fund && acct(tr.fund) && tripLeftover(tr) > 0 ? ` and decide where the leftover ${rp(tripLeftover(tr))} goes` : ''}.</div><button class="btn small">Open</button></div>`;
    if (s === 'upcoming' && daysBetween(n, tr.start) <= 30) return `<div class="alert" data-act="open-trip" data-id="${tr.id}" style="cursor:pointer"><div><b>${esc(tr.name)}</b> starts in ${daysBetween(n, tr.start)} day${daysBetween(n, tr.start) === 1 ? '' : 's'}${tripBudget(tr) ? ` · budget ${rp(tripBudget(tr))}` : ''}.</div><button class="btn small pink">Open</button></div>`;
    return '';
  }).join('');
}

function viewTrips() {
  const order = { active: 0, ended: 1, upcoming: 2, closed: 3 };
  const list = [...S.trips].sort((a, b) => order[tripStatus(a)] - order[tripStatus(b)] || a.start.localeCompare(b.start));
  return backBtn('Trips') + `<button class="btn pink block" data-act="new-trip" style="margin-bottom:12px">+ New trip</button>` + (list.length ? list.map(tr => {
    const st = tripStats(tr), s = tripStatus(tr);
    const until = daysBetween(todayStr(), tr.start), chips = tr.countries.map(c => `<span class="pill gray">${esc(c.name)}${c.budget ? ' · ' + esc(c.cur) + ' ' + fmtNum(c.budget) : ''}</span>`).join(' ');
    return `<div class="card" data-act="open-trip" data-id="${tr.id}" style="cursor:pointer"><div class="row"><b>${esc(tr.name)}</b>${tripPill(s)}</div>
      <div class="muted">${tripDates(tr)}${s === 'upcoming' ? ` · in ${until} day${until === 1 ? '' : 's'}` : ''}</div>
      <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px">${chips}</div>
      <div class="row top-gap"><span>${tripBudget(tr) ? 'Budget ' + rp(tripBudget(tr)) : 'No budget'}</span><b>${st.count ? 'Spent ' + rp(st.spent) : ''}</b></div>${tripBudget(tr) && st.count ? bar(pct(st.spent, tripBudget(tr))) : ''}</div>`;
  }).join('') : `<div class="card"><div class="empty">No trips yet.<br>Plan one and it appears on Home while you're away, with its own page for every purchase.</div></div>`);
}

function tripReportHTML(tr, st) {
  const over = tripBudget(tr) && st.spent > tripBudget(tr);
  const cats = Object.entries(st.byCat).sort((a, b) => b[1] - a[1]).slice(0, 6), cmax = cats.length ? cats[0][1] : 1;
  const countries = Object.entries(st.byCountry).sort((a, b) => b[1].idr - a[1].idr);
  const s = tripStatus(tr), left = tripLeftover(tr);
  let h = `<div class="card"><b>Trip report</b>
    <p style="margin:6px 0">${tripBudget(tr) ? (over ? `You spent ${rp(st.spent)}, which is ${rp(st.spent - tripBudget(tr))} over the ${rp(tripBudget(tr))} budget. Trips often run a little over. Note it for next time.` : `You spent ${rp(st.spent)} of your ${rp(tripBudget(tr))} budget and came in ${rp(tripBudget(tr) - st.spent)} under.`) : `You spent ${rp(st.spent)} on this trip.`} That is about ${rp(st.avg)} per day${st.plan ? ` against a plan of ${rp(st.plan)}` : ''}.${st.biggestDay ? ` Your biggest day was ${dateLabel(st.biggestDay[0])} at ${rp(st.biggestDay[1])}.` : ''}</p></div>`;
  h += tripCountriesHTML(tr, st);
  if (cats.length) h += `<div class="card"><b>By category</b>${cats.map(([id, v]) => `<div style="margin-top:9px"><div class="row"><span>${esc(cat(id).name)}</span><b>${rp(v)}</b></div>${bar((v / cmax) * 100, '')}</div>`).join('')}</div>`;
  if (st.top.length) h += `<div class="card"><b>Biggest purchases</b><table class="mini">${st.top.map(t => `<tr><td>${esc(t.description)}</td><td>${rp(t.amount)}</td></tr>`).join('')}</table></div>`;
  if (s === 'closed') h += `<div class="card"><b>Leftover</b><div class="muted">${tr.leftover && tr.leftover.to ? `${rp(tr.leftover.amount)} moved to ${esc((acct(tr.leftover.to) || {}).name || 'another account')} on ${tr.leftover.date ? shortDate(tr.leftover.date) : ''}.` : tr.leftover && tr.leftover.kept ? `${rp(tr.leftover.amount)} kept in ${esc((acct(tr.fund) || {}).name || 'the trip account')}.` : 'Trip closed.'}</div></div>`;
  else h += `<div class="card"><b>Leftover money</b><div class="big" style="font-size:22px">${rp(left)}</div><div class="muted">${tr.fund && acct(tr.fund) ? `Still in ${esc(acct(tr.fund).name)}. Nothing moves until you choose.` : 'Set the account this trip was paid from (Edit trip) to move leftovers.'}</div>
    <div class="grid2 top-gap">${tr.fund && acct(tr.fund) && left > 0 ? `<button class="btn pink" data-act="trip-leftover" data-id="${tr.id}">Move it…</button>` : '<span></span>'}<button class="btn ghost" data-act="trip-close" data-id="${tr.id}">${left > 0 ? 'Keep it & close trip' : 'Close trip'}</button></div></div>`;
  return h;
}

function viewTrip() {
  const tr = S.trips.find(t => t.id === U.trip);
  if (!tr) { U.more = 'trips'; return viewTrips(); }
  const st = tripStats(tr), s = tripStatus(tr), p = tripBudget(tr) ? pct(st.spent, tripBudget(tr)) : 0, finished = s === 'ended' || s === 'closed';
  const days = []; for (let i = 0; i < st.days && i < 31; i++) { const d = addDays(tr.start, i); if (d <= todayStr() || finished) days.push({ d, v: st.byDay[d] || 0 }); }
  const dmax = Math.max(1, ...days.map(x => x.v), st.plan);
  const cats = Object.entries(st.byCat).sort((a, b) => b[1] - a[1]).slice(0, 6), cmax = cats.length ? cats[0][1] : 1;
  const countries = Object.entries(st.byCountry).sort((a, b) => b[1].idr - a[1].idr);
  let byDate = '', day = '';
  [...st.ex].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).forEach(t => { if (t.date !== day) { if (day) byDate += '</div>'; day = t.date; byDate += `<div class="dayhead">${dateLabel(day)} · ${rp(st.byDay[day])}</div><div class="card list" style="padding:2px 14px">`; } byDate += txRow(t); });
  if (day) byDate += '</div>';
  const until = daysBetween(todayStr(), tr.start), left = Math.max(0, daysBetween(todayStr(), tr.end));
  const sub = s === 'upcoming' ? `Starts in ${until} day${until === 1 ? '' : 's'}` : s === 'active' ? `Day ${st.elapsed} of ${st.days} · ${left} day${left === 1 ? '' : 's'} to go` : 'Finished';
  const overPlan = st.plan && st.today > st.plan;
  const hero = `<div class="card tripcard">
    <div class="row"><span class="muted">${tripDates(tr)}</span>${tripPill(s)}</div>
    <div class="muted" style="margin-top:10px">${tripBudget(tr) ? (st.left >= 0 ? 'Left to spend' : 'Over budget by') : 'Spent'}</div>
    <div class="big" style="font-size:32px">${rp(tripBudget(tr) ? Math.abs(st.left) : st.spent)}</div>
    ${tripBudget(tr) ? `<div class="muted" style="font-size:12.5px">${rp(st.spent)} of ${rp(tripBudget(tr))}</div>${bar(p)}` : ''}
    ${tripTiles(tr, st)}
    <div class="muted" style="margin-top:10px;font-size:12.5px">${sub}</div></div>`;
  return backTo(esc(tr.name), 'trips') + hero + `
  ${!finished ? `<div class="grid2"><button class="btn pink" data-act="trip-log" data-id="${tr.id}">+ Log expense</button><button class="btn ghost" data-act="edit-trip" data-id="${tr.id}">Edit trip</button></div>
  <div class="grid2" style="margin-top:10px">${stat('Today', rp(st.today), st.plan ? (overPlan ? 'Over the ' + rpShort(st.plan) + ' plan' : 'Plan ' + rpShort(st.plan) + ' a day') : '')}${stat('Average per day', rp(st.avg), s === 'upcoming' ? 'Not started' : `Day ${Math.max(st.elapsed, 0)} of ${st.days}`)}</div>`
    : `<button class="btn ghost block" style="margin-bottom:12px" data-act="edit-trip" data-id="${tr.id}">Edit trip</button>`}
  ${finished ? tripReportHTML(tr, st) : ''}
  <h2>What I bought <span class="muted">${st.count} item${st.count === 1 ? '' : 's'}</span></h2>
  ${byDate || '<div class="card"><div class="empty">Nothing logged on this trip yet.<br>Tap + Log expense.</div></div>'}
  ${!finished && cats.length ? `<h2>What you spent on</h2><div class="card">${cats.map(([id, v]) => `<div style="margin-bottom:9px"><div class="row"><span>${esc(cat(id).name)}</span><b>${rp(v)}</b></div>${bar((v / cmax) * 100, '')}</div>`).join('')}</div>` : ''}
  ${days.length && st.count ? `<div class="card"><b>Day by day</b><div class="trend">${days.map(x => `<div><i style="height:${Math.max(2, (x.v / dmax) * 62)}px"></i><span>${+x.d.slice(8, 10)}</span></div>`).join('')}</div></div>` : ''}
  ${tr.countries.length ? `<details class="card" style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Exchange rates</summary><div class="muted" style="margin:6px 0">Used as the default when you log. Change it per purchase if needed.</div><table class="mini">${tr.countries.map(c => `<tr><td>${esc(c.name)} (${esc(c.cur)})</td><td>Rp ${fmtNum(c.rate)}</td></tr>`).join('')}</table></details>` : ''}
  ${s === 'active' ? `<button class="btn ghost block" style="margin-top:6px" data-act="trip-finish" data-id="${tr.id}">Finish this trip now</button>` : ''}`;
}

function sheetTrip() {
  const T = U.tdraft, used = T.id && S.transactions.some(t => t.trip === T.id);
  return `<div class="head"><h3>${T.id ? 'Edit trip' : 'New trip'}</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <label class="f" style="margin-top:0">Trip name</label><input class="inp" data-t="name" value="${esc(T.name)}" placeholder="e.g. Hong Kong, Singapore & Macau">
  <div class="two"><div><label class="f">Starts</label><input class="inp" type="date" data-t="start" value="${T.start}"></div><div><label class="f">Ends</label><input class="inp" type="date" data-t="end" value="${T.end}"></div></div>
  <label class="f">Extra or total budget in IDR <span style="text-transform:none;font-weight:400">(optional)</span></label><input class="inp" data-t="budget" inputmode="numeric" value="${T.budget ? group(T.budget) : ''}" placeholder="leave empty to add up the country budgets">
  <div class="hint">Country budgets below add up to about ${rp(T.countries.reduce((s, c) => s + Math.round(parseMoney(c.budget, true) * parseRate(c.rate)), 0))}. Set each country's budget in its own currency.</div>
  <label class="f">Paid from</label><select class="inp" data-t="fund"><option value="">Not set</option>${acctOptions(T.fund, a => a.owner === 'me' && a.type !== 'investment')}</select>
  <div class="hint">Expenses you log come out of this account, and any leftover moves out of it when the trip ends.</div>
  <label class="f">Countries and exchange rates</label>
  ${T.countries.map((c, i) => `<div class="card" style="padding:10px"><div class="two"><input class="inp" data-tc="${i}:name" value="${esc(c.name)}" placeholder="Country"><input class="inp" data-tc="${i}:cur" value="${esc(c.cur)}" placeholder="Currency, e.g. HKD" autocapitalize="characters"></div>
    <div class="row top-gap"><span class="muted">Rp per 1 ${esc(c.cur || 'unit')}</span><input class="inp" style="width:150px;text-align:right" data-tc="${i}:rate" inputmode="decimal" value="${c.rate || ''}" placeholder="0"></div>
    <div class="row top-gap"><span class="muted">Budget in ${esc(c.cur || 'this currency')}</span><input class="inp" style="width:150px;text-align:right" data-tc="${i}:budget" inputmode="decimal" value="${c.budget || ''}" placeholder="optional"></div>
    <button class="link" style="color:var(--bad);margin-top:6px" data-act="trip-del-country" data-i="${i}">Remove country</button></div>`).join('')}
  <div class="chips">${TRIP_PRESETS.map((pr, i) => `<button type="button" class="chip" data-act="trip-add-country" data-i="${i}">+ ${pr.name}</button>`).join('')}<button type="button" class="chip" data-act="trip-add-country" data-i="-1">+ Other</button></div>
  <div class="hint">Use your bank's or money changer's rate. It's saved with every purchase, so old entries never change.</div>
  <div class="err" id="err"></div>
  <div class="sticky-save"><button class="btn pink block" data-act="save-trip">Save trip</button>${T.id && !used ? `<button class="btn danger block" style="margin-top:8px" data-act="delete-trip">Delete trip</button>` : ''}</div>`;
}

function tripBlock(D) {
  if (D.type !== 'expense') return '';
  const open = S.trips.filter(t => !t.closed || t.id === D.trip);
  if (!open.length) return '';
  const tr = D.trip && S.trips.find(t => t.id === D.trip);
  return `<label class="f">Trip</label><select class="inp" data-f="trip"><option value="">Not a trip expense</option>${open.map(t => `<option value="${t.id}" ${D.trip === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`
    + (tr && tr.countries.length ? `<div class="two"><div><label class="f">Country</label><select class="inp" data-f="country">${tr.countries.map(c => `<option value="${c.id}" ${D.country === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.cur)})</option>`).join('')}<option value="" ${!D.country ? 'selected' : ''}>Rupiah (IDR)</option></select></div>${D.country ? `<div><label class="f">Rp per 1 ${esc((tr.countries.find(c => c.id === D.country) || {}).cur || '')}</label><input class="inp" data-f="rate" inputmode="decimal" value="${esc(D.rate)}"></div>` : ''}</div>` : '');
}
function amtPreview(D) {
  const c = convDraft(D);
  if (c.c) return c.idr ? `${c.c.cur} ${fmtNum(c.foreign)} = ${rp(c.idr)}` : 'Enter the amount and the exchange rate';
  return c.idr ? rp(c.idr) : 'Type 50, 50k, 1,5jt or use 000';
}

/* ---------- Add / edit transaction sheet ---------- */
function newDraft(over) {
  const d = newDraftBase(over);
  if (!(over && 'trip' in over)) { const at = S.trips.find(t => tripStatus(t) === 'active'); if (at && d.type === 'expense') Object.assign(d, tripDefaults(at)); }
  else if (over.trip) { const tr = S.trips.find(x => x.id === over.trip); if (tr) Object.assign(d, tripDefaults(tr), over); }
  return d;
}
function newDraftBase(over) {
  return Object.assign({ id: null, type: 'expense', amount: '', description: '', category: '', catTouched: false, account: defaultAccount(), to: '', date: todayStr(), nw: '', merchant: '', notes: '', tags: '', person: '', direction: 'in', link: '', incomeKind: (S.incomeKinds[0] || 'Salary'), more: false, trip: '', country: '', rate: '' }, over || {});
}
function draftFromTx(t) {
  const trp = t.trip && S.trips.find(x => x.id === t.trip), cty = trp && t.cur ? (trp.countries.find(c => c.cur === t.cur && c.name === t.country) || trp.countries.find(c => c.cur === t.cur)) : null;
  return newDraft({ trip: t.trip || '', country: cty ? cty.id : '', rate: t.rate ? String(t.rate) : '', id: t.id, type: t.type, amount: t.foreign ? String(t.foreign) : group(t.amount), description: t.description || '', category: t.category || '', catTouched: true, account: t.account, to: t.to || '', date: t.date, nw: t.nw || '', merchant: t.merchant || '', notes: t.notes || '', tags: (t.tags || []).join(' '), person: t.person || '', direction: t.direction || 'in', link: t.link || '', incomeKind: t.incomeKind || 'Salary', more: !!(t.merchant || t.notes || (t.tags || []).length || t.nw) });
}
function catBoxHTML(D) {
  const freq = frequentCategories(8);
  if (D.category && !freq.some(c => c.id === D.category)) freq.unshift(cat(D.category));
  return `<div class="chips">${freq.map(c => `<button type="button" class="chip pk ${D.category === c.id ? 'on' : ''}" data-act="pick-cat" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>
  <select class="inp" data-f="category">${catOptions(D.category, 'More categories…')}</select>
  <div class="hint">${D.category ? '' : 'Leave empty to save as Unclassified and sort it later.'}</div>`;
}
function sheetTx() {
  const D = U.draft, T = TYPES.find(t => t.id === D.type);
  if (!S.accounts.some(a => !a.archived)) return `<div class="head"><h3>Add an account first</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div><p class="muted" style="font-size:15px">Transactions need an account to come from. Add a bank and an account, then come back.</p><button class="btn pink block" data-act="goto-accounts">Add an account</button>`;
  const needTo = ['transfer', 'savings', 'investment'].includes(D.type);
  const needCat = ['expense', 'refund', 'reimbursement'].includes(D.type);
  const needPerson = ['loan_given', 'loan_repaid', 'third_party'].includes(D.type);
  const out = ['expense', 'loan_given', 'transfer', 'savings', 'investment'].includes(D.type);
  const toFilter = D.type === 'investment' ? a => a.type === 'investment' : D.type === 'savings' ? a => (a.goal || a.type === 'pocket') && a.owner === 'me' : a => a.id !== D.account;
  const expenses = (D.type === 'refund' || D.type === 'reimbursement') ? S.transactions.filter(t => t.type === 'expense').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 80) : [];
  return `<div class="head"><h3>${D.id ? 'Edit' : 'New'} transaction</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <div class="chips">${TYPES.map(t => `<button type="button" class="chip ${D.type === t.id ? 'on' : ''}" data-act="pick-type" data-id="${t.id}">${t.label}</button>`).join('')}</div>
  <div class="impact">${T.impact}</div>
  <label class="f" style="margin-top:4px">Amount (${convDraft(D).c ? esc(convDraft(D).c.cur) : 'IDR'})</label>
  <input class="inp amount" id="amount" data-f="amount" inputmode="${convDraft(D).c ? 'decimal' : 'numeric'}" autocomplete="off" placeholder="0" value="${esc(D.amount)}">
  <div class="row top-gap"><span class="hint" id="amtprev">${amtPreview(D)}</span><button type="button" class="chip" data-act="add000">+000</button></div>
  <label class="f">Description</label><input class="inp" data-f="description" autocomplete="off" placeholder="${D.type === 'expense' ? 'e.g. Kopi Kenangan' : 'What was it for?'}" value="${esc(D.description)}">
  ${tripBlock(D)}
  ${D.type === 'income' ? `<label class="f">Kind of income</label><select class="inp" data-f="incomeKind">${S.incomeKinds.map(k => `<option ${k === D.incomeKind ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>` : ''}
  ${needCat ? `<label class="f">Category</label><div id="catbox">${catBoxHTML(D)}</div>` : ''}
  ${expenses.length ? `<label class="f">Original expense (optional)</label><select class="inp" data-f="link"><option value="">Not linked</option>${expenses.map(t => `<option value="${t.id}" ${D.link === t.id ? 'selected' : ''}>${shortDate(t.date)} · ${esc(t.description || cat(t.category).name)} · ${rp(t.amount)}</option>`).join('')}</select>` : ''}
  ${D.type === 'third_party' ? `<label class="f">Direction</label><select class="inp" data-f="direction"><option value="in" ${D.direction === 'in' ? 'selected' : ''}>Received into my account</option><option value="out" ${D.direction === 'out' ? 'selected' : ''}>Paid out from my account</option></select>` : ''}
  ${needPerson ? `<label class="f">Person</label><select class="inp" data-f="person"><option value="">Choose…</option>${S.people.map(p => `<option value="${p.id}" ${D.person === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="__new">+ New person…</option></select>` : ''}
  <div class="two"><div><label class="f">${needTo || out ? 'From account' : D.type === 'third_party' ? 'Account' : 'Into account'}</label><select class="inp" data-f="account">${acctOptions(D.account)}</select></div>
  <div><label class="f">Date</label><input class="inp" type="date" data-f="date" value="${D.date}"></div></div>
  ${needTo ? `<label class="f">To account</label><select class="inp" data-f="to">${acctOptions(D.to, toFilter, 'Choose…')}</select>` : ''}
  <button type="button" class="link" style="margin-top:12px" data-act="toggle-more">${D.more ? 'Hide' : 'Show'} extra details</button>
  ${D.more ? `<label class="f">Needs or wants</label><select class="inp" data-f="nw"><option value="">Auto from category</option><option value="needs" ${D.nw === 'needs' ? 'selected' : ''}>Needs</option><option value="wants" ${D.nw === 'wants' ? 'selected' : ''}>Wants</option></select>
  <label class="f">Merchant</label><input class="inp" data-f="merchant" value="${esc(D.merchant)}">
  <label class="f">Tags (space separated)</label><input class="inp" data-f="tags" value="${esc(D.tags)}">
  <label class="f">Notes</label><textarea class="inp" rows="2" data-f="notes">${esc(D.notes)}</textarea>` : ''}
  <div class="err" id="err"></div>
  <div class="sticky-save"><button class="btn pink block" data-act="save-tx">Save</button>${D.id ? `<button class="btn danger block" style="margin-top:8px" data-act="delete-tx">Delete transaction</button>` : ''}</div>`;
}
function saveTx() {
  const D = U.draft, err = m => { $('#err').textContent = m; return false; };
  const conv = convDraft(D);
  if (conv.c && !conv.rate) return err(`Enter the exchange rate (Rp per 1 ${conv.c.cur}).`);
  const amount = conv.idr;
  if (!amount) return err('Enter an amount.');
  if (!D.account) return err('Choose an account.');
  const needTo = ['transfer', 'savings', 'investment'].includes(D.type);
  if (needTo && (!D.to || D.to === D.account)) return err('Choose a different account to move the money to.');
  if (['loan_given', 'loan_repaid', 'third_party'].includes(D.type) && (!D.person || D.person === '__new')) return err('Choose who this is with.');
  if (D.type === 'third_party' && acct(D.account).owner === 'third') return err("That account already belongs to someone else. Pick one of your own accounts, or use Transfer.");
  const needCat = ['expense', 'refund', 'reimbursement'].includes(D.type);
  let category = needCat ? (D.category || (D.link ? (S.transactions.find(t => t.id === D.link) || {}).category : '') || (D.type === 'expense' ? (conv.tr ? 'travel' : 'unclassified') : '')) : '';
  if ((D.type === 'refund' || D.type === 'reimbursement') && !category && !D.link) return err('Choose the category this refund belongs to, or link the original expense.');
  const t = { id: D.id || uid(), type: D.type, amount, date: D.date || todayStr(), description: D.description.trim() || (category ? cat(category).name : typeLabel(D.type)), account: D.account };
  if (needTo) t.to = D.to;
  if (needCat) t.category = category;
  if (D.type === 'income') t.incomeKind = D.incomeKind;
  if (['loan_given', 'loan_repaid', 'third_party'].includes(D.type)) t.person = D.person;
  if (D.type === 'third_party') t.direction = D.direction;
  if (D.link && (D.type === 'refund' || D.type === 'reimbursement')) t.link = D.link;
  if (D.nw) t.nw = D.nw;
  if (conv.tr) { t.trip = conv.tr.id; if (conv.c) { t.foreign = conv.foreign; t.cur = conv.c.cur; t.rate = conv.rate; t.country = conv.c.name; } }
  if (D.merchant.trim()) t.merchant = D.merchant.trim();
  if (D.notes.trim()) t.notes = D.notes.trim();
  const tags = D.tags.split(/\s+/).filter(Boolean); if (tags.length) t.tags = tags;
  const old = D.id && S.transactions.find(x => x.id === D.id);
  if (old && old.rec) t.rec = old.rec;
  const before = snapshot();
  const i = S.transactions.findIndex(x => x.id === t.id);
  if (i >= 0) S.transactions[i] = t; else S.transactions.push(t);
  S.settings.lastAccount = D.account;
  save(); closeSheet();
  feedback(t, before, snapshot(), i >= 0);
  if (t.rec) priceCheck(t);
  return true;
}

/* ---------- Budget editor ---------- */
function sheetBudget() {
  const B = U.bdraft;
  return `<div class="head"><h3>Edit budget</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <div class="two"><div><label class="f" style="margin-top:0">Monthly take-home</label><input class="inp" data-b="salary" inputmode="numeric" value="${group(B.salary)}"></div>
  <div><label class="f" style="margin-top:0">Applies from</label><input class="inp" type="month" data-b="from" value="${B.from}"></div></div>
  <label class="f">Monthly allocations</label>
  ${buckets().map(k => `<div class="row" style="margin-bottom:8px;gap:6px"><span style="flex:1">${esc(k.name)} <span class="muted">${k.kind === 'save' ? 'saving' : ''}</span></span><input class="inp" style="width:140px;text-align:right" data-bl="${k.id}" inputmode="numeric" value="${group(B.lines[k.id] || 0)}">${String(k.id).startsWith('b-') ? `<button class="icon-btn" data-act="remove-line" data-id="${k.id}" aria-label="Remove ${esc(k.name)}">${svg('close')}</button>` : ''}</div>`).join('')}
  <button class="link" data-act="add-line">+ Add a budget line</button>
  <div class="impact" id="btotal" style="margin-top:10px">${budgetTotalText(B)}</div>
  <label class="f">Weekly allowance</label>
  <div class="row" style="margin-bottom:8px"><span style="flex:1">Per week</span><input class="inp" style="width:150px;text-align:right" data-bw="amount" inputmode="numeric" value="${group(B.weekly.amount)}"></div>
  ${guideGroups().map(g => `<div class="row" style="margin-bottom:8px"><span style="flex:1" class="muted">${g.name}</span><input class="inp" style="width:150px;text-align:right" data-bg="${g.id}" inputmode="numeric" value="${group(B.weekly.guide[g.id] || 0)}"></div>`).join('')}
  <div class="err" id="err"></div>
  <div class="sticky-save"><button class="btn pink block" data-act="save-budget">Save budget</button></div>`;
}
const budgetTotalText = B => { const t = buckets().reduce((s, k) => s + (B.lines[k.id] || 0), 0); return t === B.salary ? `Allocated ${rp(t)}. Fully matches your salary.` : t < B.salary ? `Allocated ${rp(t)}. ${rp(B.salary - t)} still unallocated.` : `Allocated ${rp(t)}. That is ${rp(t - B.salary)} more than your salary.`; };

/* ---------- Render ---------- */
function closeSheet() { U.sheet = null; U.draft = null; U.bdraft = null; U.adraft = null; render(); }
function render() {
  if (!S.settings.welcomed) {
    const ws = U.sheet === 'import' ? `<div class="overlay" data-act="overlay"><div class="sheet" role="dialog" aria-modal="true">${sheetImport()}</div></div>` : '';
    $('#app').innerHTML = viewWelcome() + ws + dialogHTML(); document.body.style.overflow = U.sheet ? 'hidden' : ''; return;
  }
  const view = { home: viewHome, tx: viewTx, budget: viewBudget, accounts: viewAccounts, more: viewMore }[U.tab]();
  const nav = [['home', 'Home', 'home'], ['tx', 'Activity', 'list'], ['add', '', 'plus'], ['budget', 'Budget', 'pie'], ['accounts', 'Accounts', 'wallet'], ['more', 'More', 'more']];
  let sheet = '';
  if (U.sheet) {
    const body = { tx: sheetTx, budget: sheetBudget, account: sheetAccount, detail: sheetAcctDetail, goal: sheetGoal, trip: sheetTrip, cat: sheetCat, rec: sheetRec, payday: sheetPayday, import: sheetImport }[U.sheet]();
    sheet = `<div class="overlay" data-act="overlay"><div class="sheet" role="dialog" aria-modal="true">${body}</div></div>`;
  }
  const keepScroll = window.scrollY;
  $('#app').innerHTML = view + `<nav class="nav"><button class="fab" data-act="new-tx" aria-label="Add transaction">${svg('plus')}</button><div class="in">${nav.filter(n => n[0] !== 'add').map(([id, label, ic]) => `<button class="${U.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}">${svg(ic)}${label}</button>`).join('')}</div></nav>` + sheet + dialogHTML();
  document.querySelectorAll('.big, .bigrp').forEach(el => { if (!el.querySelector('*')) el.innerHTML = el.innerHTML.replace(/^(-?)Rp\s?/, (m, neg) => '<span class="cur">Rp</span>' + (neg ? '\u2212' : '')); });
  document.body.style.overflow = U.sheet ? 'hidden' : '';
  document.body.classList.toggle('calm', calm()); U.dayStamp = todayStr();
  document.body.dataset.mode = U.catSel && U.tab === 'more' && U.more === 'categories' ? 'select' : (U.tab === 'more' && (U.more === 'trips' || U.more === 'trip') ? 'travel' : '');
  const ov = document.querySelectorAll('.overlay');
  ov.forEach(o => { const isDlg = o.classList.contains('dlg'), key = isDlg ? 'dialog' : U.sheet; if (U['_s' + (isDlg ? 'D' : 'S')] !== key + (isDlg ? U.dialog.msg : '')) o.classList.add('enter'); });
  U._sS = U.sheet; U._sD = U.dialog ? 'dialog' + U.dialog.msg : null;
  window.scrollTo(0, keepScroll);
  if (U.sheet === 'tx' && !U.draft.id && !U.draft.amount && U.focusAmount) { U.focusAmount = false; const el = $('#amount'); if (el) el.focus(); }
}

/* ---------- Events ---------- */
function openTx(over) { U.draft = newDraft(over); U.sheet = 'tx'; U.focusAmount = true; render(); }
async function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function ask(msg, opts) {
  return new Promise(res => { U.dialog = Object.assign({ msg, value: '', ok: 'OK', cancel: 'Cancel', input: false, danger: false }, opts || {}, { res }); if (U.dialog.select && !opts.value) U.dialog.value = U.dialog.select[0].value; render(); const i = $('#dlginput'); if (i) i.focus(); });
}
function answerDialog(v) { const d = U.dialog; U.dialog = null; render(); d.res(v); }
function dialogHTML() {
  const d = U.dialog; if (!d) return '';
  return `<div class="overlay dlg" data-act="dlg-bg"><div class="sheet dialog" role="alertdialog" aria-modal="true"><p style="margin:0 0 12px;font-weight:600">${esc(d.msg)}</p>
  ${d.input ? `<input class="inp" id="dlginput" data-dlg="1" value="${esc(d.value)}" autocomplete="off">` : ''}
  ${d.select ? `<select class="inp" id="dlgselect" data-dlg="1">${d.select.map(o => `<option value="${esc(o.value)}" ${o.value === d.value ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>` : ''}
  ${d.choices ? `<div style="display:grid;gap:8px">${d.choices.map((c, i) => `<button class="btn ${i === 0 ? 'pink' : 'ghost'}" data-act="dlg-choice" data-i="${i}">${esc(c.label)}</button>`).join('')}${d.cancel ? `<button class="link" style="padding:8px;color:var(--ink2)" data-act="dlg-cancel">${esc(d.cancel)}</button>` : ''}</div>` : ''}
  ${d.choices ? '' : `<div class="${d.cancel ? 'two' : ''}" style="margin-top:12px">${d.cancel ? `<button class="btn ghost" data-act="dlg-cancel">${esc(d.cancel)}</button>` : ''}<button class="btn ${d.danger ? '' : 'pink'}" style="${d.danger ? 'background:var(--bad)' : ''}" data-act="dlg-ok">${esc(d.ok)}</button></div>`}</div></div>`;
}

/* ---------- toasts, milestones ---------- */
let toastTimer;
function toast(msg, sub, action) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = `<div class="toast"><div style="min-width:0"><b>${esc(msg)}</b>${sub ? `<div class="toast-sub">${esc(sub)}</div>` : ''}</div>${action ? `<button data-toast-act="1">${esc(action.label)}</button>` : ''}</div>`;
  el._action = action || null; el.className = 'show';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.className = ''; }, action ? 6500 : 4200);
}
function confetti() {
  if (calm()) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const wrap = document.createElement('div'); wrap.className = 'confetti';
  const cols = ['#e5528b', '#4e342e', '#f2a623', '#f4c0d1', '#3f8f6b'];
  for (let i = 0; i < 40; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = cols[i % cols.length]; p.style.animationDelay = Math.random() * 0.4 + 's'; p.style.animationDuration = 1.6 + Math.random() * 1.2 + 's'; wrap.appendChild(p); }
  document.body.appendChild(wrap); setTimeout(() => wrap.remove(), 3400);
}
function snapshot() {
  const wk = weekStats(weekStart(todayStr())), gp = {};
  S.goals.filter(g => !g.archived).forEach(g => { gp[g.id] = goalProgress(g).current; });
  return { gp, wkPct: pct(wk.spent, wk.allowance), wkLeft: wk.remaining, rows: budgetRows(todayStr().slice(0, 7)) };
}
function feedback(t, before, after, isEdit) {
  const c = t.category ? cat(t.category) : null;
  let msg = (isEdit ? 'Updated' : 'Saved') + ' · ' + rp(t.amount), sub = '';
  if (t.type === 'expense' && t.trip) {
    const tr = S.trips.find(x => x.id === t.trip), ts = tr ? tripStats(tr) : null;
    msg = (isEdit ? 'Updated' : 'Saved') + ' · ' + (t.foreign ? `${t.cur} ${fmtNum(t.foreign)} (${rp(t.amount)})` : rp(t.amount)) + ' · ' + (c ? c.name : 'Trip');
    const cc = tr && t.country ? tr.countries.find(c => c.name === t.country) : null;
    const loc = cc && cc.budget ? `${cc.name}: ${cc.cur} ${fmtNum(cc.budget - ((ts.byCountry[cc.name] || {}).foreign || 0))} left of ${cc.cur} ${fmtNum(cc.budget)}` : '';
    toast(msg, loc || (tr ? (tripBudget(tr) ? `${tr.name}: ${rp(ts.left)} left of ${rp(tripBudget(tr))}` : `${tr.name}: ${rp(ts.spent)} spent so far`) : '')); return;
  }
  if (t.type === 'expense') {
    msg += ' · ' + (c ? c.name : 'Unclassified');
    if (c && c.bucket === 'weekly') sub = budgetFor(ymOf(t.date)).weekly.amount > 0 ? (after.wkLeft < 0 ? `Weekly allowance: ${rp(-after.wkLeft)} over (${after.wkPct}% used)` : `Weekly allowance: ${rp(after.wkLeft)} left (${after.wkPct}% used)`) : 'Set your weekly allowance in More to track it.';
    else if (c && c.bucket) { const r = after.rows.find(x => x.id === c.bucket); if (r && r.planned > 0) sub = `${r.name}: ${r.pct}% of this month's budget used`; }
    else if (!c || c.id === 'unclassified') sub = 'Saved as Unclassified. Sort it later from Home.';
  } else if (['transfer', 'savings', 'investment'].includes(t.type)) {
    msg += ' → ' + ((acct(t.to) || {}).name || '');
    const g = goal((acct(t.to) || {}).goal);
    if (t.type === 'savings' && g && g.target) sub = `${g.name}: ${rp(after.gp[g.id])} of ${rp(g.target)} (${pct(after.gp[g.id], g.target)}%)`;
    else sub = t.type === 'transfer' ? 'Internal transfer. Not counted as spending.' : 'An asset transfer, not spending.';
  } else if (t.type === 'income') { msg += ' income'; sub = 'This month: ' + rp(monthStats(t.date.slice(0, 7)).income); }
  else sub = typeLabel(t.type);
  if (t.type === 'expense' && c && c.bucket === 'weekly') {
    if (before.wkPct <= 100 && after.wkPct > 100) sub += ' · Over the weekly allowance. No stress, adjust next week.';
    else if (before.wkPct < 90 && after.wkPct >= 90) sub += ' · Heads up: 90% used.';
    else if (before.wkPct < 75 && after.wkPct >= 75) sub += ' · Heads up: 75% used.';
  }
  toast(msg, sub);
  setTimeout(() => milestones(before, after), 700);
}
async function milestones(before, after) {
  for (const g of S.goals.filter(x => !x.archived && x.target)) {
    const b = pct(before.gp[g.id] || 0, g.target), a = pct(after.gp[g.id] || 0, g.target);
    const crossed = [100, 75, 50, 25].find(m => b < m && a >= m);
    if (!crossed) continue;
    if (crossed < 100) { setTimeout(() => toast(`${crossed}% of ${g.name}`, `${rp(after.gp[g.id])} saved of ${rp(g.target)}. Keep going.`), 2600); continue; }
    confetti();
    await ask(`${g.name} reached its target of ${rp(g.target)}!`, { cancel: null, ok: 'Amazing' });
    if (g.monthly > 0) {
      const others = S.goals.filter(x => !x.archived && x.id !== g.id);
      const choices = others.map(o => ({ label: 'Send it to ' + o.name, value: o.id })).concat([{ label: 'Keep contributing here', value: 'keep' }, { label: 'Decide later', value: 'later' }]);
      const pick = await ask(`Where should ${g.name}'s monthly ${rp(g.monthly)} go next? Nothing changes until you choose.`, { choices, cancel: null });
      if (pick && pick !== 'keep' && pick !== 'later') {
        const o = goal(pick); o.monthly = (o.monthly || 0) + g.monthly; const moved = g.monthly; g.monthly = 0; save(); render();
        toast('Monthly contribution moved', `${rp(moved)} now goes to ${o.name}. Update your budget lines if needed.`);
      }
    }
  }
}

/* ---------- removing accounts and banks ---------- */
function moveOptions(from, owner, notInst) {
  return S.accounts.filter(x => x.id !== from.id && !x.archived && x.owner === owner && (!notInst || x.inst !== notInst) && (x.type !== 'investment' || from.type === 'investment'))
    .sort((a, b) => (b.inst === from.inst) - (a.inst === from.inst))
    .map(x => ({ label: `${x.name} (${x.inst})`, value: x.id }));
}
const mkMove = (from, to, bal) => ({ id: uid(), type: 'transfer', amount: bal, date: todayStr(), description: `Moved from ${from.name} (removed)`, account: from.id, to });
async function removeAccountFlow(id) {
  const a = acct(id); if (!a) return;
  const bal = balance(id), used = S.transactions.some(t => t.account === id || t.to === id), created = []; let dest = null;
  if (bal < 0) { toast("Can't remove it yet", `${a.name} has a negative balance (${rp(bal)}). Fix it with a transaction first.`); return; }
  if (bal > 0) {
    const opts = moveOptions(a, a.owner);
    if (!opts.length) { toast('Nowhere to move the money', `Add another account first, then remove ${a.name}.`); return; }
    dest = await ask(`${a.name} still holds ${rp(bal)}. Move it to:`, { select: opts, ok: 'Move and remove' });
    if (!dest) return;
    const t = mkMove(a, dest, bal); S.transactions.push(t); created.push(t.id);
  } else if (!(await ask(`Remove ${a.name}? ${used ? 'Its history is kept under Archived.' : 'It has no history, so it will be deleted.'}`, { ok: 'Remove', danger: true }))) return;
  const deleted = !used && bal === 0 && !a.opening;
  if (deleted) S.accounts = S.accounts.filter(x => x.id !== id); else a.archived = true;
  save(); render();
  toast('Removed ' + a.name, bal > 0 ? `${rp(bal)} moved to ${acct(dest).name}.` : '', { label: 'Undo', fn: () => {
    if (deleted) S.accounts.push(a); else delete a.archived;
    S.transactions = S.transactions.filter(t => !created.includes(t.id)); save(); render(); toast('Restored', a.name);
  } });
}
async function removeInstFlow(inst) {
  const list = S.accounts.filter(a => a.inst === inst && !a.archived);
  if (list.some(a => balance(a.id) < 0)) { toast("Can't remove it yet", 'An account here has a negative balance. Fix it first.'); return; }
  const tot = { me: 0, third: 0 }, dests = {}, created = [];
  list.forEach(a => { tot[a.owner] += balance(a.id); });
  for (const o of ['me', 'third']) {
    if (!tot[o]) continue;
    const opts = S.accounts.filter(x => x.inst !== inst && !x.archived && x.owner === o && x.type !== 'investment').map(x => ({ label: `${x.name} (${x.inst})`, value: x.id }));
    if (!opts.length) { toast('Nowhere to move the money', `Add another ${o === 'me' ? 'account of yours' : "account for other people's money"} first.`); return; }
    const d = await ask(`${o === 'me' ? 'Your money' : "Other people's money"} in ${inst} (${rp(tot[o])}) will move to:`, { select: opts, ok: 'Move and remove' });
    if (!d) return; dests[o] = d;
  }
  if (!tot.me && !tot.third && !(await ask(`Remove ${inst}${list.length ? ` and its ${list.length} empty account${list.length > 1 ? 's' : ''}` : ''}? History is kept.`, { ok: 'Remove', danger: true }))) return;
  list.forEach(a => { const b = balance(a.id); if (b > 0) { const t = mkMove(a, dests[a.owner], b); S.transactions.push(t); created.push(t.id); } });
  const deleted = [], archived = [], idx = S.institutions.indexOf(inst);
  list.forEach(a => { if (!S.transactions.some(t => t.account === a.id || t.to === a.id) && !a.opening) deleted.push(a); else { a.archived = true; archived.push(a); } });
  S.accounts = S.accounts.filter(a => !deleted.includes(a)); S.institutions = S.institutions.filter(i => i !== inst); delete U.open[inst];
  save(); render();
  toast('Removed ' + inst, (tot.me + tot.third) ? `${rp(tot.me + tot.third)} moved to your other accounts.` : '', { label: 'Undo', fn: () => {
    if (idx >= 0) S.institutions.splice(idx, 0, inst); else S.institutions.push(inst);
    deleted.forEach(a => S.accounts.push(a)); archived.forEach(a => delete a.archived);
    S.transactions = S.transactions.filter(t => !created.includes(t.id)); save(); render(); toast('Restored', inst);
  } });
}

/* ---------- welcome, backups, sheet sync ---------- */
function viewWelcome() {
  return `<div class="welcome"><img src="icon-192.png?v=2" alt="" width="72" height="72" style="border-radius:18px">
  <h1 style="margin-top:14px">Welcome</h1>
  <p class="muted" style="font-size:15px;line-height:1.5">A private money tracker. Everything you enter stays on this device. Nothing is sent anywhere unless you set up a backup yourself.</p>
  <label class="f">What should I call you?</label><input class="inp" data-wn="name" value="${esc(U.wname || '')}" placeholder="Your name" autocomplete="given-name">
  <button class="btn pink block" style="margin-top:16px" data-act="welcome-start">Start fresh</button>
  <button class="btn ghost block" style="margin-top:10px" data-act="welcome-import">I have a backup file</button>
  <input type="file" id="welcomefile" accept="application/json" style="display:none">
  <div class="hint" style="margin-top:14px">Next you will add your banks, budget and goals. It takes a couple of minutes and you can change everything later under More.</div>${markHTML()}</div>`;
}

function applyBackup(d) {
  S = Object.assign(seedState(), d); migrate(); S.settings.welcomed = true; save();
  U.more = null; U.tab = 'home'; U.sheet = null; U.draft = null; render();
}
function importFile(file) {
  const r = new FileReader();
  r.onload = async () => {
    let d; try { d = JSON.parse(r.result); if (!d.accounts || !d.transactions) throw 0; } catch (x) { await ask('That file is not a valid backup.', { cancel: null }); return; }
    if (S.settings.welcomed && !(await ask('Replace all current data with this backup?', { ok: 'Replace', danger: true }))) return;
    applyBackup(d); toast('Backup imported', `${S.transactions.length} transactions loaded.`);
  };
  r.readAsText(file);
}

function exportDueMonth() {
  const prev = addMonths(todayStr().slice(0, 7), -1);
  return S.transactions.some(t => ymOf(t.date) === prev) && !(S.settings.exports || {})[prev] ? prev : null;
}
async function doExport() {
  await download('money-backup-' + todayStr() + '.json', JSON.stringify(S, null, 2), 'application/json');
  const cur = todayStr().slice(0, 7), stamp = new Date().toISOString();
  new Set(S.transactions.map(t => ymOf(t.date))).forEach(m => { if (m < cur) S.settings.exports[m] = stamp; });
  S.settings.lastBackupAt = Date.now(); save(); render();
  toast('Backup file saved', 'Check your Downloads. Keep a copy somewhere safe, like your cloud drive.');
}
async function promptExport() {
  if (!S.settings.welcomed || U.dialog) return;
  const prev = exportDueMonth(); if (!prev) return;
  const forced = +todayStr().slice(8, 10) > 7;
  if (Date.now() < (S.settings.exportSnooze || 0)) return;
  S.settings.exportSnooze = Date.now() + 20 * 3600 * 1000; save();
  const pick = await ask(`Time to back up ${ymLabel(prev)}. Export your data file and keep a copy somewhere safe, like your cloud drive or an email to yourself.`, { choices: [{ label: `Export ${ymLabel(prev)} now`, value: 'now' }, forced ? { label: 'I already saved a copy', value: 'done' } : { label: 'Remind me tomorrow', value: 'later' }], cancel: null });
  if (pick === 'now') await doExport();
  else if (pick === 'done') { S.settings.exports[prev] = new Date().toISOString(); save(); render(); }
  else { S.settings.exportSnooze = Date.now() + 20 * 3600 * 1000; save(); }
}

const SHEET_KEY = 'money.sheet';
const sheetCfg = () => { try { return JSON.parse(localStorage.getItem(SHEET_KEY)) || {}; } catch (e) { return {}; } };
const setSheetCfg = c => { try { localStorage.setItem(SHEET_KEY, JSON.stringify(c)); } catch (e) { /* ignore */ } };
async function sheetCall(payload) {
  const c = sheetCfg();
  if (!c.url) throw new Error('Paste your Web app URL first.');
  let res;
  try { res = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token: c.token || '' }, payload)), redirect: 'follow' }); }
  catch (e) { throw new Error('Could not reach the sheet. Check your internet and the URL.'); }
  let j; try { j = JSON.parse(await res.text()); } catch (e) { throw new Error('The sheet did not answer correctly. Check the URL, and that access is set to Anyone.'); }
  if (!j.ok) throw new Error(j.error === 'bad token' ? 'The secret word does not match the one in your script.' : (j.error || 'The sheet refused the request.'));
  return j;
}
function sheetRows() {
  const safe = v => (typeof v === 'string' && /^[=+\-@]/.test(v) ? ' ' + v : v == null ? '' : v);
  const head = ['Date', 'Type', 'Amount (IDR)', 'Description', 'Category', 'Account', 'To account', 'Currency', 'Foreign amount', 'Rate', 'Trip', 'Country', 'Person', 'Needs or wants', 'Notes'];
  const rows = [...S.transactions].sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, typeLabel(t.type), t.amount, t.description || '', t.category ? cat(t.category).name : '', (acct(t.account) || {}).name || '', t.to ? (acct(t.to) || {}).name || '' : '', t.cur || '', t.foreign || '', t.rate || '', t.trip ? (S.trips.find(x => x.id === t.trip) || {}).name || '' : '', t.country || '', t.person ? person(t.person) : '', t.nw || '', t.notes || ''].map(safe));
  return [head, ...rows];
}
async function sheetBackup(manual) {
  const c = sheetCfg();
  try {
    await sheetCall({ action: 'save', data: JSON.stringify(S), rows: sheetRows() });
    c.lastAt = Date.now(); c.lastError = ''; setSheetCfg(c);
    if (manual) toast('Backed up to your sheet', S.transactions.length + ' transactions saved.');
  } catch (e) { c.lastError = e.message; setSheetCfg(c); if (manual) toast('Backup failed', e.message); }
}
let sheetTimer;
function scheduleSheetBackup() {
  const c = sheetCfg();
  if (!c.url || !c.auto || !navigator.onLine) return;
  clearTimeout(sheetTimer); sheetTimer = setTimeout(() => sheetBackup(false), 15000);
}

function tripCountriesHTML(tr, st) {
  const idrOnly = st.byCountry['Rupiah'];
  if (!tr.countries.length && !idrOnly) return '';
  return `<h2>By country</h2>` + tr.countries.map(c => {
    const v = st.byCountry[c.name] || { idr: 0, foreign: 0 }, left = (c.budget || 0) - v.foreign, p = c.budget ? pct(v.foreign, c.budget) : 0;
    return `<div class="card"><div class="row"><b>${esc(c.name)}</b><span class="muted">${esc(c.cur)}</span></div>
      <div class="big" style="font-size:20px">${esc(c.cur)} ${fmtNum(v.foreign)}${c.budget ? ` <span class="muted" style="font-size:14px;font-weight:400">of ${esc(c.cur)} ${fmtNum(c.budget)}</span>` : ''}</div>
      ${c.budget ? bar(p) + `<div class="row top-gap muted"><span>${left >= 0 ? esc(c.cur) + ' ' + fmtNum(left) + ' left' : 'Over by ' + esc(c.cur) + ' ' + fmtNum(-left)}</span><span>≈ ${rp(v.idr)} spent</span></div>` : `<div class="muted">≈ ${rp(v.idr)} spent</div>`}</div>`;
  }).join('') + (idrOnly ? `<div class="card"><div class="row"><b>Rupiah purchases</b><b>${rp(idrOnly.idr)}</b></div></div>` : '');
}


const actions = {
  tab: el => { U.tab = el.dataset.tab; U.more = null; U.sheet = null; window.scrollTo(0, 0); render(); },
  more: el => { U.more = el.dataset.v || null; window.scrollTo(0, 0); render(); },
  month: el => { U.month = addMonths(U.month, +el.dataset.n); render(); },
  week: el => { U.week = addDays(U.week, 7 * +el.dataset.n); render(); },
  btab: el => { U.budgetTab = el.dataset.v; render(); },
  'goto-week': () => { U.tab = 'budget'; U.budgetTab = 'week'; U.week = weekStart(todayStr()); render(); },
  'new-tx': () => openTx(),
  'edit-tx': el => { const t = S.transactions.find(x => x.id === el.dataset.id); if (t) { U.draft = draftFromTx(t); U.sheet = 'tx'; render(); } },
  close: () => closeSheet(),
  overlay: (el, e) => { if (e.target === el) closeSheet(); },
  'pick-type': el => { U.draft.type = el.dataset.id; if (!['expense', 'refund', 'reimbursement'].includes(U.draft.type)) { /* keep */ } render(); },
  'pick-cat': el => { U.draft.category = el.dataset.id; U.draft.catTouched = true; $('#catbox').innerHTML = catBoxHTML(U.draft); },
  add000: () => { const el = $('#amount'); el.value = (el.value || '0') + '000'; U.draft.amount = el.value; $('#amtprev').textContent = amtPreview(U.draft); el.focus(); },
  'toggle-more': () => { U.draft.more = !U.draft.more; render(); },
  'save-tx': () => saveTx(),
  'dlg-ok': () => answerDialog(U.dialog.input || U.dialog.select ? U.dialog.value : true),
  'dlg-cancel': () => answerDialog(U.dialog.input || U.dialog.select ? null : false),
  'dlg-bg': (el, e) => { if (e.target === el && U.dialog.cancel) answerDialog(U.dialog.input || U.dialog.select ? null : false); },
  'dlg-choice': el => answerDialog(U.dialog.choices[+el.dataset.i].value),
  'delete-tx': async () => {
    if (!(await ask('Delete this transaction?', { ok: 'Delete', danger: true }))) return;
    const gone = S.transactions.find(t => t.id === U.draft.id);
    S.transactions = S.transactions.filter(t => t.id !== U.draft.id); save(); closeSheet();
    toast('Deleted', gone ? rp(gone.amount) + ' · ' + (gone.description || typeLabel(gone.type)) : '', { label: 'Undo', fn: () => { S.transactions.push(gone); save(); render(); toast('Restored', ''); } });
  },
  'open-trip': el => { U.tab = 'more'; U.more = 'trip'; U.trip = el.dataset.id; window.scrollTo(0, 0); render(); },
  'trip-log': el => openTx({ type: 'expense', trip: el.dataset.id }),
  'new-trip': () => { const n = todayStr(); U.tdraft = { id: null, name: '', start: n, end: addDays(n, 6), budget: 0, fund: (acct('krom-hk') && !acct('krom-hk').archived) ? 'krom-hk' : '', countries: [] }; U.sheet = 'trip'; render(); },
  'edit-trip': el => { U.tdraft = JSON.parse(JSON.stringify(S.trips.find(t => t.id === el.dataset.id))); U.tdraft.fund = U.tdraft.fund || ''; U.sheet = 'trip'; render(); },
  'trip-add-country': el => { const pr = TRIP_PRESETS[+el.dataset.i] || { name: '', cur: '' }; U.tdraft.countries.push({ id: 'c-' + uid(), name: pr.name, cur: pr.cur, rate: '' }); render(); },
  'trip-del-country': el => { U.tdraft.countries.splice(+el.dataset.i, 1); render(); },
  'save-trip': () => {
    const T = U.tdraft, err = m => { $('#err').textContent = m; };
    if (!T.name.trim()) return err('Give the trip a name.');
    if (!T.start || !T.end || T.end < T.start) return err('Check the dates. The end should be on or after the start.');
    const cs = T.countries.map(c => ({ id: c.id, name: String(c.name).trim(), cur: String(c.cur).trim().toUpperCase(), rate: parseRate(c.rate), budget: parseMoney(c.budget, true) }));
    for (const c of cs) { if (!c.name || !c.cur) return err('Each country needs a name and a currency code.'); if (!c.rate) return err(`Enter the exchange rate for ${c.name} (Rp per 1 ${c.cur}).`); }
    const rec = { id: T.id || 't-' + uid(), name: T.name.trim(), start: T.start, end: T.end, budget: T.budget || 0, fund: T.fund || '', countries: cs };
    const i = S.trips.findIndex(x => x.id === rec.id);
    if (i >= 0) S.trips[i] = Object.assign({}, S.trips[i], rec); else S.trips.push(rec);
    save(); closeSheet(); if (!T.id) { U.tab = 'more'; U.more = 'trip'; U.trip = rec.id; render(); }
    toast('Trip saved', rec.name + (tripStatus(rec) === 'active' ? '. It now shows on Home.' : tripStatus(rec) === 'upcoming' ? '. It will show on Home as it gets close.' : ''));
  },
  'delete-trip': async () => { if (await ask('Delete this trip?', { ok: 'Delete', danger: true })) { S.trips = S.trips.filter(t => t.id !== U.tdraft.id); save(); closeSheet(); U.more = 'trips'; render(); } },
  'trip-finish': async el => { if (await ask('Finish this trip now? You will get the trip report.', { ok: 'Finish' })) { const tr = S.trips.find(t => t.id === el.dataset.id); tr.end = todayStr() < tr.end ? todayStr() : tr.end; tr.finished = true; save(); render(); toast('Trip finished', 'Your report is ready below.'); } },
  'trip-leftover': async el => {
    const tr = S.trips.find(t => t.id === el.dataset.id), left = tripLeftover(tr);
    const opts = S.accounts.filter(a => a.owner === 'me' && !a.archived && a.id !== tr.fund && a.type !== 'investment').sort((a, b) => (b.inst === acct(tr.fund).inst) - (a.inst === acct(tr.fund).inst)).map(a => ({ label: `${a.name} (${a.inst})`, value: a.id }));
    if (!opts.length) { toast('Nowhere to move it', 'Add another account first.'); return; }
    const dest = await ask(`Move the leftover ${rp(left)} from ${acct(tr.fund).name} to:`, { select: opts, ok: 'Move and close trip' });
    if (!dest) return;
    const t = { id: uid(), type: 'transfer', amount: left, date: todayStr(), description: 'Leftover from ' + tr.name, account: tr.fund, to: dest };
    const prevClosed = tr.closed; S.transactions.push(t); tr.closed = true; tr.leftover = { amount: left, to: dest, date: todayStr(), txId: t.id }; save(); render();
    toast('Leftover moved', `${rp(left)} → ${acct(dest).name}. Trip closed.`, { label: 'Undo', fn: () => { S.transactions = S.transactions.filter(x => x.id !== t.id); tr.closed = !!prevClosed; delete tr.leftover; save(); render(); toast('Undone', ''); } });
  },
  'trip-close': async el => {
    const tr = S.trips.find(t => t.id === el.dataset.id), left = tripLeftover(tr);
    if (!(await ask(left > 0 ? `Close the trip and keep ${rp(left)} where it is?` : 'Close this trip?', { ok: 'Close trip' }))) return;
    tr.closed = true; tr.leftover = { amount: left, kept: true, date: todayStr() }; save(); render(); toast('Trip closed', tr.name, { label: 'Undo', fn: () => { tr.closed = false; delete tr.leftover; save(); render(); } });
  },
  'export-report': () => download('report-' + U.month + '.txt', reportText(reportData(U.month)), 'text/plain'),
  'goto-more': el => { U.tab = 'more'; U.more = el.dataset.v || null; window.scrollTo(0, 0); render(); },
  'open-travel': () => { U.tab = 'more'; U.more = 'trips'; window.scrollTo(0, 0); render(); },
  'open-payday': () => { U.pdraft = newPayday(); U.sheet = 'payday'; render(); },
  'save-payday': () => savePayday(),
  'pd-add': () => { U.pdraft.rows.push({ id: uid(), label: '', amount: 0, to: '' }); render(); },
  'pd-del': el => { U.pdraft.rows.splice(+el.dataset.i, 1); render(); },
  'dismiss-alert': el => { S.settings.dismissed[el.dataset.k] = true; save(); render(); },
  'new-rec': () => { U.rdraft = newRecDraft(); U.sheet = 'rec'; render(); },
  'edit-rec': el => { const r = S.recurring.find(x => x.id === el.dataset.id); U.rdraft = { id: r.id, name: r.name, amount: r.amount, category: r.category, account: r.account, day: r.day, start: r.start, active: r.active }; U.sheet = 'rec'; render(); },
  'save-rec': () => saveRec(),
  'delete-rec': async () => { const R = U.rdraft; if (!(await ask(`Remove "${R.name}"? Entries already logged stay.`, { ok: 'Remove', danger: true }))) return; S.recurring = S.recurring.filter(x => x.id !== R.id); save(); closeSheet(); toast('Removed', R.name); },
  'alerts-more': () => { U.alertsAll = !U.alertsAll; render(); },
  'toggle-filters': () => { U.showFilters = !U.showFilters; render(); },
  'home-simple': () => { S.settings.home = { cats: false, trend: false, top: false, accts: false }; save(); render(); toast('Home simplified', 'Hidden sections can be switched back on below.'); },
  'home-all': () => { S.settings.home = {}; save(); render(); toast('Showing everything', ''); },
  'goto-accounts': () => { U.sheet = null; U.draft = null; U.tab = 'accounts'; U.more = null; render(); },
  'welcome-start': () => { S.settings.name = (U.wname || '').trim(); S.settings.welcomed = true; save(); U.tab = 'accounts'; render(); toast('Welcome' + (S.settings.name ? ', ' + S.settings.name : ''), 'Start by adding your first bank.'); },
  'welcome-import': () => openImport(),
  'import-sheet': () => openImport(),
  'imp-go': () => impApply(),
  'imp-again': () => { U.imp = null; render(); },
  'imp-sample': () => download('money-import-sample.csv', impSample(), 'text/csv'),
  'export-json': () => doExport(),
  'edit-line': async el => {
    const k = S.buckets.find(b => b.id === el.dataset.id);
    const pick = await ask(k.name, { choices: [{ label: 'Rename', value: 'rename' }].concat(k.id === 'weekly' ? [] : [{ label: 'Remove', value: 'remove' }]), cancel: 'Cancel' });
    if (pick === 'rename') { const n = ((await ask('Rename budget line', { input: true, value: k.name, ok: 'Save' })) || '').trim(); if (n) { k.name = n; save(); render(); } }
    else if (pick === 'remove' && await ask(`Remove "${k.name}"? Past months keep their history.`, { ok: 'Remove', danger: true })) { k.archived = true; save(); render(); toast('Line removed', k.name, { label: 'Undo', fn: () => { delete k.archived; save(); render(); } }); }
  },
  'add-line-page': async () => {
    const name = ((await ask('Name of the new budget line?', { input: true, ok: 'Next' })) || '').trim(); if (!name) return;
    const kind = await ask(`Is "${name}" money you spend, or money you set aside?`, { choices: [{ label: 'Spending (e.g. dining out)', value: 'spend' }, { label: 'Saving (goes to a goal)', value: 'save' }], cancel: 'Cancel' });
    if (!kind) return; S.buckets.push({ id: 'b-' + uid(), name, kind }); save(); render(); toast('Line added', name + '. Set its amount in Budget → Edit.');
  },
  'rename-guide': async el => { const g = S.guideGroups.find(x => x.id === el.dataset.id); const n = ((await ask('Rename group', { input: true, value: g.name, ok: 'Save' })) || '').trim(); if (n) { g.name = n; save(); render(); } },
  'add-guide': async () => { const n = ((await ask('Name of the new group?', { input: true, ok: 'Add' })) || '').trim(); if (!n) return; S.guideGroups.push({ id: 'gg-' + uid(), name: n }); save(); render(); },
  'del-guide': async el => {
    const g = S.guideGroups.find(x => x.id === el.dataset.id);
    if (!(await ask(`Remove "${g.name}"? Its categories become ungrouped.`, { ok: 'Remove', danger: true }))) return;
    S.guideGroups = S.guideGroups.filter(x => x.id !== g.id); S.categories.forEach(c => { if (c.wg === g.id) c.wg = null; }); save(); render();
  },
  'new-cat': () => { U.cdraft = { id: null, name: '', group: 'Wants', newGroup: '', bucket: '', wg: '' }; U.sheet = 'cat'; render(); },
  'edit-cat': el => { const c = cat(el.dataset.id); U.cdraft = { ...c, bucket: c.bucket || '', wg: c.wg || '', newGroup: '' }; U.sheet = 'cat'; render(); },
  'save-cat': () => {
    const C = U.cdraft, err = m => { $('#err').textContent = m; };
    if (!C.name.trim()) return err('Give the category a name.');
    const grp = C.group === '__new' ? (C.newGroup || '').trim() : C.group;
    if (!grp) return err('Enter a name for the new group.');
    const rec = { name: C.name.trim(), group: grp, bucket: C.bucket || null, wg: C.bucket === 'weekly' ? (C.wg || null) : null };
    if (C.id) Object.assign(cat(C.id), rec); else S.categories.splice(S.categories.length - 1, 0, Object.assign({ id: 'c-' + uid(), custom: true }, rec));
    save(); closeSheet(); toast('Category saved', rec.name);
  },
  'delete-cat': async () => { const C = U.cdraft; U.sheet = null; U.cdraft = null; render(); await deleteCats([C.id]); },
  'cat-select': () => { U.catSel = U.catSel ? null : new Set(); render(); },
  'cat-pick': el => { const id = el.dataset.id; if (U.catSel.has(id)) U.catSel.delete(id); else U.catSel.add(id); render(); },
  'cat-all': () => { const all = S.categories.filter(c => c.id !== 'unclassified').map(c => c.id); U.catSel = U.catSel && U.catSel.size === all.length ? new Set() : new Set(all); render(); },
  'cat-del-sel': () => deleteCats([...U.catSel]),
  'restore-cat': () => { const c = cat(U.cdraft.id); delete c.archived; save(); closeSheet(); toast('Category restored', c.name); },
  'person-menu': async el => {
    const p = S.people.find(x => x.id === el.dataset.id);
    const used = S.transactions.some(t => t.person === p.id) || (S.receivablesOpening || {})[p.id] || S.accounts.some(a => a.person === p.id);
    const pick = await ask(p.name, { choices: [{ label: 'Rename', value: 'rename' }, { label: 'Set what they owed me at the start', value: 'opening' }].concat(used ? [] : [{ label: 'Remove', value: 'remove' }]), cancel: 'Cancel' });
    if (pick === 'rename') { const n = ((await ask('Rename', { input: true, value: p.name, ok: 'Save' })) || '').trim(); if (n) { p.name = n; save(); render(); } }
    else if (pick === 'opening') { const v = await ask(`How much did ${p.name} owe you at the start?`, { input: true, value: group((S.receivablesOpening || {})[p.id] || 0), ok: 'Save' }); if (v !== null && v !== undefined) { S.receivablesOpening[p.id] = parseAmt(v); save(); render(); } }
    else if (pick === 'remove') { S.people = S.people.filter(x => x.id !== p.id); save(); render(); toast('Removed', p.name); }
  },
  'add-person': async () => { const n = ((await ask('Name of the person?', { input: true, ok: 'Add' })) || '').trim(); if (!n) return; S.people.push({ id: 'p-' + uid(), name: n }); save(); render(); },
  'income-menu': async el => {
    const i = +el.dataset.i, k = S.incomeKinds[i];
    const pick = await ask(k, { choices: [{ label: 'Rename', value: 'rename' }].concat(S.incomeKinds.length > 1 ? [{ label: 'Remove', value: 'remove' }] : []), cancel: 'Cancel' });
    if (pick === 'rename') { const n = ((await ask('Rename income type', { input: true, value: k, ok: 'Save' })) || '').trim(); if (n) { S.incomeKinds[i] = n; S.transactions.forEach(t => { if (t.incomeKind === k) t.incomeKind = n; }); save(); render(); } }
    else if (pick === 'remove') { S.incomeKinds.splice(i, 1); save(); render(); }
  },
  'add-income': async () => { const n = ((await ask('Name of the income type?', { input: true, ok: 'Add' })) || '').trim(); if (!n || S.incomeKinds.includes(n)) return; S.incomeKinds.push(n); save(); render(); },
  'sheet-backup': async () => { await sheetBackup(true); render(); },
  'sheet-restore': async () => {
    try {
      const j = await sheetCall({ action: 'load' }), d = JSON.parse(j.data);
      if (!d.accounts || !d.transactions) throw new Error('The backup in the sheet looks damaged.');
      if (await ask('Replace all data on this device with the backup from your sheet?', { ok: 'Replace', danger: true })) { applyBackup(d); toast('Restored from your sheet', `${S.transactions.length} transactions.`); }
    } catch (e) { toast('Restore failed', e.message); }
  },
  'copy-script': async () => { try { await navigator.clipboard.writeText(APPS_SCRIPT); toast('Script copied', 'Paste it into Apps Script.'); } catch (e) { const ta = $('#scriptbox'); if (ta) { ta.focus(); ta.select(); } toast('Select and copy', 'Long-press the box and choose Copy.'); } },
  'toggle-inst': el => { U.open[el.dataset.inst] = !U.open[el.dataset.inst]; render(); },
  'new-inst': async () => {
    const name = ((await ask('Name of the new bank or institution?', { input: true, ok: 'Add' })) || '').trim();
    if (!name) return;
    if (instList().some(i => i.toLowerCase() === name.toLowerCase())) { toast('Already there', name); return; }
    S.institutions.push(name); U.open[name] = true; save(); render(); toast('Bank added', name + '. Add its first pocket or account.');
  },
  'new-pocket': el => { U.adraft = { id: null, name: '', inst: el.dataset.inst, type: 'pocket', opening: 0, owner: 'me', goal: '', note: '' }; U.sheet = 'account'; render(); },
  'unarchive-account': () => { const a = acct(U.adraft.id); delete a.archived; save(); closeSheet(); toast('Account restored', a.name); },
  'new-goal': () => { U.gdraft = { id: null, name: '', type: 'savings', target: 0, monthly: 0, due: '', bucket: '__new', pocket: '' }; U.sheet = 'goal'; render(); },
  'edit-goal': el => { const g = goal(el.dataset.id); U.gdraft = { ...g, due: g.due || '', pocket: '' }; U.sheet = 'goal'; render(); },
  'save-goal': () => {
    const G = U.gdraft, err = m => { $('#err').textContent = m; };
    if (!G.name.trim()) return err('Give the goal a name.');
    if (G.type === 'sinking' && !G.target) return err('A sinking fund needs a target amount.');
    if (G.type === 'sinking' && !G.due) return err('Choose the date the money is needed.');
    const gid = G.id || 'g-' + uid(), ex = G.id ? goal(G.id) : null;
    const monthlyVal = G.type === 'sinking' ? goalMonthly({ type: 'sinking', target: G.target, due: G.due }, ex ? goalProgress(ex).current : 0) : (G.monthly || 0);
    let bucket = G.bucket;
    if (bucket === '__new') { const bid = 'b-' + uid(); S.buckets.push({ id: bid, name: G.name.trim(), kind: 'save' }); addBudgetLine(bid, monthlyVal); bucket = bid; }
    const rec = { id: gid, name: G.name.trim(), type: G.type, target: G.target || 0, monthly: monthlyVal, bucket: bucket || 'recovery' };
    if (G.type === 'sinking') rec.due = G.due;
    const i = S.goals.findIndex(g => g.id === gid);
    if (i >= 0) S.goals[i] = Object.assign({}, S.goals[i], rec); else S.goals.push(rec);
    if (!G.id && G.pocket) S.accounts.push({ id: uid(), name: rec.name + ' pocket', inst: G.pocket, type: 'pocket', opening: 0, owner: 'me', goal: gid, note: '' });
    save(); closeSheet();
    toast('Goal saved', rec.name + (G.pocket ? ' · pocket created in ' + G.pocket : '') + (G.bucket === '__new' ? ' · new budget line added from this month' : ''));
  },
  'archive-goal': async () => { if (await ask('Archive this goal? Its history and linked pockets stay.', { ok: 'Archive', danger: true })) { goal(U.gdraft.id).archived = true; save(); closeSheet(); toast('Goal archived', ''); } },
  'add-line': async () => {
    const name = ((await ask('Name of the new budget line?', { input: true, ok: 'Next' })) || '').trim();
    if (!name) return;
    const kind = await ask(`Is "${name}" money you spend, or money you set aside?`, { choices: [{ label: 'Spending (e.g. dining out)', value: 'spend' }, { label: 'Saving (goes to a goal)', value: 'save' }], cancel: null });
    if (!kind) return;
    const id = 'b-' + uid(); S.buckets.push({ id, name, kind }); U.bdraft.lines[id] = 0; save(); render();
  },
  'remove-line': el => { const b = S.buckets.find(x => x.id === el.dataset.id); if (b) { b.archived = true; delete U.bdraft.lines[b.id]; save(); render(); } },
  'clear-filters': () => { U.filters = { q: '', type: '', acct: '', cat: '', nw: '' }; render(); },
  'show-unclassified': () => { U.tab = 'tx'; U.filters = { q: '', type: 'expense', acct: '', cat: 'unclassified', nw: '' }; render(); },
  'export-csv': () => download('transactions-' + todayStr() + '.csv', toCSV(), 'text/csv'),
  'import-json': () => $('#importfile').click(),
  'reset-all': async () => { if (await ask('Erase ALL data on this device? Export a backup first.', { ok: 'Continue', danger: true }) && await ask('Really erase everything? This cannot be undone.', { ok: 'Erase all', danger: true })) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } load(); U.more = null; render(); } },
  'edit-budget': () => { const b = budgetFor(U.month); U.bdraft = JSON.parse(JSON.stringify(b)); U.bdraft.from = U.month; U.sheet = 'budget'; render(); },
  'save-budget': () => {
    const B = U.bdraft; if (!B.from) { $('#err').textContent = 'Choose the month it applies from.'; return; }
    const i = S.budgets.findIndex(x => x.from === B.from);
    if (i >= 0) S.budgets[i] = B; else S.budgets.push(B);
    S.budgets.sort((a, b) => a.from.localeCompare(b.from));
    save(); closeSheet();
  },
  'move-unused': el => { const w = weekStats(el.dataset.ws); openTx({ type: 'savings', amount: group(Math.max(0, w.remaining)), description: 'Unused weekly allowance', account: defaultAccount(), to: (S.accounts.find(a => a.goal === 'buffer' && !a.archived) || {}).id || '', date: todayStr() }); },
  'acct-detail': el => { U.detail = el.dataset.id; U.sheet = 'detail'; render(); },
  'new-invest': () => { U.adraft = { id: null, name: '', inst: instList()[0] || '', type: 'investment', opening: 0, owner: 'me', goal: '', note: '' }; U.sheet = 'account'; render(); },
  'new-account': () => { U.adraft = { id: null, name: '', inst: instList()[0] || '', type: 'bank', opening: 0, owner: 'me', goal: '', note: '' }; U.sheet = 'account'; render(); },
  'edit-account': el => { U.adraft = { ...acct(el.dataset.id), goal: acct(el.dataset.id).goal || '' }; U.sheet = 'account'; render(); },
  'save-account': () => {
    const A = U.adraft; if (!A.name.trim()) { $('#err').textContent = 'Give the account a name.'; return; }
    if (!String(A.inst || '').trim()) { $('#err').textContent = 'Enter the bank name.'; return; }
    const rec = { id: A.id || uid(), name: A.name.trim(), inst: String(A.inst).trim(), type: A.type, opening: parseAmt(A.opening) || 0, owner: A.owner, goal: A.goal || null, note: A.note || '' };
    if (A.person) rec.person = A.person;
    if (A.archived) rec.archived = true;
    if (!S.institutions.includes(rec.inst)) S.institutions.push(rec.inst);
    U.open[rec.inst] = true;
    const i = S.accounts.findIndex(x => x.id === rec.id);
    if (i >= 0) S.accounts[i] = rec; else S.accounts.push(rec);
    save(); closeSheet();
  },
  'del-inst': el => removeInstFlow(el.dataset.inst),
  'remove-account-edit': () => { const id = U.adraft.id; closeSheet(); removeAccountFlow(id); },
  'rename-inst': async el => {
    const old = el.dataset.inst, name = ((await ask('Rename bank', { input: true, value: old, ok: 'Save' })) || '').trim();
    if (!name || name === old) return;
    if (instList().some(i => i.toLowerCase() === name.toLowerCase())) { toast('That name is taken', name); return; }
    S.institutions = S.institutions.map(i => (i === old ? name : i)); S.accounts.forEach(a => { if (a.inst === old) a.inst = name; });
    if (U.open[old]) { U.open[name] = true; delete U.open[old]; }
    save(); render(); toast('Renamed', old + ' → ' + name);
  },
  'acct-menu': async el => {
    const a = acct(el.dataset.id);
    const pick = await ask('Options for ' + a.name, { choices: [{ label: 'Edit details', value: 'edit' }, a.archived ? { label: 'Restore account', value: 'restore' } : { label: 'Remove…', value: 'remove' }], cancel: 'Cancel' });
    if (pick === 'edit') { U.adraft = { ...a, goal: a.goal || '' }; U.sheet = 'account'; render(); }
    else if (pick === 'remove') removeAccountFlow(a.id);
    else if (pick === 'restore') { delete a.archived; save(); render(); toast('Account restored', a.name); }
  },
};
document.addEventListener('click', e => {
  const ta = e.target.closest('[data-toast-act]');
  if (ta) { const t = $('#toast'); if (t && t._action) { const f = t._action.fn; t._action = null; t.className = ''; f(); } return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const f = actions[el.dataset.act]; if (f) f(el, e);
});
function applySetting(el) {
  const k = el.dataset.s;
  S.settings[k] = k === 'goldGrams' ? parseFloat(String(el.value).replace(',', '.')) || 0 : k === 'name' ? el.value : parseAmt(el.value);
  save();
  if (k === 'weekStartsOn') { U.week = weekStart(todayStr()); render(); }
}
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'q') { U.filters.q = el.value; $('#txlist').innerHTML = txListHTML(); $('#txcount').textContent = filteredTx().length + ' transactions'; return; }
  if (el.dataset.f && U.draft) {
    const f = el.dataset.f; U.draft[f] = el.value;
    if (f === 'amount' || f === 'rate') $('#amtprev').textContent = amtPreview(U.draft);
    if (f === 'description' && U.draft.type === 'expense' && !U.draft.catTouched) {
      const s = suggestCategory(el.value);
      if (s && s !== U.draft.category) { U.draft.category = s; $('#catbox').innerHTML = catBoxHTML(U.draft); }
    }
  }
  if (el.dataset.dlg && U.dialog) { U.dialog.value = el.value; return; }
  if (el.dataset.wn) { U.wname = el.value; return; }
  if (el.dataset.im === 'newAcctName' && U.imp) { U.imp.newAcctName = el.value; return; }
  if (el.dataset.rc && U.rdraft) { const k = el.dataset.rc; U.rdraft[k] = k === 'amount' ? parseAmt(el.value) : el.type === 'checkbox' ? el.checked : el.value; return; }
  if (el.dataset.pd && U.pdraft && el.dataset.pd === 'amount') { U.pdraft.amount = parseAmt(el.value); $('#pdsum').innerHTML = pdSummary(); return; }
  if (el.dataset.pdlabel !== undefined && U.pdraft) { U.pdraft.rows[+el.dataset.pdlabel].label = el.value; return; }
  if (el.dataset.pdamt !== undefined && U.pdraft) { U.pdraft.rows[+el.dataset.pdamt].amount = parseAmt(el.value); $('#pdsum').innerHTML = pdSummary(); return; }
  if (el.dataset.sh) { const c = sheetCfg(); c[el.dataset.sh] = el.type === 'checkbox' ? el.checked : el.value.trim(); setSheetCfg(c); return; }
  if (el.dataset.c && U.cdraft) { U.cdraft[el.dataset.c] = el.value; return; }
  if (el.dataset.w === 'amount') { const v = parseAmt(el.value); editBudgetNow(b => { b.weekly.amount = v; }); return; }
  if (el.dataset.wg) { const v = parseAmt(el.value), id = el.dataset.wg; editBudgetNow(b => { b.weekly.guide[id] = v; }); return; }
  if (el.dataset.t && U.tdraft) { const k = el.dataset.t; U.tdraft[k] = k === 'budget' ? parseAmt(el.value) : el.value; return; }
  if (el.dataset.tc && U.tdraft) { const [i, k] = el.dataset.tc.split(':'), c = U.tdraft.countries[+i]; if (c) c[k] = (k === 'rate' || k === 'budget') ? el.value : (k === 'cur' ? el.value.toUpperCase().slice(0, 4) : el.value); return; }
  if (el.dataset.g && U.gdraft) { const k = el.dataset.g; U.gdraft[k] = (k === 'target' || k === 'monthly') ? parseAmt(el.value) : el.value; return; }
  if (el.dataset.a && U.adraft) U.adraft[el.dataset.a] = el.dataset.a === 'opening' ? parseAmt(el.value) : el.value;
  if (el.dataset.b && U.bdraft) { U.bdraft[el.dataset.b] = el.dataset.b === 'from' ? el.value : parseAmt(el.value); $('#btotal').textContent = budgetTotalText(U.bdraft); }
  if (el.dataset.bl && U.bdraft) { U.bdraft.lines[el.dataset.bl] = parseAmt(el.value); $('#btotal').textContent = budgetTotalText(U.bdraft); }
  if (el.dataset.bw && U.bdraft) U.bdraft.weekly[el.dataset.bw] = parseAmt(el.value);
  if (el.dataset.bg && U.bdraft) U.bdraft.weekly.guide[el.dataset.bg] = parseAmt(el.value);
  if (el.dataset.s) { applySetting(el); return; }
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.s && el.tagName === 'SELECT') { applySetting(el); return; }
  if (el.dataset.filter) { U.filters[el.dataset.filter] = el.value; render(); return; }
  if (el.dataset.home) { S.settings.home[el.dataset.home] = el.checked; save(); return; }
  if (el.dataset.rc && U.rdraft) { const k = el.dataset.rc; U.rdraft[k] = k === 'amount' ? parseAmt(el.value) : el.type === 'checkbox' ? el.checked : el.value; return; }
  if (el.dataset.pd && U.pdraft) { const k = el.dataset.pd; if (k === 'amount') return; U.pdraft[k] = el.value; if (k === 'account') U.pdraft.rows.forEach(r => { if (r.to === el.value) r.to = ''; }); render(); return; }
  if (el.dataset.pdto !== undefined && U.pdraft) { U.pdraft.rows[+el.dataset.pdto].to = el.value; $('#pdsum').innerHTML = pdSummary(); return; }
  if (el.dataset.calm !== undefined) { S.settings.calm = el.checked; save(); render(); toast(el.checked ? 'Calm mode on' : 'Calm mode off', ''); return; }
  if (el.dataset.cw) { cat(el.dataset.cw).wg = el.value || null; save(); return; }
  if (el.dataset.sh) { const c = sheetCfg(); c[el.dataset.sh] = el.type === 'checkbox' ? el.checked : el.value.trim(); setSheetCfg(c); return; }
  if (el.dataset.c && U.cdraft) { U.cdraft[el.dataset.c] = el.value; if (['group', 'bucket'].includes(el.dataset.c)) render(); return; }
  if (el.dataset.dlg && U.dialog) { U.dialog.value = el.value; return; }
  if (el.dataset.t && U.tdraft) { U.tdraft[el.dataset.t] = el.dataset.t === 'budget' ? parseAmt(el.value) : el.value; return; }
  if (el.dataset.tc && U.tdraft) return;
  if (el.dataset.g && U.gdraft) { U.gdraft[el.dataset.g] = ['target', 'monthly'].includes(el.dataset.g) ? parseAmt(el.value) : el.value; if (['type', 'target', 'due'].includes(el.dataset.g)) render(); return; }
  if (el.dataset.f && U.draft) {
    const f = el.dataset.f;
    if (f === 'person' && el.value === '__new') {
      const name = ((await ask('Name of the person?', { input: true, ok: 'Add' })) || '').trim();
      if (name) { const id = 'p-' + uid(); S.people.push({ id, name }); save(); U.draft.person = id; } else U.draft.person = '';
      render(); return;
    }
    U.draft[f] = el.value;
    if (f === 'trip') { const tr = S.trips.find(x => x.id === el.value); if (tr) Object.assign(U.draft, tripDefaults(tr)); else Object.assign(U.draft, { country: '', rate: '' }); render(); return; }
    if (f === 'country') { const tr = S.trips.find(x => x.id === U.draft.trip), c = tr && tr.countries.find(x => x.id === el.value); U.draft.rate = c && c.rate ? String(c.rate) : ''; render(); return; }
    if (f === 'category') { U.draft.catTouched = true; $('#catbox').innerHTML = catBoxHTML(U.draft); }
    if (f === 'link' && el.value) { const o = S.transactions.find(t => t.id === el.value); if (o) { U.draft.category = o.category; U.draft.catTouched = true; if (!U.draft.amount) U.draft.amount = group(o.amount); render(); } }
    if (f === 'direction' || f === 'account') { /* no re-render needed */ }
  }
  if (el.dataset.a && U.adraft) { U.adraft[el.dataset.a] = el.dataset.a === 'opening' ? parseAmt(el.value) : el.value; if (el.dataset.a === 'owner') { U.adraft.person = el.value === 'third' ? (U.adraft.person || '') : ''; } }
  if ((el.id === 'importfile' || el.id === 'welcomefile' || el.id === 'impjson') && el.files[0]) { importFile(el.files[0]); el.value = ''; return; }
  if (el.id === 'csvfile' && el.files[0]) { const f = el.files[0], r = new FileReader(); r.onload = () => { U.imp = newImport(String(r.result), f.name); render(); }; r.onerror = () => { U.imp = { error: 'That file could not be read.' }; render(); }; r.readAsText(f); el.value = ''; return; }
  if ((el.dataset.im || el.dataset.imm) && U.imp && !U.imp.error) {
    const st = document.querySelector('.sheet') ? document.querySelector('.sheet').scrollTop : 0;
    if (el.dataset.imm) { const k = el.dataset.imm; if (k === 'mIn' || k === 'mOut') U.imp[k] = +el.value; else U.imp.map[k] = +el.value; }
    else { const k = el.dataset.im; U.imp[k] = el.type === 'checkbox' ? el.checked : (k === 'hasHeader' ? el.checked : el.value); if (k === 'hasHeader') impGuess(U.imp); }
    render(); const sh = document.querySelector('.sheet'); if (sh) sh.scrollTop = st; return;
  }
});
document.addEventListener('keydown', e => {
  if (U.dialog) { if (e.key === 'Escape' && U.dialog.cancel) answerDialog(U.dialog.input || U.dialog.select ? null : false); if (e.key === 'Enter' && U.dialog.input) answerDialog(U.dialog.value); return; }
  if (e.key === 'Escape' && U.sheet) closeSheet();
});

/* ---------- start ---------- */
load();
onSaved = scheduleSheetBackup;
render();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(ok => { U.persisted = ok; }).catch(() => {});
runRecurring();
setTimeout(promptExport, 900);
setInterval(refreshGreeting, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshGreeting(); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
