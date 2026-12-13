/* ---------- Payday split and recurring entries ---------- */

/* ===== Recurring ===== */
function recMonths(from, to) { const out = []; for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m); return out; }
function recDate(ym, day) { return ym + '-' + String(Math.min(day, lastDay(ym))).padStart(2, '0'); }

function runRecurring() {
  const today = todayStr(), cur = today.slice(0, 7), made = [];
  (S.recurring || []).forEach(r => {
    if (!r.active || !acct(r.account)) return;
    r.logged = r.logged || {};
    recMonths(r.start || cur, cur).forEach(ym => {
      const date = recDate(ym, r.day || 1);
      if (date > today || r.logged[ym]) return;
      if (r.end && ym > r.end) return;
      const t = { id: uid(), type: 'expense', amount: r.amount, date, account: r.account, category: r.category || 'subs', description: r.name, rec: r.id, notes: 'Logged automatically' };
      S.transactions.push(t); r.logged[ym] = t.id; made.push(r.name);
    });
  });
  if (made.length) { save(); render(); toast(`${made.length} recurring ${made.length === 1 ? 'entry' : 'entries'} logged`, made.slice(0, 3).join(', ') + (made.length > 3 ? '…' : '')); }
}

function recNext(r) {
  const today = todayStr(), cur = today.slice(0, 7);
  let ym = cur; if (recDate(ym, r.day || 1) <= today) ym = addMonths(cur, 1);
  return recDate(ym, r.day || 1);
}
const recMonthly = () => (S.recurring || []).filter(r => r.active).reduce((s, r) => s + r.amount, 0);

function viewRecurring() {
  const list = S.recurring || [], pill = r => r.prev && r.prev !== r.amount && r.changedAt && daysBetween(r.changedAt, todayStr()) <= 60 ? `<span class="pill warn">${r.amount > r.prev ? 'Price up' : 'Price down'} from ${rpShort(r.prev)}</span>` : '';
  return backBtn('Subscriptions and recurring') + `
  <div class="card choc"><div class="muted">Logged automatically every month</div><div class="big">${rp(recMonthly())}</div><div class="muted">${list.filter(r => r.active).length} active</div></div>
  <button class="btn pink block" data-act="new-rec" style="margin-bottom:6px">+ Add a recurring entry</button>
  <div class="card list">${list.map(r => `<div class="item" data-act="edit-rec" data-id="${r.id}"><div class="main"><div class="t">${esc(r.name)} ${pill(r)}</div><div class="s">${r.active ? 'Next ' + shortDate(recNext(r)) : 'Paused'} · ${esc((acct(r.account) || {}).name || 'No account')}</div></div><b>${rp(r.amount)}</b></div>`).join('') || '<div class="empty">Nothing yet. Add ChatGPT, Spotify, iCloud or any bill that repeats.</div>'}</div>
  <div class="hint">Each month on its day the app adds the expense for you. If the real charge is different, edit that entry in Activity and the app asks whether to update the price. Deleting an entry will not bring it back.</div>`;
}

function newRecDraft() { return { id: null, name: '', amount: '', category: 'subs', account: defaultAccount(), day: +todayStr().slice(8, 10), start: todayStr().slice(0, 7), active: true }; }

