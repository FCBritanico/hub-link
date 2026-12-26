/* FC Britanico hub app: Money (Today, Money in and out + bank upload, Fees, Cash plan, Budget, Invoices) */
(function () {
const F = () => window.FCB;
const SUBS = [['today', 'Today'], ['moves', 'In and out'], ['fees', 'Fees'], ['cash', 'Cash plan'], ['budget', 'Budget'], ['invoices', 'Invoices']];
const MONTHS = ['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
let decided = {}, mvEdit = null, mvF = 'all', upMsg = '', upBusy = false, INV = null, invLoading = false, invAdd = false, invMsg = '', feeTeam = 'all';

function view(r) {
  const s = SUBS.some(x => x[0] === r.t) ? r.t : 'today', X = F().A();
  const head = `<h1 class="hi">Finance</h1><nav class="subs">${SUBS.map(([k, n]) => `<a href="#money-${k}" class="${k === s ? 'on' : ''}">${n}</a>`).join('')}</nav>`;
  if (!X || !X.finance) return head + F().waiting();
  if (s !== 'today' && !X.money) return head + '<div class="card"><p class="note">This screen fills in at the next update, within 15 minutes.</p></div>';
  return head + ({ today, moves, fees, cash, budget, invoices }[s])(X);
}
const amt = v => { const { eur } = F(); return `<b class="${+v > 0 ? 'pos' : ''}">${+v > 0 ? '+' : ''}${eur(v)}</b>`; };

/* Today */
function today(X) {
  const { esc, eur, dShort } = F(), Fi = X.finance, fe = Fi.fees || {}, s = Fi.season || {}, lu = (X.money || {}).lastUpload || Fi.lastUpload;
  const att = (Fi.attention || []).map(a => `<div class="li"><b>${esc(a.title)}</b><small>${esc(a.note || '')}${a.amount ? ' · ' + eur(a.amount) : ''}</small>
    ${a.decide && a.id ? (decided[a.id] ? `<p class="note">${decided[a.id] === 'y' ? 'Approved, added to the cash plan.' : 'Not now, kept on file.'} <button class="chipb" data-undo="${esc(a.id)}">Undo</button></p>` : `<div class="chips"><button class="chipb on" data-yes="${esc(a.id)}">Approve</button><button class="chipb" data-no="${esc(a.id)}">Not now</button></div>`) : ''}</div>`).join('');
  return `<div class="row2"><div class="card"><small class="lb">In the bank</small><div class="num">${eur(Fi.cashToday)}</div><small class="note">${esc(Fi.cashNote || '')}</small></div>
    <a class="card" href="#money-fees" style="text-decoration:none;color:inherit"><small class="lb">Fees owed</small><div class="num">${eur(fe.owed)}</div><small class="note">${fe.players || 0} players ›</small></a></div>
  ${att ? `<div class="card att"><h3><i class="dot"></i>Needs a look</h3>${att}</div>` : ''}
  <a class="card" href="#money-cash" style="display:block;text-decoration:none;color:inherit"><h3>The season ›</h3><dl class="meta"><dt>End of July</dt><dd>${eur(s.end)} expected</dd><dt>Lowest point</dt><dd>${eur(s.low)} around ${esc(s.lowD || '')}</dd>${s.budget != null ? `<dt>Budget said</dt><dd>${eur(s.budget)}</dd>` : ''}</dl></a>
  <div class="card"><h3>Bank statement</h3><p class="note">${lu ? `Last upload ${dShort(lu.on)}${lu.by ? ' by ' + esc(lu.by) : ''}.` : 'No upload yet.'} Upload the Santander download each week and the fees tick themselves off.</p><a class="btn" href="#money-moves">Upload a statement</a></div>
  ${(Fi.upcoming || []).length ? `<div class="card"><h3>Coming up</h3>${Fi.upcoming.map(u => `<div class="ln"><span>${esc(u[0])}<small>${esc(u[2])} · ${esc(u[3])}</small></span><b>${eur(u[4])}</b></div>`).join('')}</div>` : ''}`;
}

/* Money in and out, with the bank upload */
function moves(X) {
  const { esc, dShort } = F(), M = X.money, L = M.moves || [];
  const show = L.filter(r => mvF === 'all' || (mvF === 'in' ? r[3] > 0 : mvF === 'out' ? r[3] < 0 : r[2] === 'To check'));
  const tc = L.filter(r => r[2] === 'To check').length;
  const row = (r, i) => { const ed = mvEdit === r[6];
    return `<button class="pl" data-mv="${esc(r[6])}"><span><b>${esc(r[1] || '')}</b><small>${dShort(r[0])} · ${r[2] === 'To check' ? '<span class="tag warn">To sort</span>' : esc(r[2])}${r[5] ? ' · ' + esc(r[5]) : ''}</small></span>${amt(r[3])}</button>
    ${ed ? `<form class="tf plx" id="mvf" data-key="${esc(r[6])}"><label>What is it<select name="cat">${['To check'].concat(M.cats || []).map(c => `<option${c === r[2] ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label>Note<input name="note" value="${esc(r[5] || '')}"></label><button class="btn">Save</button><p class="note rmsg"></p></form>` : ''}`; };
  return `<div class="card"><h3>Upload a bank statement</h3><p class="note">The Santander download (MovimientosCuenta.xlsx). Only new lines are added, so overlapping dates are fine.</p>
    <label class="btn${upBusy ? ' ghost' : ''}" style="display:flex;align-items:center;justify-content:center">${upBusy ? 'Adding…' : 'Choose the file'}<input type="file" id="bankFile" accept=".xls,.xlsx,.csv" hidden${upBusy ? ' disabled' : ''}></label>
    <div class="note" id="upMsg">${upMsg}</div></div>
  <div class="chips" style="margin:4px 0 10px">${[['all', 'All'], ['in', 'Money in'], ['out', 'Money out'], ['check', 'To sort' + (tc ? ' (' + tc + ')' : '')]].map(([k, n]) => `<button class="chipb${mvF === k ? ' on' : ''}" data-mvf="${k}">${n}</button>`).join('')}</div>
  <div class="card">${show.slice(0, 120).map(row).join('') || '<p class="note">Nothing here.</p>'}<p class="note">Tap a line to change what it is.</p></div>`;
}

/* Fees */
// Row: [team, surname, first, signing paid, monthly rate, months, note, short]. Owed = unpaid months + registration
// (1s €85, 2s €40, if no signing fee paid) + any shortfall: the same sum as the hub's Home "fees owed" figure.
const regFee = r => r[0] === '1s' ? 85 : 40;
function feeRow(r, due) {
  const m = r[5], reg = r[3] ? 0 : regFee(r), short = +r[7] || 0;
  if (m === 'S') return { paidSeason: true, reg: 0, short: 0, owed: 0, cells: [] };
  const cells = MONTHS.slice(0, Math.max(due, 0)).map((k, i) => { const v = m[i]; return [k, v === 'N' ? 'n' : v == null || v === 0 ? 'u' : 'p']; });
  const unpaid = cells.filter(c => c[1] === 'u').length, monthly = unpaid * (r[4] || 40);
  return { owed: monthly + reg + short, monthly, reg, short, unpaid, cells };
}
function fees(X) {
  const { esc, eur } = F(), M = X.money, due = M.dueNow || 0, R = (M.fees || []).filter(r => feeTeam === 'all' || r[0] === feeTeam);
  const rows = R.map(r => Object.assign({ r }, feeRow(r, due))).sort((a, b) => b.owed - a.owed || String(a.r[1]).localeCompare(b.r[1]));
  const owing = rows.filter(x => x.owed > 0), clear = rows.filter(x => !x.owed);
  const teams = [...new Set((M.fees || []).map(r => r[0]))];
  const card = x => `<div class="li"><b>${esc((x.r[2] ? x.r[2] + ' ' : '') + x.r[1])}${x.owed ? ' · ' + eur(x.owed) : ''}</b><small>${x.paidSeason ? 'Paid the season up front' : (x.reg ? `<span class="fm u">Reg</span>` : `<span class="fm p">Reg</span>`) + x.cells.map(c => `<span class="fm ${c[1]}">${c[0]}</span>`).join('')}${x.short ? ` <span class="fm u">${eur(x.short)} short</span>` : ''}${x.r[6] ? '<br>' + esc(x.r[6]) : ''}</small></div>`;
  return `<div class="card"><div class="big" style="font-size:34px">${eur(owing.reduce((a, x) => a + x.owed, 0))} <small>owed</small></div>
    <p class="note">${owing.length} players. Registration ${eur(rows.reduce((a, x) => a + (x.reg || 0), 0))}, monthly fees up to ${MONTHS[due - 1] || 'now'} ${eur(rows.reduce((a, x) => a + (x.monthly || 0), 0))}${rows.some(x => x.short) ? ', short payments ' + eur(rows.reduce((a, x) => a + (x.short || 0), 0)) : ''}. Card payments tick themselves off every hour, bank transfers when the statement is uploaded.</p>
    <div class="chips">${['all'].concat(teams).map(t => `<button class="chipb${feeTeam === t ? ' on' : ''}" data-ft="${esc(t)}">${t === 'all' ? 'Everyone' : esc(t)}</button>`).join('')}</div></div>
  ${owing.length ? `<div class="card att phn"><h3><i class="dot"></i>Still to pay</h3>${owing.map(card).join('')}</div>` : ''}
  <div class="card phn"><h3>Up to date <small class="note">${clear.length}</small></h3>${clear.map(card).join('')}</div>
  ${feeTable(rows, due)}`;
}
// Laptop only: the full fees table, every player and every month, like the full hub. Notes show on hover.
function feeTable(rows, due) {
  const { esc, eur } = F();
  const cell = (r, i) => { const m = r[5], v = m === 'S' ? 'S' : (m || [])[i];
    if (m === 'S') return '<td class="fc fss">Season</td>';
    if (v === 'N') return '<td class="fc fna">n/a</td>';
    if (v == null || v === 0) return i < due ? '<td class="fc fdu">Due</td>' : '<td class="fc"></td>';
    return `<td class="fc fok">${eur(v)}</td>`; };
  return `<div class="card lapo fees"><h3>Every player <small class="note">${rows.length}, notes on hover</small></h3><div class="tw"><table class="ft"><thead><tr><th>Player</th><th>Team</th><th>Reg</th>${MONTHS.map(m => `<th>${m}</th>`).join('')}<th>Owed</th></tr></thead><tbody>
  ${rows.map(x => { const r = x.r; return `<tr${r[6] ? ` title="${esc(r[6])}"` : ''}><td>${esc((r[2] ? r[2] + ' ' : '') + r[1])}${r[6] ? ' <i class="nt">i</i>' : ''}</td><td>${esc(r[0])}</td>${r[5] === 'S' || !x.reg ? `<td class="fc fok">${r[3] ? eur(r[3]) : 'Paid'}</td>` : `<td class="fc fdu">${eur(x.reg)}</td>`}${MONTHS.map((_, i) => r[5] === 'S' ? (i ? '' : `<td class="fc fss" colspan="${MONTHS.length}">Paid the season up front</td>`) : cell(r, i)).join('')}<td class="ow"${x.short ? ` title="Includes ${eur(x.short)} short paid"` : ''}>${x.owed ? eur(x.owed) : ''}</td></tr>`; }).join('')}
  </tbody></table></div></div>`;
}

/* Cash plan */
function cash(X) {
  const { esc, eur, dShort } = F(), M = X.money, N = M.netMonths || [], P = M.planCum || [], ye = M.yearEnd || {}, T = M.totals || {};
  const max = Math.max(1, ...N.map(x => Math.abs(x[1])), ...P.filter(x => x != null).map(Math.abs));
  return `<div class="card"><h3>The bank, month by month</h3><p class="note">Solid: what happened. Light: the forecast. The line is what the budget planned.</p>
    <div class="cbars">${N.map((x, i) => `<div class="cb"><div class="cbi"><i class="${x[2] === 'f' ? 'f' : ''}" style="height:${Math.max(2, Math.abs(x[1]) / max * 100)}%"></i>${P[i] != null ? `<s style="bottom:${Math.max(0, P[i]) / max * 100}%"></s>` : ''}</div><small>${esc(x[0])}</small></div>`).join('')}</div>
    <dl class="meta"><dt>Season started with</dt><dd>${eur(T.BAL_OPEN)}</dd><dt>In so far</dt><dd>${eur(T.IN_SEASON)}</dd><dt>Out so far</dt><dd>${eur(T.OUT_SEASON)}</dd><dt>Now</dt><dd>${eur(T.BAL_NOW)}</dd><dt>End of July</dt><dd>${eur((N[N.length - 1] || [])[1])} forecast</dd></dl></div>
  <div class="card"><h3>To 31 December</h3><dl class="meta"><dt>Still to pay</dt><dd>${eur(ye.out)}</dd><dt>Events</dt><dd>${eur(ye.events)}</dd><dt>Fees expected</dt><dd>${eur(ye.fees)}</dd></dl></div>
  <div class="card"><h3>Coming up and to pay</h3>${(M.schedule || []).map(s => `<div class="ln"><span>${esc(s[1])}<small>${esc(s[0])} · ${s[3] === 'overdue' ? '<span class="tag bad">Overdue</span>' : s[6] === 'decide' ? '<span class="tag warn">To decide</span>' : esc(s[3])}${s[4] ? ' · ' + esc(s[4]) : ''}</small></span>${amt(s[2])}</div>`).join('') || '<p class="note">Nothing scheduled.</p>'}</div>`;
}

/* Budget */
function budget(X) {
  const { esc, eur } = F(), B = X.money.budget || { income: [], spend: [] }, Lg = X.money.leagues || [];
  const line = (l, inc) => { const [n, season, toDate, actual, note] = l, ref = toDate || season || 1, pct = Math.min(100, actual / Math.max(season, 1) * 100), tdp = Math.min(100, toDate / Math.max(season, 1) * 100);
    const off = inc ? actual >= toDate : actual <= toDate;
    return `<div class="li"><b>${esc(n)}</b><small>${eur(actual)} so far · budget ${eur(season)} for the season, ${eur(toDate)} by now</small>
      <div class="bar thin" style="position:relative;margin-top:6px"><i style="width:${pct}%;background:${off ? 'var(--in)' : 'var(--wait)'}"></i><s style="position:absolute;left:${tdp}%;top:-3px;bottom:-3px;width:2px;background:var(--ink)"></s></div>${note ? `<small>${esc(note)}</small>` : ''}</div>`; };
  return `<div class="card"><p class="note">The bar is the money so far against the whole season. The mark is where the budget expected us to be by now.</p></div>
  <div class="card"><h3>Money in</h3>${B.income.map(l => line(l, true)).join('')}</div>
  <div class="card"><h3>Money out</h3>${B.spend.map(l => line(l, false)).join('')}</div>
  ${Lg.length ? `<div class="card"><h3>League bills</h3>${Lg.map(l => `<div class="ln"><span>${esc(l[0])}<small>${eur(l[2])} paid of ${eur(l[1])}</small></span><b>${eur(l[1] - l[2])} left</b></div>`).join('')}</div>` : ''}`;
}

/* Invoices */
function invoices(X) {
  const { esc, eur, dShort, act, render } = F();
  if (!INV && !invLoading) { invLoading = true; act('listInvoices', []).then(l => { INV = l || []; invLoading = false; render(); }).catch(e => { invLoading = false; INV = []; invMsg = 'Could not load: ' + e.message; render(); }); }
  const open = (INV || []).filter(v => !/paid/i.test(v.status) || /to pay/i.test(v.status)), done = (INV || []).filter(v => !open.includes(v));
  const one = v => `<div class="li"><b>${esc(v.supplier)}, ${eur(v.amount)}</b><small>${dShort(v.date)}${v.what ? ' · ' + esc(v.what) : ''} · ${esc(v.status)}${v.payBack ? ' to ' + esc(v.payBack) : ''}${v.bank ? ' · in the bank ' + dShort(v.bank) : ''}${v.file ? ` · <a href="${esc(v.file)}" target="_blank" rel="noopener">see it</a>` : ''}</small>
    ${/to pay/i.test(v.status) ? `<div class="chips"><button class="chipb" data-invpaid="${esc(v.id)}" data-st="${v.paidBy === 'Someone' ? 'Paid back' : 'Paid'}">Mark ${v.paidBy === 'Someone' ? 'paid back' : 'paid'}</button></div>` : ''}</div>`;
  return `${invAdd ? `<div class="card"><h3>Add an invoice or receipt</h3><form class="tf" id="invf"><label>Who is it from<input name="supplier" required></label><label>Amount (€)<input name="amount" type="number" step="0.01" min="0" inputmode="decimal" required></label><label>Date<input name="date" type="date" value="${F().todayIso()}"></label><label>What for<input name="what"></label>
      <label>Who paid<div class="chips"><label class="chip"><input type="radio" name="paidBy" value="Club" checked><span>The club</span></label><label class="chip"><input type="radio" name="paidBy" value="Someone"><span>Someone, to pay back</span></label></div></label>
      <label>Pay back to<input name="payBack" placeholder="Only if someone paid"></label><label>Photo or PDF<input type="file" name="file" accept="image/*,application/pdf"></label>
      <button class="btn">Add</button><button type="button" class="btn ghost" id="invc">Cancel</button><p class="note rmsg">${invMsg}</p></form></div>` : `<button class="btn" id="inva">+ Add an invoice or receipt</button>${invMsg ? `<p class="note">${invMsg}</p>` : ''}`}
  ${INV == null ? '<div class="card"><p class="note">Loading invoices…</p></div>' : `<div class="card"><h3>To pay</h3>${open.map(one).join('') || '<p class="note">Nothing to pay.</p>'}</div><div class="card"><h3>Paid <small class="note">${done.length}</small></h3>${done.slice(0, 30).map(one).join('')}</div>`}`;
}
function readFile(f) {
  return new Promise((ok, no) => {
    if (f.size > 15e6) return no(new Error('That file is too big (over 15 MB).'));
    const r = new FileReader(); r.onerror = () => no(new Error('Could not read the file.'));
    if (f.type.indexOf('image/') !== 0 || f.size < 1.2e6) { r.onload = () => ok({ name: f.name, mime: f.type || 'application/octet-stream', data: String(r.result).split(',')[1] }); r.readAsDataURL(f); return; }
    r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 2000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok({ name: f.name.replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] }); }; im.onerror = () => ok({ name: f.name, mime: f.type, data: String(r.result).split(',')[1] }); im.src = r.result; };
    r.readAsDataURL(f);
  });
}
function loadXlsx() {
  if (window.XLSX) return Promise.resolve();
  return new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; sc.onload = ok; sc.onerror = () => no(new Error('Could not load the file reader. Check your connection and try again.')); document.head.appendChild(sc); });
}

function wire(r) {
  const { act, toast, render, $, esc, eur } = F(), q = s => document.querySelectorAll(s);
  const dec = (id, v, yes) => { decided[id] = v; render(); act('decide', [id, yes]).catch(e => { delete decided[id]; toast('Not saved: ' + e.message); render(); }); };
  q('[data-yes]').forEach(b => b.addEventListener('click', () => dec(b.dataset.yes, 'y', true)));
  q('[data-no]').forEach(b => b.addEventListener('click', () => dec(b.dataset.no, 'n', false)));
  q('[data-undo]').forEach(b => b.addEventListener('click', () => { const id = b.dataset.undo; delete decided[id]; render(); act('decide', [id, null]).catch(e => toast(e.message)); }));
  q('[data-mvf]').forEach(b => b.addEventListener('click', () => { mvF = b.dataset.mvf; mvEdit = null; render(); }));
  q('[data-mv]').forEach(b => b.addEventListener('click', () => { mvEdit = mvEdit === b.dataset.mv ? null : b.dataset.mv; render(); }));
  const mf = $('#mvf'); if (mf) mf.addEventListener('submit', async ev => { ev.preventDefault(); const m = mf.querySelector('.rmsg'); m.textContent = 'Saving…'; try { await act('setBankLine', [mf.dataset.key, mf.cat.value, mf.note.value]); mvEdit = null; toast('Saved'); render(); } catch (e) { m.textContent = 'Not saved: ' + e.message; } });
  const bf = $('#bankFile'); if (bf) bf.addEventListener('change', () => {
    const file = bf.files[0]; if (!file) return; upBusy = true; upMsg = 'Reading ' + esc(file.name) + '…'; render();
    const rd = new FileReader();
    rd.onload = async () => {
      try {
        await loadXlsx();
        const wb = XLSX.read(new Uint8Array(rd.result), { type: 'array', cellDates: true });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' })
          .map(row => row.map(x => x instanceof Date ? x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') : x));
        upMsg = 'Adding ' + esc(file.name) + '… this takes a few seconds.'; render();
        const res = await act('importBankRows', [rows]);
        upMsg = '<b>' + (res.added ? res.added + ' new payment' + (res.added === 1 ? '' : 's') + ' added' : 'Nothing new in this file') + '.</b> ' +
          (res.uncategorised ? res.uncategorised + ' to sort (tap "To sort" below).' : res.added ? 'All sorted.' : '') +
          (res.rows && res.rows.length ? '<br>' + res.rows.slice(0, 12).map(x => esc(x[1]) + ' ' + (x[2] > 0 ? '+' : '') + eur(x[2]) + (x[4] ? ' (' + esc(x[4]) + ')' : '')).join('<br>') : '');
      } catch (e) { upMsg = 'That didn’t work: ' + esc(e.message); }
      upBusy = false; render();
    };
    rd.readAsArrayBuffer(file);
  });
  q('[data-ft]').forEach(b => b.addEventListener('click', () => { feeTeam = b.dataset.ft; render(); }));
  const ia = $('#inva'); if (ia) ia.addEventListener('click', () => { invAdd = true; invMsg = ''; render(); });
  const ic = $('#invc'); if (ic) ic.addEventListener('click', () => { invAdd = false; render(); });
  const inf = $('#invf'); if (inf) inf.addEventListener('submit', async ev => {
    ev.preventDefault(); const m = inf.querySelector('.rmsg'), btn = inf.querySelector('button.btn'); btn.disabled = true; m.textContent = 'Adding…';
    try {
      const fd = new FormData(inf), x = {}; fd.forEach((v, k) => { if (k !== 'file') x[k] = v; });
      const f = inf.file.files[0], file = f ? await readFile(f) : null;
      const id = await act('addInvoice', [x, file]);
      invAdd = false; INV = null; invMsg = 'Added ' + esc(x.supplier) + ', ' + eur(x.amount) + (id ? ' (' + esc(id) + ')' : '') + '.'; render();
    } catch (e) { btn.disabled = false; m.textContent = 'Not added: ' + e.message; }
  });
  q('[data-invpaid]').forEach(b => b.addEventListener('click', async () => { b.textContent = '…'; try { await act('setInvoice', [b.dataset.invpaid, b.dataset.st]); const v = (INV || []).find(x => x.id === b.dataset.invpaid); if (v) v.status = b.dataset.st; toast('Marked ' + b.dataset.st.toLowerCase()); } catch (e) { toast(e.message); } render(); }));
}
window.FCBX = window.FCBX || {};
window.FCBX.money = { view, wire };
})();
