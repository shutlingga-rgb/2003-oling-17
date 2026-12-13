/* ---------- Import from a spreadsheet or CSV (any columns) ---------- */

const IMP_FIELDS = [
  { k: 'date', label: 'Date', req: true, hint: 'When it happened', ex: '13/12/2026, 2026-12-13, 13 Dec 2026', pat: /^(date|tanggal|tgl|waktu|time|day|when)/i },
  { k: 'amount', label: 'Amount', req: true, hint: 'How much money', ex: '45.000, 45,000.50, -45000', pat: /(amount|jumlah|nominal|nilai|value|total|how much|price|cost|harga|biaya|spent|paid|^idr|^rp\b|\(idr\))/i },
  { k: 'desc', label: 'Description', hint: 'What it was for', ex: 'Kopi, Gojek, Salary', pat: /(desc|keterangan|uraian|deskripsi|memo|detail|merchant|payee|nama|title|item|purpose|what|store|toko)/i },
  { k: 'subcat', label: 'Subcategory', hint: 'A detail under the category', ex: 'Coffee, Gojek', pat: /(sub.?categ|sub.?kategori|sub.?cat\b)/i },
  { k: 'cat', label: 'Category', hint: 'Food, transport and so on', ex: 'Food, Transport', pat: /^(?!.*sub).*(categor|kategori|^cat$)/i },
  { k: 'acct', label: 'Account', hint: 'Which bank or pocket it came from', ex: 'BCA, blu, Cash', pat: /(account|akun|rekening|bank|wallet|dompet|sumber|^from|^where|payment|metode|^via$)/i },
  { k: 'type', label: 'Type', hint: 'Income, expense, transfer', ex: 'Income, Expense, Transfer', pat: /(^type|tipe|jenis|kind|^in\/out)/i },
  { k: 'to', label: 'To account', hint: 'Where a transfer goes', ex: 'Savings pocket', pat: /(to.?account|tujuan|destination|^to$|^into$|ke rekening)/i },
  { k: 'nw', label: 'Needs or wants', hint: 'Kept as needs or wants', ex: 'Needs, Wants', pat: /(need|want|kebutuhan|keinginan)/i },
  { k: 'fv', label: 'Fixed or variable', hint: 'Saved as a tag', ex: 'Fixed, Variable', pat: /(fixed|variable|^fix\b|tetap)/i },
  { k: 'notes', label: 'Notes', hint: 'Anything extra', ex: 'Birthday dinner', pat: /(notes?$|catatan|remark|komentar)/i },
];
const IMP_MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };

function parseCSV(text) {
  text = String(text).replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const count = ch => first.split(ch).length - 1;
  const delim = [[',', count(',')], [';', count(';')], ['\t', count('\t')]].sort((a, b) => b[1] - a[1])[0];
  const d = delim[1] > 0 ? delim[0] : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
    } else if (c === '"') q = true;
    else if (c === d) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