function sheetRec() {
  const R = U.rdraft;
  return `<div class="head"><h3>${R.id ? 'Edit recurring entry' : 'New recurring entry'}</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <label class="f" style="margin-top:0">Name</label><input class="inp" data-rc="name" value="${esc(R.name)}" placeholder="e.g. Spotify">
  <div class="two"><div><label class="f">Amount per month</label><input class="inp" data-rc="amount" inputmode="numeric" value="${R.amount ? group(R.amount) : ''}" placeholder="0"></div>
  <div><label class="f">Day of month</label><input class="inp" data-rc="day" inputmode="numeric" value="${R.day}" placeholder="1 to 31"></div></div>
  <label class="f">Category</label><select class="inp" data-rc="category">${catOptions(R.category)}</select>
  <label class="f">Paid from</label><select class="inp" data-rc="account">${acctOptions(R.account, a => a.owner === 'me' && a.type !== 'investment')}</select>
  ${R.id ? '' : `<label class="f">Starts in</label><input class="inp" type="month" data-rc="start" value="${R.start}"><div class="hint">Choose an earlier month to add the months you already paid.</div>`}
  ${R.id ? `<label class="row" style="padding:12px 0 0"><span>Active</span><input type="checkbox" data-rc="active" ${R.active ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--pink)"></label>` : ''}
  <div class="err" id="err"></div>
  <div class="sticky-save"><button class="btn pink block" data-act="save-rec">Save</button>${R.id ? `<button class="btn danger block" style="margin-top:8px" data-act="delete-rec">Remove (keeps past entries)</button>` : ''}</div>`;
}

function saveRec() {
  const R = U.rdraft, err = m => { $('#err').textContent = m; };
  if (!String(R.name).trim()) return err('Give it a name.');
  if (!R.amount) return err('Enter the amount.');
  if (!R.account) return err('Choose the account it is paid from.');
  const day = Math.min(31, Math.max(1, parseInt(R.day, 10) || 1));
  S.recurring = S.recurring || [];
  if (R.id) {
    const r = S.recurring.find(x => x.id === R.id);
    if (r.amount !== R.amount) { r.prev = r.amount; r.changedAt = todayStr(); }
    Object.assign(r, { name: R.name.trim(), amount: R.amount, day, category: R.category, account: R.account, active: !!R.active });
  } else S.recurring.push({ id: uid(), name: R.name.trim(), amount: R.amount, day, category: R.category, account: R.account, start: R.start || todayStr().slice(0, 7), active: true, logged: {} });
  save(); closeSheet(); runRecurring(); render(); toast('Saved', R.name.trim());
}

async function priceCheck(t) {
  const r = (S.recurring || []).find(x => x.id === t.rec); if (!r || r.amount === t.amount) return;
  const yes = await ask(`${r.name} cost ${rp(t.amount)} this time, but the usual price is ${rp(r.amount)}. Use ${rp(t.amount)} from now on?`, { ok: 'Update the price', cancel: 'Just this once' });
  if (yes) { r.prev = r.amount; r.amount = t.amount; r.changedAt = todayStr(); save(); render(); toast('Price updated', `${r.name} is now ${rp(r.amount)} a month.`); }
}

/* ===== Payday split ===== */
/* A split is a list of rows. A row with a destination moves money out of the salary account.
   A row without one stays in the salary account (family support, subscriptions, buffer). The list is remembered. */
function paydayDest(lineId, src) {
  const accs = S.accounts.filter(a => !a.archived && a.owner === 'me' && a.id !== src);
  if (lineId === 'invest') { const a = accs.find(x => x.type === 'investment'); return a ? a.id : ''; }
  if (lineId === 'weekly') { const banks = accs.filter(x => x.type === 'bank' && !x.goal); return banks.length === 1 ? banks[0].id : ''; }
  return '';
}
function paydayDefaultRows(src) {
  const b = budgetFor(todayStr().slice(0, 7)), rows = [];
  buckets().forEach(k => {
    const amt = b.lines[k.id] || 0; if (!(amt > 0)) return;
    if (k.kind === 'save' && k.id !== 'invest') {
      const goals = S.goals.filter(g => !g.archived && (g.bucket || 'recovery') === k.id && S.accounts.some(a => a.goal === g.id && !a.archived && a.id !== src));
      if (goals.length) {
        const per = Math.round(amt / goals.length);
        goals.forEach(g => rows.push({ id: uid(), label: g.name, amount: goals.length > 1 && g.monthly > 0 ? g.monthly : per, to: (S.accounts.find(a => a.goal === g.id && !a.archived && a.id !== src) || {}).id || '' }));
        return;
      }
    }
    rows.push({ id: uid(), label: k.name, amount: amt, to: paydayDest(k.id, src) });
  });
  return rows;
}
/* The account your salary usually lands in: the one used by your latest salary entry. */
function salaryAccount() {
  const inc = S.transactions.filter(t => t.type === 'income' && acct(t.account) && !acct(t.account).archived && acct(t.account).owner === 'me').sort((a, b) => b.date.localeCompare(a.date));
  const sal = inc.find(t => t.incomeKind === 'Salary') || inc[0];
  return sal ? sal.account : defaultAccount();
}
function newPayday() {
  const b = budgetFor(todayStr().slice(0, 7)), src = salaryAccount();
  const rows = S.paydayPlan && S.paydayPlan.length ? S.paydayPlan.map(r => ({ ...r, id: uid() })) : paydayDefaultRows(src);
  return { amount: b.salary || 0, date: todayStr(), account: src, kind: S.incomeKinds[0] || 'Salary', rows, remembered: !!(S.paydayPlan && S.paydayPlan.length) };
}
const pdGoes = (P, r) => !!(r.to && r.to !== P.account && acct(r.to));
const pdMoved = P => P.rows.reduce((s, r) => s + (pdGoes(P, r) ? r.amount || 0 : 0), 0);
function pdSummary() {
  const P = U.pdraft, moved = pdMoved(P), stay = P.amount - moved, rowsTotal = P.rows.reduce((s, r) => s + (r.amount || 0), 0), diff = P.amount - rowsTotal;
  const where = esc((acct(P.account) || {}).name || 'the account');
  return `Moves out <b>${rp(moved)}</b><br>Stays in ${where} <b style="color:${stay < 0 ? '#ffb3b8' : 'inherit'}">${stay < 0 ? 'short by ' + rp(-stay) : rp(stay)}</b>${diff ? `<div class="muted" style="margin-top:4px">${diff > 0 ? 'Rows are ' + rp(diff) + ' under the salary' : 'Rows are ' + rp(-diff) + ' over the salary'}</div>` : '<div class="muted" style="margin-top:4px">Rows add up to the salary</div>'}`;
}
function sheetPayday() {
  const P = U.pdraft;
  if (!S.accounts.some(a => !a.archived && a.owner === 'me')) return `<div class="head"><h3>Add an account first</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div><p class="muted">The salary needs an account to land in.</p><button class="btn pink block" data-act="goto-accounts">Add an account</button>`;
  const srcName = esc((acct(P.account) || {}).name || 'the account');
  return `<div class="head"><h3>Payday split</h3><button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button></div>
  <div class="two"><div><label class="f" style="margin-top:0">Salary received</label><input class="inp" data-pd="amount" inputmode="numeric" value="${P.amount ? group(P.amount) : ''}" placeholder="0"></div>
  <div><label class="f" style="margin-top:0">Date</label><input class="inp" type="date" data-pd="date" value="${P.date}"></div></div>
  <label class="f">Lands in</label><select class="inp" data-pd="account">${acctOptions(P.account, a => a.owner === 'me')}</select>
  <h2>Where it goes <span class="muted" style="font-weight:400">${P.remembered ? 'your usual split' : 'first time, set it once'}</span></h2>
  ${P.rows.map((r, i) => `<div class="card" style="padding:10px"><div class="row" style="gap:8px"><input class="inp" style="flex:1;min-width:0;font-weight:600" data-pdlabel="${i}" value="${esc(r.label)}" placeholder="Name"><input class="inp" style="width:120px;text-align:right" data-pdamt="${i}" inputmode="numeric" value="${r.amount ? group(r.amount) : ''}" placeholder="0"><button class="icon-btn" data-act="pd-del" data-i="${i}" aria-label="Remove row">${svg('close')}</button></div>
    <select class="inp" style="margin-top:8px" data-pdto="${i}">${acctOptions(r.to, a => a.owner === 'me' && a.id !== P.account, 'Stays in ' + srcName)}</select></div>`).join('') || '<div class="muted">No rows yet.</div>'}
  <button class="link" data-act="pd-add">+ Add a row</button>
  <div class="card choc" id="pdsum" style="line-height:1.6;margin-top:10px">${pdSummary()}</div>
  <div class="hint">Rows that move out become transfers right away. Rows that stay (like family support or subscriptions) are just a reminder. The app remembers this list for next month.</div>
  <div class="err" id="err"></div>
  <div class="sticky-save"><button class="btn pink block" data-act="save-payday">Log salary and move money</button></div>`;
}
function savePayday() {
  const P = U.pdraft, err = m => { $('#err').textContent = m; };
  if (!P.amount) return err('Enter the salary amount.');
  if (!P.account) return err('Choose where it landed.');
  if (pdMoved(P) > P.amount) return err('The rows move out more than the salary.');
  const batch = uid(), made = [];
  made.push({ id: uid(), type: 'income', amount: P.amount, date: P.date, account: P.account, description: P.kind, incomeKind: P.kind, batch });
  P.rows.forEach(r => {
    if (!pdGoes(P, r) || !(r.amount > 0)) return;
    const dest = acct(r.to), type = dest.type === 'investment' ? 'investment' : dest.goal ? 'savings' : 'transfer';
    made.push({ id: uid(), type, amount: r.amount, date: P.date, account: P.account, to: r.to, description: 'Payday: ' + (r.label || 'Transfer'), batch });
  });
  S.paydayPlan = P.rows.filter(r => String(r.label).trim() || r.amount).map(r => ({ id: r.id, label: String(r.label).trim(), amount: r.amount || 0, to: r.to || '' }));
  S.transactions.push(...made); S.settings.lastAccount = P.account; save(); closeSheet();
  toast('Payday done', `${rp(P.amount)} in, ${rp(pdMoved(P))} moved out.`, { label: 'Undo', fn: () => { S.transactions = S.transactions.filter(t => t.batch !== batch); save(); render(); } });
}

/* ===== Home alerts for both ===== */
function extraAlerts() {
  const ym = todayStr().slice(0, 7), dis = S.settings.dismissed || {}, out = [], b = budgetFor(ym);
  if (S.accounts.some(a => a.owner === 'me' && !a.archived) && b.salary > 0 && !S.transactions.some(t => t.type === 'income' && ymOf(t.date) === ym) && !dis['pay-' + ym])
    out.push(`<div class="alert"><div>No salary logged for ${ymLabel(ym)}. Got paid?</div><button class="btn small pink" data-act="open-payday">Split payday</button><button class="icon-btn" style="width:28px;height:28px" data-act="dismiss-alert" data-k="pay-${ym}" aria-label="Dismiss">${svg('close')}</button></div>`);
  (S.recurring || []).filter(r => r.active && r.prev && r.prev !== r.amount && r.changedAt && daysBetween(r.changedAt, todayStr()) <= 30 && !dis['rc-' + r.id + r.changedAt])
    .forEach(r => out.push(`<div class="alert warn"><div>${esc(r.name)} is now ${rp(r.amount)} a month, was ${rp(r.prev)}.</div><button class="icon-btn" style="width:28px;height:28px" data-act="dismiss-alert" data-k="rc-${r.id}${r.changedAt}" aria-label="Dismiss">${svg('close')}</button></div>`));
  return out.join('');
}

/* ===== Assets page ===== */
function viewAssets() {
  const nw = netWorth(), held = heldForOthers();
  const mine = S.accounts.filter(a => a.owner === 'me' && !a.archived);
  const cash = mine.filter(a => a.type !== 'investment'), inv = mine.filter(a => a.type === 'investment');
  const third = S.accounts.filter(a => a.owner === 'third' && !a.archived);
  const owed = S.people.map(p => ({ p, v: receivable(p.id) })).filter(x => x.v > 0);
  const gold = (S.settings.goldGrams || 0) * (S.settings.goldPrice || 0);
  const accRow = a => {
    const bal = balance(a.id), g = a.goal && goal(a.goal), pr = g && g.target ? goalProgress(g) : null;
    return `<div class="item" data-act="acct-detail" data-id="${a.id}" style="display:block"><div class="row"><span>${esc(a.name)}${g && g.name !== a.name ? ` <span class="muted">· ${esc(g.name)}</span>` : ''}</span><b>${rp(bal)}</b></div>${pr ? `${bar(pr.pct)}<div class="muted" style="font-size:12px;margin-top:2px">${pr.pct}% of ${rp(g.target)}</div>` : ''}</div>`;
  };
  const insts = [...new Set(cash.map(a => a.inst))];
  const group_ = (title, total, rows, note) => `<div class="card"><div class="row"><b>${title}</b><b>${rp(total)}</b></div>${note ? `<div class="muted" style="font-size:12.5px">${note}</div>` : ''}<div class="list" style="margin-top:6px">${rows}</div></div>`;
  const savings = goalsOverview();
  return backBtn('Assets and savings') + `
  <div class="card choc"><div class="muted">Net worth</div><div class="big">${rp(nw.net)}</div>
    <div class="row top-gap muted"><span>Assets ${rp(nw.assets)}</span><span>Liabilities ${rp(nw.liabilities)}</span></div></div>
  <h2>Cash and savings <span class="muted">${rp(nw.banks)}</span></h2>
  ${insts.map(i => { const l = cash.filter(a => a.inst === i); return group_(esc(i), l.reduce((s, a) => s + balance(a.id), 0), l.map(accRow).join('')); }).join('') || '<div class="card"><div class="empty">No accounts yet.</div></div>'}
  ${held ? `<div class="hint">Your accounts hold ${rp(held)} that belongs to others. It is taken off the total above.</div>` : ''}
  ${inv.length ? `<h2>Investments <span class="muted">${rp(nw.invest)}</span></h2>${group_('Investment accounts', nw.invest, inv.map(accRow).join(''))}` : ''}
  <h2>Other assets <span class="muted">${rp(nw.recv + nw.gold)}</span></h2>
  <div class="card list"><div class="item" data-act="goto-more" data-v="people"><div class="main"><div class="t">Money owed to you</div><div class="s">${owed.length ? owed.map(x => esc(x.p.name) + ' ' + rpShort(x.v)).join(', ') : 'Nobody owes you'}</div></div><b>${rp(nw.recv)}</b></div>
  <div class="item" data-act="goto-more" data-v="settings"><div class="main"><div class="t">Gold</div><div class="s">${S.settings.goldGrams ? S.settings.goldGrams + ' g' + (S.settings.goldPrice ? ' at ' + rp(S.settings.goldPrice) + ' per gram' : ', price not set so it is not counted') : 'None added'}</div></div><b>${rp(gold)}</b></div></div>
  ${nw.liabilities ? `<h2>Liabilities <span class="muted">${rp(nw.liabilities)}</span></h2>` : ''}
  ${third.length || held ? `<h2>Not yours <span class="muted">${rp(nw.thirdParty)}</span></h2><div class="card list">${third.map(a => `<div class="item" data-act="acct-detail" data-id="${a.id}"><div class="main"><div class="t">${esc(a.name)}</div><div class="s">${esc(a.inst)} · held for someone else</div></div><b>${rp(balance(a.id))}</b></div>`).join('')}${held ? `<div class="item"><div class="main"><div class="t">Held in your accounts</div><div class="s">Money of others inside your own pockets</div></div><b>${rp(held)}</b></div>` : ''}</div><div class="hint">This money sits in your banks, but it is not counted in your net worth.</div>` : ''}
  ${savings}`;
}
function goalsOverview() {
  const gs = S.goals.filter(g => !g.archived);
  if (!gs.length) return '';
  return `<h2>Goals</h2><div class="card list">${gs.map(g => { const p = goalProgress(g); return `<div class="item" style="display:block"><div class="row"><span>${esc(g.name)}</span><b>${rp(p.current)}${g.target ? ` <span class="muted" style="font-weight:400">of ${rpShort(g.target)}</span>` : ''}</b></div>${g.target ? bar(p.pct) : ''}</div>`; }).join('')}</div>`;
}
