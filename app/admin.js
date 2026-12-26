/* FC Britanico hub app: Admin (Registrations, Federation inbox with replies, Boot room kit count) */
(function () {
const F = () => window.FCB;
const SUBS = [['regs', 'Registrations'], ['inbox', 'Federation inbox'], ['kit', 'Boot room']];
const BUY = ['To buy', 'Ordered', 'Bought', 'Not needed'];
let open = null, kitSet = null, kc = null, buyAdd = false, redo = false;

function view(r) {
  const s = SUBS.some(x => x[0] === r.t) ? r.t : 'regs', X = F().A();
  const head = `<h1 class="hi">Admin</h1><nav class="subs">${SUBS.map(([k, n]) => `<a href="#admin-${k}" class="${k === s ? 'on' : ''}">${n}</a>`).join('')}<a href="#money">Finance</a></nav>`;
  if (!X) return head + F().waiting();
  return head + ({ regs, inbox, kit }[s])(X);
}

/* Registrations and medicals */
function regs(X) {
  const { esc, dShort } = F(), L = (X.admin && X.admin.list) || [];
  const in31 = new Date(Date.now() + 31 * 864e5).toISOString().slice(0, 10);
  const blocked = L.filter(x => x.status), soon = L.filter(x => !x.status && !x.staff && x.med && x.med <= in31);
  const ok = L.filter(x => !x.status && !soon.includes(x));
  const row = x => `<div class="pl"><span><b>${esc(x.name)}</b><small>${[x.staff ? 'Staff' : '', x.lic ? 'Licence ' + esc(x.lic) : '', x.med ? 'Medical to ' + dShort(x.med) : x.staff ? '' : 'No medical date', x.appt ? 'booked ' + dShort(x.appt) : ''].filter(Boolean).join(' · ')}</small></span></div>`;
  return `<div class="card"><div class="big" style="font-size:34px">${L.filter(x => !x.staff).length} <small>players registered</small></div>
    <div class="key"><span style="--c:var(--out)">${blocked.length} can't play yet</span><span style="--c:var(--wait)">${soon.length} medicals due</span></div>
    <p class="note">From the Federation, updated ${dShort(X.admin && X.admin.asOf)}. Medicals are for 1s players.</p></div>
  ${blocked.length ? `<div class="card att"><h3><i class="dot"></i>Can't play yet</h3>${blocked.map(x => `<div class="li"><b>${esc(x.name)}${x.staff ? ' (staff)' : ''}</b><small>${esc(x.status)}${x.need ? '. ' + esc(x.need) : ''}</small></div>`).join('')}</div>` : ''}
  ${soon.length ? `<div class="card att"><h3><i class="dot"></i>Medicals running out</h3>${soon.map(x => `<div class="li"><b>${esc(x.name)}: ${x.medState === 'expired' ? 'run out' : dShort(x.med)}</b><small>${x.appt ? 'Booked ' + dShort(x.appt) : 'Not booked yet'}</small></div>`).join('')}</div>` : ''}
  <div class="card"><h3>All clear <small class="note">${ok.length}</small></h3>${ok.map(row).join('')}</div>`;
}

/* Federation inbox, with Claude-drafted replies for those allowed */
function inbox(X) {
  const { esc, dShort, D } = F(), I = (X.inbox && X.inbox.list) || [], R = X.replies || {}, can = !!(D.me && D.me.canReply);
  const stLbl = { asked: 'Reply being drafted', drafted: 'Draft reply ready', approved: 'Reply on its way', sent: 'Replied' };
  const one = m => { const rp = R[m.id], isOpen = open === m.id;
    return `<button class="pl" data-msg="${esc(m.id)}"><span><b>${!m.opened ? '<i class="dot"></i>' : ''}${esc(m.subject || '(no subject)')}</b><small>${dShort(m.date)}${m.from ? ' · ' + esc(m.from) : ''}${m.owner ? ' · ' + esc(m.owner) : ''}${rp && stLbl[rp.status] ? ' · ' + stLbl[rp.status] : ''}</small></span>${m.action ? '<span class="tag warn">To do</span>' : ''}</button>
    ${isOpen ? `<div class="plx">${m.summary ? `<p>${esc(m.summary)}</p>` : ''}${m.action ? `<p><b>To do:</b> ${esc(m.action)}</p>` : ''}${m.note ? `<p class="note">${esc(m.note)}</p>` : ''}${m.tag ? `<p class="note">${esc(m.tag)}</p>` : ''}
      ${can ? reply(m, rp) : '<p class="note">Replies to the Federation are sent by Neil or James.</p>'}</div>` : ''}`; };
  return `<div class="card"><p class="note">The last ${I.length} emails from the Federation, checked ${dShort(X.inbox && X.inbox.asOf)}.${can ? ' Tap one to read it or reply.' : ''}</p></div>
  <div class="card">${I.map(one).join('') || '<p class="note">No Federation emails.</p>'}</div>`;
}
function reply(m, rp) {
  const { esc } = F(), st = rp ? rp.status : '';
  const ask = (lbl, ph) => `<form class="tf" data-ask="${esc(m.id)}"><label>${lbl}<textarea name="t" rows="3" placeholder="${ph}" required></textarea></label><button class="btn">Ask for a draft</button><p class="note rmsg"></p></form>`;
  if (!st || (st === 'drafted' && redo)) return ask(st ? 'What should change?' : 'Reply: say what it should do', 'e.g. confirm the new kick-off time and thank them');
  if (st === 'asked') return `<p class="note">A draft has been asked for (${esc(rp.askedBy)}: "${esc(rp.request)}"). It shows here when ready.</p><button class="btn ghost" data-cancel="${esc(m.id)}">Cancel the request</button>`;
  if (st === 'drafted') return `<div class="card" style="background:var(--soft)"><h3>Draft reply</h3><p style="white-space:pre-wrap">${esc(rp.draft)}</p>${rp.english ? `<details><summary>In English</summary><p style="white-space:pre-wrap">${esc(rp.english)}</p></details>` : ''}</div>
    <button class="btn" data-send="${esc(m.id)}">Send it</button><button class="btn ghost" data-redo="${esc(m.id)}">Ask for changes</button><button class="btn ghost" data-cancel="${esc(m.id)}">Don't reply</button><p class="note rmsg"></p>`;
  if (st === 'approved') return '<p class="note">Sending. It goes out through the Federation intranet shortly.</p>';
  return `<p class="note">Replied${rp.sentOn ? ' ' + esc(rp.sentOn) : ''}${rp.sentBy ? ' by ' + esc(rp.sentBy) : ''}.</p>`;
}

/* Boot room: monthly kit count, plus kit to buy */
const mn = m => { const p = String(m || '').split('-'); return p[1] ? new Date(+p[0], +p[1] - 1, 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' }) : m; };
const KCOL = { Navy: '#14234B', White: '#FFFFFF', Red: '#C0392B' };
const shirt = (fill, cls) => `<svg class="shirt${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-.6 1.4-2 2.3-4 2.3S8.6 4.4 8 3z" fill="${fill}" stroke="#8A93A8" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
function sets(K) { return ['Navy', 'White', 'Red'].filter(s => (K.items || []).some(i => i.set === s)); }
function startCount(K, set) {
  const it = (K.items || []).filter(i => i.set === set), eq = (K.items || []).filter(i => i.set === 'Equipment');
  kc = { set, shirts: {}, shorts: {}, socks: { pairs: '', worn: '' }, shortsWorn: '', equip: {}, note: '' };
  it.filter(i => i.item === 'Shirt').forEach(i => kc.shirts[i.num] = i.state === 'Missing' ? 'Missing' : i.state === 'Worn' ? 'Worn' : 'Good');
  it.filter(i => i.item === 'Shorts').forEach(i => kc.shorts[i.size] = i.count == null ? '' : i.count);
  const so = it.find(i => i.item === 'Socks'); if (so) kc.socks.pairs = so.count == null ? '' : so.count;
  eq.forEach(i => kc.equip[i.item] = i.count == null ? '' : i.count);
}
function kit(X) {
  const { esc, dShort, eur, D } = F(), K = X.kit || {}, S = sets(K), me = (D.me && D.me.name) || '';
  if (kitSet && !kc) startCount(K, kitSet);
  if (kc) return countForm(K);
  const ck = K.checkers || {}, C = K.counts || [], B = (K.buy || []).filter(b => b.status !== 'Bought' && b.status !== 'Not needed');
  const thisMonth = s => C.find(c => c.set === s && c.month === K.month);
  return `<div class="card${K.due ? ' att' : ''}"><h3>${K.due ? '<i class="dot"></i>' : ''}Kit count, ${esc(mn(K.month) || 'this month')}</h3><p class="note">Once a month, first week. Count each kit and confirm it.</p>
    ${S.map(s => { const c = thisMonth(s); return `<button class="pl" data-count="${s}"><span style="display:flex;gap:10px;align-items:center">${shirt(KCOL[s])}<span><b>${s} kit</b><small>${ck[s] ? esc(ck[s]) + ' checks it' : 'No checker set'}${c ? ' · done ' + dShort(c.on) + ' by ' + esc(c.by) : ' · not done yet'}</small></span></span>${c ? '<span class="tag">Done</span>' : '<b>Count ›</b>'}</button>`; }).join('')}</div>
  <div class="card"><h3>To buy</h3>${B.map(b => `<div class="li"><b>${esc(b.item)}${b.qty ? ' x' + b.qty : ''}${b.cost ? ', ' + eur(b.cost) : ''}</b><small>${esc(b.set || '')}${b.note ? ' · ' + esc(b.note) : ''}${b.by ? ' · added by ' + esc(b.by) : ''}</small>
    <div class="chips">${BUY.map(s => `<button class="chipb${b.status === s ? ' on' : ''}" data-buy="${esc(b.id)}" data-st="${s}">${s}</button>`).join('')}</div></div>`).join('') || '<p class="note">Nothing on the list.</p>'}
    ${passBox(K, B, X)}
    ${buyAdd ? `<form class="tf" id="badd"><label>What<input name="item" required></label><label>Kit<input name="set" placeholder="Navy, White, Red, Equipment"></label><label>How many<input name="qty" type="number" min="1" inputmode="numeric"></label><label>Cost (€)<input name="cost" type="number" min="0" step="0.01" inputmode="decimal"></label><label>Note<input name="note"></label><button class="btn">Add</button><button type="button" class="btn ghost" id="bcancel">Cancel</button><p class="note rmsg"></p></form>` : '<button class="btn ghost" id="baddb">+ Add something to buy</button>'}</div>
  ${C.length ? `<div class="card"><h3>Past counts</h3>${C.slice(0, 8).map(c => `<div class="li"><b>${esc(c.set)} kit, ${esc(mn(c.month))}</b><small>${dShort(c.on)} by ${esc(c.by)} · Shirts: ${esc(c.shirts)}${c.shorts ? ' · Shorts: ' + esc(c.shorts) : ''}${c.socks ? ' · Socks: ' + esc(c.socks) : ''}${c.note ? ' · ' + esc(c.note) : ''}</small></div>`).join('')}</div>` : ''}`;
}
// Pass the shopping list to someone: it goes in their Tasks with the list (was only in the old hub)
function passBox(K, B, X) {
  const { esc, dShort } = F(), by = K.buyer, ppl = X.people || [];
  if (!B.some(b => b.status === 'To buy')) return '';
  const done = by && by.to;
  return '<form class="tf" id="bpass"><p class="note">' + (done ? 'Passed to ' + esc(by.to) + ' on ' + dShort(by.on) + '. It is in their Tasks.' : 'Who will buy these? It goes in their Tasks with the list.') + '</p>'
    + '<label>Who buys it<select name="who"><option value="">Pick someone</option>' + ppl.map(p => '<option' + (done && by.to === p ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></label>'
    + '<button class="btn ghost">' + (done ? 'Pass it on again' : 'Pass the list on') + '</button><p class="note rmsg"></p></form>';
}
function countForm(K) {
  const { esc } = F(), nums = Object.keys(kc.shirts).map(Number).sort((a, b) => a - b), col = { Good: 'var(--in)', Missing: 'var(--out)', Worn: 'var(--wait)' };
  const n = (k, v, nm) => `<label class="cnt">${esc(k)}<input type="number" min="0" max="99" inputmode="numeric" data-${nm}="${esc(k)}" value="${v === '' || v == null ? '' : v}"></label>`;
  return `<button class="btn ghost" id="kback">‹ Back to the boot room</button>
  <div class="card"><h3 style="display:flex;gap:8px;align-items:center">${shirt(KCOL[kc.set])}${kc.set} kit: shirts</h3><p class="note">Tap a shirt to change it: there, missing or worn out.</p>
    <div class="shirts">${nums.map(x => `<button class="shirtb ${kc.shirts[x].toLowerCase()}" data-shirt="${x}">${shirt(kc.shirts[x] === 'Missing' ? 'none' : kc.shirts[x] === 'Worn' ? '#F5C518' : KCOL[kc.set])}<b>${x}</b><small>${kc.shirts[x] === 'Good' ? 'there' : kc.shirts[x].toLowerCase()}</small></button>`).join('')}</div>
    <p class="note">${nums.filter(x => kc.shirts[x] !== 'Missing').length} of ${nums.length} there</p></div>
  ${Object.keys(kc.shorts).length ? `<div class="card"><h3>Shorts</h3><div class="cnts">${Object.keys(kc.shorts).map(s => n(s, kc.shorts[s], 'short')).join('')}${n('Worn', kc.shortsWorn, 'short')}</div></div>` : ''}
  <div class="card"><h3>Socks</h3><div class="cnts">${n('Pairs', kc.socks.pairs, 'sock')}${n('To replace', kc.socks.worn, 'sock')}</div></div>
  <div class="card"><h3>Equipment</h3><p class="note">Shared by every team. Only needs counting once a month.</p><div class="cnts">${Object.keys(kc.equip).map(e => n(e, kc.equip[e], 'eq')).join('')}</div></div>
  <div class="card"><label class="tf">Anything to add<textarea id="knote" rows="2">${esc(kc.note)}</textarea></label></div>
  <button class="btn" id="ksave">Save and confirm the ${kc.set.toLowerCase()} kit</button><p class="note" id="kmsg"></p>`;
}

function wire(r) {
  const { act, toast, render, $, A } = F(), q = s => document.querySelectorAll(s);
  const busy = async (el, fn, args, ok) => { const m = el.closest('.plx, .card, form') && el.closest('.plx, .card, form').querySelector('.rmsg'); if (m) m.textContent = 'Saving…'; try { await act(fn, args); if (ok) ok(); render(); } catch (e) { if (m) m.textContent = 'Not saved: ' + e.message; else toast(e.message); } };
  q('[data-msg]').forEach(b => b.addEventListener('click', () => { open = open === b.dataset.msg ? null : b.dataset.msg; redo = false; render(); }));
  q('form[data-ask]').forEach(f => f.addEventListener('submit', ev => { ev.preventDefault(); busy(f, 'askReply', [f.dataset.ask, f.t.value], () => { redo = false; toast('Asked for a draft'); }); }));
  q('[data-send]').forEach(b => b.addEventListener('click', () => busy(b, 'approveReply', [b.dataset.send], () => toast('Sending'))));
  q('[data-cancel]').forEach(b => b.addEventListener('click', () => busy(b, 'cancelReply', [b.dataset.cancel], () => { redo = false; })));
  q('[data-redo]').forEach(b => b.addEventListener('click', () => { redo = true; render(); }));
  q('[data-count]').forEach(b => b.addEventListener('click', () => { kitSet = b.dataset.count; kc = null; render(); window.scrollTo(0, 0); }));
  const kb = $('#kback'); if (kb) kb.addEventListener('click', () => { kitSet = null; kc = null; render(); });
  q('[data-shirt]').forEach(b => b.addEventListener('click', () => { const x = b.dataset.shirt, c = ['Good', 'Missing', 'Worn']; kc.shirts[x] = c[(c.indexOf(kc.shirts[x]) + 1) % 3]; render(); }));
  q('[data-short]').forEach(i => i.addEventListener('input', () => { if (i.dataset.short === 'Worn') kc.shortsWorn = i.value; else kc.shorts[i.dataset.short] = i.value; }));
  q('[data-sock]').forEach(i => i.addEventListener('input', () => { kc.socks[i.dataset.sock === 'Pairs' ? 'pairs' : 'worn'] = i.value; }));
  q('[data-eq]').forEach(i => i.addEventListener('input', () => { kc.equip[i.dataset.eq] = i.value; }));
  const kn = $('#knote'); if (kn) kn.addEventListener('input', () => kc.note = kn.value);
  const ks = $('#ksave'); if (ks) ks.addEventListener('click', async () => {
    const m = $('#kmsg'), s = kc.set, nums = Object.keys(kc.shirts).map(Number);
    const c = { shirts: { [s]: { missing: nums.filter(x => kc.shirts[x] === 'Missing'), worn: nums.filter(x => kc.shirts[x] === 'Worn') } },
      shorts: { [s]: Object.assign({}, kc.shorts, { worn: kc.shortsWorn }) }, socks: { [s]: kc.socks }, equip: kc.equip };
    ks.disabled = true; m.textContent = 'Saving…';
    try { await act('saveKitCheck', [c]); await act('confirmKitCount', [s, kc.note]); kitSet = null; kc = null; toast(s + ' kit confirmed. Thanks.'); render(); window.scrollTo(0, 0); }
    catch (e) { ks.disabled = false; m.textContent = 'Not saved: ' + e.message; }
  });
  q('[data-buy]').forEach(b => b.addEventListener('click', () => busy(b, 'setKitBuy', [b.dataset.buy, b.dataset.st])));
  const ba = $('#baddb'); if (ba) ba.addEventListener('click', () => { buyAdd = true; render(); });
  const bc = $('#bcancel'); if (bc) bc.addEventListener('click', () => { buyAdd = false; render(); });
  const bp = $('#bpass'); if (bp) bp.addEventListener('submit', ev => { ev.preventDefault(); const w = bp.who.value; if (!w) { bp.querySelector('.rmsg').textContent = 'Pick who will buy it'; return; } busy(bp, 'passKitList', [w], () => toast('Passed to ' + w)); });
  const bf = $('#badd'); if (bf) bf.addEventListener('submit', ev => { ev.preventDefault(); const x = {}; new FormData(bf).forEach((v, k) => x[k] = v); busy(bf, 'addKitBuy', [x], () => { buyAdd = false; toast('Added'); }); });
}
window.FCBX = window.FCBX || {};
window.FCBX.admin = { view, wire };
})();