const pad2 = n => String(n).padStart(2, '0');
function impDateOk(y, m, d) {
  y = +y; m = +m; d = +d; if (y < 100) y += 2000;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return `${y}-${pad2(m)}-${pad2(d)}`;
}
function impDate(str, fmt) {
  let s = String(str == null ? '' : str).trim(); if (!s) return null;
  s = s.replace(/[T ,]+\d{1,2}[:.]\d{2}.*$/, '').trim();
  let m;
  if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/))) return impDateOk(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{1,2})[\s\-\/.]*([A-Za-z]{3,9})[\s\-\/.,]*(\d{2,4})$/))) { const mo = IMP_MONTHS[m[2].slice(0, 3).toLowerCase()]; return mo ? impDateOk(m[3], mo, m[1]) : null; }
  if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})$/))) {
    const a = +m[1], b = +m[2];
    const mdy = fmt === 'mdy' || (fmt !== 'dmy' && b > 12 && a <= 12);
    return mdy ? impDateOk(m[3], a, b) : impDateOk(m[3], b, a);
  }
  return null;
}
function impNum(str, fmt) {
  let s = String(str == null ? '' : str).trim(); if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/-$/.test(s)) { neg = !neg; s = s.slice(0, -1); }
  if (/^[-−–]/.test(s)) { neg = !neg; s = s.replace(/^[-−–]\s*/, ''); }
  s = s.replace(/(rp\.?|idr|usd|sgd|hkd|myr|\$|€|£|\s)/gi, '');
  let mult = 1; const m = s.match(/^([\d.,]+)(jt|juta|rb|ribu|k)$/i);
  if (m) { mult = /jt|juta/i.test(m[2]) ? 1e6 : 1e3; s = m[1]; }
  if (!/^[\d.,]+$/.test(s)) return NaN;
  const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
  let mode = fmt;
  if (fmt === 'auto') {
    if (dots && commas) mode = s.lastIndexOf('.') > s.lastIndexOf(',') ? 'en' : 'id';
    else if (dots > 1) mode = 'id';
    else if (commas > 1) mode = 'en';
    else if (dots === 1) mode = /^\d{1,3}\.\d{3}$/.test(s) && !/^0\./.test(s) ? 'id' : 'en';
    else if (commas === 1) mode = /^\d{1,3},\d{3}$/.test(s) && !/^0,/.test(s) ? 'en' : 'id';
    else mode = 'en';
  }
  const clean = mode === 'id' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  const v = parseFloat(clean); if (isNaN(v)) return NaN;
  return (neg ? -1 : 1) * v * mult;
}
function impType(text) {
  const t = String(text || '').trim().toLowerCase();
  if (/^(income|in|masuk|pemasukan|kredit|credit|cr|gaji|salary|deposit|pendapatan|money in)$/.test(t)) return 'income';
  if (/^(expense|exp|out|keluar|pengeluaran|debit|db|dr|spend|spending|belanja|beli|money out)$/.test(t)) return 'expense';
  if (/^(transfer|tf|pindah|mutasi)$/.test(t)) return 'transfer';
  if (/^(savings?|tabungan|nabung)$/.test(t)) return 'savings';
  if (/^(invest|investment|investasi)$/.test(t)) return 'investment';
  if (/^(refund|pengembalian)$/.test(t)) return 'refund';
  if (/^(reimbursement|reimburse|ganti)$/.test(t)) return 'reimbursement';
  return null;
}
const impCol = i => { let s = '', n = i; do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0); return s; };

function newImport(text, fileName) {
  const rows = parseCSV(text).filter(r => r.some(c => String(c).trim() !== ''));
  if (rows.length < 2) return { fileName, error: 'That file looks empty. It needs a row of titles and at least one row of data.' };
  const first = rows[0].map(c => String(c).trim());
  const hasHeader = !first.some(c => impDate(c, 'auto') || (c && !isNaN(impNum(c, 'auto')) && impNum(c, 'auto') !== null && /\d/.test(c)));
  const im = { fileName, rows, hasHeader, map: {}, amountMode: 'one', mIn: -1, mOut: -1, dateFmt: 'auto', numFmt: 'auto', plainAs: 'expense', defAcct: '', newAcctName: 'Imported', catPolicy: 'unclassified', skipDup: true };
  impGuess(im);
  return im;
}
function impGuess(im) {
  const header = impHeader(im), body = impBody(im), used = new Set(), sample = body.slice(0, 40);
  const score = (i, fn) => { let ok = 0, n = 0; sample.forEach(r => { const c = String(r[i] == null ? '' : r[i]).trim(); if (c) { n++; if (fn(c)) ok++; } }); return n ? ok / n : 0; };
  const isDate = c => !!impDate(c, 'auto');
  const isNum = c => { const v = impNum(c, 'auto'); return v !== null && !isNaN(v) && !isDate(c); };
  const isText = c => !isDate(c) && !isNum(c);
  im.amountMode = 'one'; im.mIn = -1; im.mOut = -1;
  IMP_FIELDS.forEach(f => { const i = im.hasHeader ? header.findIndex((h, idx) => !used.has(idx) && f.pat.test(h)) : -1; im.map[f.k] = i; if (i >= 0) used.add(i); });
  if (im.hasHeader) {
    const inI = header.findIndex((h, idx) => !used.has(idx) && /(money in|masuk|credit|kredit|^in$|deposit|pemasukan)/i.test(h));
    const outI = header.findIndex((h, idx) => !used.has(idx) && /(money out|keluar|debit|^out$|withdraw|pengeluaran)/i.test(h));
    if (inI >= 0 && outI >= 0 && im.map.amount < 0) { im.amountMode = 'split'; im.mIn = inI; im.mOut = outI; used.add(inI); used.add(outI); }
  }
  const sniff = (k, fn) => { if (im.map[k] >= 0) return; const i = header.findIndex((h, idx) => !used.has(idx) && score(idx, fn) >= 0.7); if (i >= 0) { im.map[k] = i; used.add(i); } };
  sniff('date', isDate);
  if (im.amountMode === 'one') sniff('amount', isNum);
  sniff('desc', isText);
}
const impHeader = im => im.hasHeader ? im.rows[0].map((h, i) => String(h).trim() || 'Column ' + impCol(i)) : im.rows[0].map((_, i) => 'Column ' + impCol(i));
const impBody = im => im.hasHeader ? im.rows.slice(1) : im.rows;

function impBuild(im) {
  const body = impBody(im), M = im.map, get = (r, i) => (i >= 0 && i < r.length ? String(r[i]).trim() : '');
  const out = { items: [], skipped: [], newAccts: new Map(), newCats: new Map(), dups: 0, income: 0, expense: 0, min: '', max: '' };
  const anyNeg = im.amountMode === 'one' && M.amount >= 0 && body.some(r => { const v = impNum(get(r, M.amount), im.numFmt); return v !== null && !isNaN(v) && v < 0; });
  const acctByName = name => { const l = name.toLowerCase(); return S.accounts.find(a => !a.archived && (a.name.toLowerCase() === l || (a.inst + ' ' + a.name).toLowerCase() === l || a.id === name)); };
  const resolve = (name, forType) => {
    const a = acctByName(name); if (a) return { key: a.id, name: a.name, isNew: false };
    const k = 'new:' + name.toLowerCase();
    if (!out.newAccts.has(k)) out.newAccts.set(k, { name, type: forType === 'investment' ? 'investment' : 'bank' });
    return { key: k, name, isNew: true };
  };
  let defKey = null;
  if (M.acct < 0) {
    if (im.defAcct && acct(im.defAcct)) defKey = { key: im.defAcct, name: acct(im.defAcct).name };
    else { const nm = (im.newAcctName || 'Imported').trim() || 'Imported'; defKey = resolve(nm, 'bank'); }
  }
  const existing = new Set(S.transactions.map(t => [t.date, t.type, t.amount, (acct(t.account) || {}).name, (t.description || '').toLowerCase()].join('|').toLowerCase()));
  const seen = new Set();
  const kinds = S.incomeKinds.includes('Other') ? 'Other' : (S.incomeKinds[0] || 'Other');
  body.forEach((r, n) => {
    const line = n + 1 + (im.hasHeader ? 1 : 0), skip = why => out.skipped.push({ line, why });
    const date = M.date >= 0 ? impDate(get(r, M.date), im.dateFmt) : null; if (!date) return skip(`date "${get(r, M.date)}" not understood`);
    let v, type;
    if (im.amountMode === 'split') {
      const a = impNum(get(r, im.mIn), im.numFmt), b = impNum(get(r, im.mOut), im.numFmt);
      if ((a && !isNaN(a)) && !(b && !isNaN(b))) { v = a; type = 'income'; } else if ((b && !isNaN(b))) { v = b; type = 'expense'; } else return skip('no amount');
    } else {
      v = M.amount >= 0 ? impNum(get(r, M.amount), im.numFmt) : null;
      if (v === null) return skip('no amount'); if (isNaN(v)) return skip(`amount "${get(r, M.amount)}" not understood`);
    }
    if (!v) return skip('amount is zero');
    if (M.type >= 0 && get(r, M.type)) { type = impType(get(r, M.type)); if (!type) return skip(`type "${get(r, M.type)}" not recognised`); }
    else if (!type) {
      const w = (M.subcat >= 0 ? get(r, M.subcat) : '') + ' ' + (M.cat >= 0 ? get(r, M.cat) : '');
      type = /^\s*(income|salary|gaji|pemasukan|bonus|freelance|interest|pendapatan|dividend)/i.test(w) ? 'income' : anyNeg ? (v < 0 ? 'expense' : 'income') : im.plainAs;
    }
    const amount = Math.round(Math.abs(v)); if (!amount) return skip('amount is too small');
    const needTo = ['transfer', 'savings', 'investment'].includes(type), needCat = ['expense', 'refund', 'reimbursement'].includes(type);
    const an = M.acct >= 0 ? get(r, M.acct) : '';
    const from = an ? resolve(an, 'bank') : (defKey || resolve((im.newAcctName || 'Imported').trim() || 'Imported', 'bank'));
    let to = null;
    if (needTo) { const tn = get(r, M.to); if (!tn) return skip(`${type} has no "to account"`); to = resolve(tn, type === 'investment' ? 'investment' : 'bank'); if (to.key === from.key) return skip('transfer to the same account'); }
    let category = '';
    const subT = M.subcat >= 0 ? get(r, M.subcat) : '', catT = M.cat >= 0 ? get(r, M.cat) : '';
    if (needCat) {
      const findCat = t => t && S.categories.find(c => !c.archived && (c.name.toLowerCase() === t.toLowerCase() || c.id === t.toLowerCase()));
      const found = findCat(subT) || findCat(catT);
      if (found) category = found.id;
      else if ((subT || catT) && im.catPolicy === 'create') {
        const name = subT || catT, group = catT || 'Imported', k = 'newcat:' + (group + '|' + name).toLowerCase();
        if (!out.newCats.has(k)) out.newCats.set(k, { name, group });
        category = k;
      } else category = 'unclassified';
    }
    const nwRaw = M.nw >= 0 ? get(r, M.nw).toLowerCase() : '', fvRaw = M.fv >= 0 ? get(r, M.fv).toLowerCase() : '';
    const nw = /need|kebutuhan|butuh/.test(nwRaw) ? 'needs' : /want|keinginan|ingin/.test(nwRaw) ? 'wants' : '';
    const fv = /fix|tetap/.test(fvRaw) ? 'fixed' : /var/.test(fvRaw) ? 'variable' : '';
    const label = subT || catT;
    const desc = get(r, M.desc) || label || typeLabel(type);
    const key = [date, type, amount, from.name, desc.toLowerCase()].join('|').toLowerCase();
    if (im.skipDup && (existing.has(key) || seen.has(key))) { out.dups++; return; }
    seen.add(key);
    const it = { type, amount, date, from: from.key, fromName: from.name, desc, category, notes: get(r, M.notes), nw, tags: fv ? [fv] : [] };
    if (to) { it.to = to.key; it.toName = to.name; }
    if (type === 'income') it.kind = kinds;
    out.items.push(it);
    if (type === 'income' || type === 'refund' || type === 'reimbursement') out.income += amount; else if (type === 'expense') out.expense += amount;
    if (!out.min || date < out.min) out.min = date; if (!out.max || date > out.max) out.max = date;
  });
  return out;
}

function impApply() {
  const im = U.imp, res = impBuild(im); if (!res.items.length) return;
  const batch = 'imp' + uid(), newAcctIds = [], newCatIds = [], idOf = {};
  res.newAccts.forEach((v, k) => { const id = uid(); idOf[k] = id; newAcctIds.push(id); S.accounts.push({ id, name: v.name, inst: 'Imported', type: v.type, opening: 0, owner: 'me', goal: null, note: 'Created by import' }); });
  res.newCats.forEach((v, k) => { const id = 'c-' + uid(); idOf[k] = id; newCatIds.push(id); S.categories.splice(Math.max(0, S.categories.length - 1), 0, { id, name: v.name, group: v.group, bucket: null, wg: null, custom: true }); });
  res.items.forEach(it => {
    const t = { id: uid(), type: it.type, amount: it.amount, date: it.date, account: idOf[it.from] || it.from, description: it.desc, batch };
    if (it.to) t.to = idOf[it.to] || it.to;
    if (it.category) t.category = idOf[it.category] || it.category;
    if (it.kind) t.incomeKind = it.kind;
    if (it.notes) t.notes = it.notes;
    if (it.nw && ['expense', 'refund', 'reimbursement'].includes(it.type)) t.nw = it.nw;
    if (it.tags && it.tags.length) t.tags = it.tags;
    S.transactions.push(t);
  });
  const wasFresh = !S.settings.welcomed;
  if (wasFresh) { S.settings.welcomed = true; if (!S.settings.name && U.wname) S.settings.name = U.wname.trim(); S.settings.lastAccount = S.accounts.length ? S.accounts[0].id : ''; }
  save(); U.sheet = null; U.imp = null; if (wasFresh) U.tab = 'home'; render();
  toast(`${res.items.length} rows imported`, newAcctIds.length ? 'New accounts start at 0. Set their opening balance in Accounts.' : 'They are in Activity now.', {
    label: 'Undo', fn: () => { S.transactions = S.transactions.filter(t => t.batch !== batch); S.accounts = S.accounts.filter(a => !newAcctIds.includes(a.id)); S.categories = S.categories.filter(c => !newCatIds.includes(c.id)); if (wasFresh) S.settings.welcomed = false; save(); render(); },
  });
}

function openImport() { U.imp = null; U.sheet = 'import'; render(); }

function impSample() {
  return ['Date,Description,Amount,Category,Account,Type', '2026-12-01,Salary,10100000,,BCA,Income', '2026-12-02,Kopi,-45000,Coffee,blu,Expense', '2026-12-03,Gojek,-28000,Transport,blu,Expense', '2026-12-04,Move to travel,1000000,,BCA,Transfer'].join('\n');
}

function sheetImport() {
  const im = U.imp, close = `<button class="icon-btn" data-act="close" aria-label="Close">${svg('close')}</button>`;
  if (!im || im.error) {
    return `<div class="head"><h3>Bring your data in</h3>${close}</div>
    ${im && im.error ? `<div class="alert bad"><div>${esc(im.error)}</div></div>` : ''}
    <div class="card"><b>1. A backup from this app</b><div class="muted" style="margin:4px 0 10px">The file you made with Export backup (it ends in .json). It brings everything back.</div>
      <label class="btn block" for="impjson" style="text-align:center;cursor:pointer">Choose backup file</label><input type="file" id="impjson" accept="application/json,.json" style="display:none"></div>
    <div class="card"><b>2. A spreadsheet from anywhere</b><div class="muted" style="margin:4px 0 8px">A CSV from Google Sheets, Excel, a bank statement or another app. Everyone's columns are different, so after you choose the file, you tell the app which column is which.</div>
      <div class="muted" style="font-size:12.5px;margin-bottom:6px">Columns it can read, in any order and with any title:</div>
      <table class="mini" style="width:100%">${IMP_FIELDS.map(f => `<tr><td><b>${f.label}</b>${f.req ? ' <span class="pill warn">needed</span>' : ''}</td><td class="muted" style="font-size:12px">${esc(f.ex)}</td></tr>`).join('')}</table>
      <div class="hint">You can also have separate "money in" and "money out" columns instead of one Amount column.</div>
      <label class="btn pink block" for="csvfile" style="text-align:center;cursor:pointer;margin-top:6px">Choose spreadsheet file (.csv)</label><input type="file" id="csvfile" accept=".csv,.tsv,.txt,text/csv,text/plain" style="display:none">
      <button class="link" data-act="imp-sample" style="margin-top:8px">Download a sample file</button>
      <div class="hint">In Excel, Numbers or Google Sheets, use File, then Download or Save as, then CSV. The file is read on your device and goes nowhere else.</div></div>`;
  }
  const header = impHeader(im), body = impBody(im), res = impBuild(im), M = im.map;
  const colOpt = (sel, blank) => `<option value="-1" ${sel < 0 ? 'selected' : ''}>${blank || 'Not in my file'}</option>` + header.map((h, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${esc(h)}${body[0] && String(body[0][i] || '').trim() ? ' · e.g. ' + esc(String(body[0][i]).trim().slice(0, 16)) : ''}</option>`).join('');
  const fieldRow = f => `<div style="margin-bottom:10px"><div class="row"><b>${f.label}</b><span class="muted" style="font-size:12px">${esc(f.hint)}</span></div><select class="inp" style="margin-top:4px" data-imm="${f.k}">${colOpt(M[f.k])}</select></div>`;
  const typeMapped = M.type >= 0;
  const sampleRows = res.items.slice(0, 4).map(it => `<tr><td>${esc(shortDate(it.date))}</td><td>${esc(typeLabel(it.type))}</td><td style="text-align:right">${rp(it.amount)}</td><td>${esc(it.desc.slice(0, 18))}</td><td class="muted">${esc(it.fromName)}${it.toName ? ' → ' + esc(it.toName) : ''}</td></tr>`).join('');
  const skipSample = res.skipped.slice(0, 3).map(s => `Row ${s.line}: ${esc(s.why)}`).join('<br>');
  return `<div class="head"><h3>Match your columns</h3>${close}</div>
  <div class="muted" style="margin-bottom:8px">${esc(im.fileName || 'Your file')} · ${body.length} rows. Tell the app what each column is. I guessed from the titles, so check them.</div>
  <label class="row" style="padding:6px 0"><span>First row is column titles</span><input type="checkbox" data-im="hasHeader" ${im.hasHeader ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--pink)"></label>
  ${fieldRow(IMP_FIELDS[0])}
  <div style="margin-bottom:10px"><div class="row"><b>How is the amount stored?</b></div><select class="inp" style="margin-top:4px" data-im="amountMode"><option value="one" ${im.amountMode === 'one' ? 'selected' : ''}>One Amount column</option><option value="split" ${im.amountMode === 'split' ? 'selected' : ''}>Separate money in and money out columns</option></select></div>
  ${im.amountMode === 'one' ? fieldRow(IMP_FIELDS[1]) : `<div style="margin-bottom:10px"><b>Money in column</b><select class="inp" style="margin-top:4px" data-imm="mIn">${colOpt(im.mIn)}</select></div><div style="margin-bottom:10px"><b>Money out column</b><select class="inp" style="margin-top:4px" data-imm="mOut">${colOpt(im.mOut)}</select></div>`}
  ${IMP_FIELDS.slice(2).map(fieldRow).join('')}
  <h2>Reading the numbers</h2>
  <div class="two"><div><label class="f" style="margin-top:0">Dates look like</label><select class="inp" data-im="dateFmt"><option value="auto" ${im.dateFmt === 'auto' ? 'selected' : ''}>Work it out (day first)</option><option value="dmy" ${im.dateFmt === 'dmy' ? 'selected' : ''}>Day / month / year</option><option value="mdy" ${im.dateFmt === 'mdy' ? 'selected' : ''}>Month / day / year</option></select></div>
  <div><label class="f" style="margin-top:0">Numbers look like</label><select class="inp" data-im="numFmt"><option value="auto" ${im.numFmt === 'auto' ? 'selected' : ''}>Work it out</option><option value="id" ${im.numFmt === 'id' ? 'selected' : ''}>1.234.567,89</option><option value="en" ${im.numFmt === 'en' ? 'selected' : ''}>1,234,567.89</option></select></div></div>
  ${!typeMapped && im.amountMode === 'one' ? `<label class="f">Positive numbers (when nothing says otherwise) are</label><select class="inp" data-im="plainAs"><option value="expense" ${im.plainAs === 'expense' ? 'selected' : ''}>Money spent</option><option value="income" ${im.plainAs === 'income' ? 'selected' : ''}>Money received</option></select><div class="hint">If your file uses minus signs for spending, I already read those that way.</div>` : ''}
  ${M.acct < 0 ? `<label class="f">Put everything in this account</label><select class="inp" data-im="defAcct"><option value="">Create a new account</option>${S.accounts.filter(a => !a.archived && a.owner === 'me').map(a => `<option value="${a.id}" ${im.defAcct === a.id ? 'selected' : ''}>${esc(a.name)} (${esc(a.inst)})</option>`).join('')}</select>${!im.defAcct ? `<input class="inp" style="margin-top:8px" data-im="newAcctName" value="${esc(im.newAcctName)}" placeholder="Name of the new account">` : ''}` : ''}
  ${M.cat >= 0 ? `<label class="f">Categories I do not have yet</label><select class="inp" data-im="catPolicy"><option value="unclassified" ${im.catPolicy === 'unclassified' ? 'selected' : ''}>Put in Unclassified</option><option value="create" ${im.catPolicy === 'create' ? 'selected' : ''}>Create them from my file</option></select>` : ''}
  <label class="row" style="padding:12px 0 0"><span>Skip rows I already have</span><input type="checkbox" data-im="skipDup" ${im.skipDup ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--pink)"></label>
  <h2>What the app understood</h2>
  <div class="card choc" style="line-height:1.6"><b>${res.items.length}</b> row${res.items.length === 1 ? '' : 's'} ready${res.min ? ` · ${shortDate(res.min)} to ${shortDate(res.max)}` : ''}<br>Money in ${rp(res.income)} · Money out ${rp(res.expense)}
    ${res.dups ? `<div class="muted">${res.dups} already in the app, skipped</div>` : ''}${res.newAccts.size ? `<div class="muted">New accounts: ${[...res.newAccts.values()].map(a => esc(a.name)).join(', ')}</div>` : ''}${res.newCats.size ? `<div class="muted">New categories: ${[...res.newCats.values()].map(c => esc(c.group === 'Imported' || c.group === c.name ? c.name : c.group + ' / ' + c.name)).join(', ')}</div>` : ''}</div>
  ${sampleRows ? `<div class="card" style="padding:8px 10px;overflow-x:auto"><table class="mini" style="width:100%;font-size:12.5px"><tr class="muted"><td>Date</td><td>Type</td><td style="text-align:right">Amount</td><td>What</td><td>Account</td></tr>${sampleRows}</table></div>` : ''}
  ${res.skipped.length ? `<div class="alert warn"><div><b>${res.skipped.length} row${res.skipped.length === 1 ? '' : 's'} skipped</b><br>${skipSample}${res.skipped.length > 3 ? '<br>…' : ''}</div></div>` : ''}
  <div class="sticky-save"><button class="btn pink block" data-act="imp-go" ${res.items.length ? '' : 'disabled style="opacity:.5"'}>Import ${res.items.length} row${res.items.length === 1 ? '' : 's'}</button><button class="btn ghost block" style="margin-top:8px" data-act="imp-again">Choose a different file</button></div>`;
}
