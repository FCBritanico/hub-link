/* FC Britanico hub app: Football (Matchday, Week ahead, Squad, Training, Players, Recruitment) */
(function () {
const F = () => window.FCB;
const SUBS = [['matchday', 'Matchday'], ['training', 'Training'], ['recruit', 'Recruits'], ['players', 'Players']];
const SIZE = { '1s': 18, '2s': 16, '7s': 12 };
const TELL = { '1s': 'Rudi', '2s': 'Alex', '7s': 'Chase' };
const FIT = ['Fit', 'Doubt', 'Injured'];
const REC = ['New', 'Spoken to', 'Invited to training', 'Came to training', '1s', '2s', 'Not this time', 'Gone quiet'];
let trSel = null, trMoved = {};
let pick = null, pickTeam = '', recOpen = null, recAdd = false, plOpen = null;

function head(r) {
  const { esc } = F(), t = r.t, s = r.s || 'matchday';
  return `<h1 class="hi">Football</h1>
  ${s === 'recruit' || s === 'week' || s === 'training' ? '' : `<div class="seg" role="tablist">${['1s', '2s', '7s'].map(k => `<a role="tab" href="#football-${k}-${s}" class="${k === t ? 'on' : ''}">${k}</a>`).join('')}</div>`}
  <nav class="subs">${SUBS.map(([k, n]) => `<a href="#football-${t}-${k}" class="${k === s ? 'on' : ''}">${n}</a>`).join('')}</nav>`;
}
function view(r) {
  if (r.s === 'squad') r = Object.assign({}, r, { s: 'matchday' });
  const s = r.s || 'matchday';
  const body = { matchday, squad: matchday, week, training, players, recruit }[s] || matchday; // old Squad links land on Matchday
  return head(r) + body(r.t);
}

/* Matchday: the existing screen, plus the kit for the week */
function matchday(t) {
  // Matchday and Squad merged into one page (Neil, 27 Dec): the game, availability, the picker, send buttons, then the rest.
  const { D, esc } = F(), K = D.snap.kitSwap;
  const html = F().football(t).replace(/^<h1 class="hi">Football<\/h1>\s*<div class="seg"[\s\S]*?<\/div>/, '');
  const cut = (from, to) => { const i = html.indexOf(from); if (i < 0) return ''; const j = to ? html.indexOf(to, i + from.length) : -1; return html.slice(i, j < 0 ? html.length : j); };
  const AV = '<div class="card"><div class="big">', SQ = '<div class="card"><h3>Squad</h3>', MD = '<div class="card"><h3>Match details</h3>', AT = '<div class="card att"><h3>Needs attention</h3>';
  const hero = html.slice(0, Math.max(0, html.indexOf(AV)));
  const avail = cut(AV, SQ);
  const det = (() => { const i = html.indexOf(MD); if (i < 0) return ''; const j = html.indexOf('</dl></div>', i); return html.slice(i, j + 11); })();
  const attn = cut(AT, '<a class="btn ghost" href="#football-');
  const kit = t === '7s' ? '' : '<div class="card"><h3>Kit this week</h3><p class="note">' + (K === true ? '1s in white, 2s in navy (swapped by hand).' : K === false ? 'Normal: 1s navy, 2s white (set by hand).' : 'Worked out from the opponent\u2019s colours.') + '</p><div class="chips">' + [['auto', 'Automatic'], ['normal', '1s navy'], ['swap', '1s white']].map(([k, n]) => '<button class="chipb' + ((K === null && k === 'auto') || (K === false && k === 'normal') || (K === true && k === 'swap') ? ' on' : '') + '" data-kit="' + k + '">' + n + '</button>').join('') + '</div></div>';
  const sq = squad(t), US = '<div class="card"><h3>Us this season</h3>', u = sq.indexOf(US);
  const rem = window.FCBR ? window.FCBR.game(t) : '';
  let fx = t === '2s' && window.FCBFX ? window.FCBFX.box() : '';
  // Neil, 31 Dec: same order as the 1s (next game, available, match details), and the league-message box kept small
  // so the players and the pitch come up quickly. The full status and the players' message are dropped here.
  if (fx.indexOf('<h3>Kick-off confirmed?</h3>') >= 0) fx = '<div class="card"><button class="btn ghost sm" data-fxopen>Paste the league message</button> <span class="note">when the league confirms the kick-off</span></div>';
  else if (fx.indexOf('<h3>Kick-off confirmed</h3>') >= 0) fx = fx.replace(/<dl class="meta">[\s\S]*?<\/dl>/, '').replace(/<div class="tf"><label>Message for the players[\s\S]*?<button class="btn" data-fxcopy>Copy the message<\/button>/, '').replace('<button class="btn ghost" data-fxopen>', '<button class="btn ghost sm" data-fxopen>');
  return hero + avail + det + fx + (u < 0 ? sq : sq.slice(0, u)) + (rem ? '<div class="card"><h3>Spond reminder</h3>' + rem + '</div>' : '') + attn + kit + (u < 0 ? '' : sq.slice(u));
}

/* Squad planning, closer to the old hub page (Neil, 31 Dec): colour-coded list with ticks, a formation pitch with a bench,
   position cover, still to answer, then the squad message. The line-up on the pitch is only for planning on this device. */
const FORMS = {
  11: { '4-3-3': [['LW', 'ST', 'RW'], ['CM', 'CM', 'CM'], ['LB', 'CB', 'CB', 'RB']], '4-4-2': [['ST', 'ST'], ['LM', 'CM', 'CM', 'RM'], ['LB', 'CB', 'CB', 'RB']], '3-5-2': [['ST', 'ST'], ['LM', 'CM', 'CM', 'CM', 'RM'], ['CB', 'CB', 'CB']] },
  7: { '2-3-1': [['ST'], ['LM', 'CM', 'RM'], ['CB', 'CB']], '3-2-1': [['ST'], ['CM', 'CM'], ['LB', 'CB', 'RB']] }
};
const COVER = { 11: { Keeper: 1, Defender: 5, Midfielder: 5, Forward: 3 }, 7: { Keeper: 1, Defender: 3, Midfielder: 4, Forward: 2 } };
const STN = { A: 'Available', P: 'Yet to confirm', U: 'Unavailable', N: 'Not in Spond event' };
let mdSel = null;
const mdKey = t => 'fcb_xi_' + t;
const mdGet = t => { try { return JSON.parse(localStorage.getItem(mdKey(t))) || {}; } catch (e) { return {}; } };
const mdSet = (t, x) => { try { localStorage.setItem(mdKey(t), JSON.stringify(x)); } catch (e) {} };
const mdSize = t => t === '7s' ? 7 : 11;
function mdState(t) {
  const x = mdGet(t), fs = Object.keys(FORMS[mdSize(t)]);
  if (!x.form || fs.indexOf(x.form) < 0) x.form = fs[0];
  x.place = x.place || {}; x.place[x.form] = x.place[x.form] || {};
  return x;
}
function squad(t) {
  const { D, esc, POS } = F(), T = (D.snap.teams || {})[t] || { players: [] }, P = T.players || [];
  const AB = { Keeper: 'GK', Defender: 'DEF', Midfielder: 'MID', Forward: 'FWD' };
  const saved = ((D.snap.picks || {})[t] || {}).names;
  // Everyone available starts in the squad, as on the old page; a saved squad wins.
  if (pickTeam !== t || !pick) { pickTeam = t; pick = new Set(saved ? saved.split(', ') : P.filter(x => x[2] === 'A').map(x => x[0])); }
  const sv = saved ? saved.split(', ') : [], same = !!saved && sv.length === pick.size && sv.every(n => pick.has(n));
  const st = mdState(t), pl = st.place[st.form];
  Object.keys(pl).forEach(k => { if (!pick.has(pl[k])) delete pl[k]; });
  const where = {}; Object.keys(pl).forEach(k => where[pl[k]] = k);
  const short = n => { const w = String(n).trim().split(/\s+/); return w.length > 1 ? w[0] + ' ' + w[w.length - 1][0] : n; };
  const cnt = s => P.filter(x => x[2] === s).length;
  const spot = (id, role) => { const n = pl[id]; return '<button class="mds' + (n ? ' full' : '') + (n && mdSel === n ? ' sel' : '') + '" data-spot="' + id + '"' + (n ? ' draggable="true" data-drag="' + esc(n) + '"' : '') + '><i>' + (n ? esc(short(n)) : role) + '</i><b>' + (n ? role : 'Empty') + '</b></button>'; };
  const rows = FORMS[mdSize(t)][st.form];
  const nSub = t === '7s' ? 5 : 7;
  const pitch = '<div class="mdpt">' + rows.map((r, i) => '<div class="mdr">' + r.map((role, j) => spot('r' + i + 'c' + j, role)).join('') + '</div>').join('') + '<div class="mdr">' + spot('gk', 'GK') + '</div></div>';
  const bench = '<div class="mdb"><h4>Bench</h4><div class="mdbs">' + Array.from({ length: nSub }, (_, i) => { const n = pl['b' + i]; return '<button class="mdsub' + (n ? ' full' : '') + (n && mdSel === n ? ' sel' : '') + '" data-spot="b' + i + '"' + (n ? ' draggable="true" data-drag="' + esc(n) + '"' : '') + '>' + (n ? esc(short(n)) : 'Sub ' + (i + 1)) + '</button>'; }).join('') + '</div></div>';
  const order = P.slice().sort((x, y) => 'APUN'.indexOf(x[2]) - 'APUN'.indexOf(y[2]) || POS.indexOf(x[1]) - POS.indexOf(y[1]));
  const list = '<div class="card mdlist"><p class="note">' + (window.matchMedia && matchMedia('(pointer:fine)').matches ? 'Drag a player onto the pitch, or tap them, then tap a spot. ' : 'Tap a player, then tap a spot on the pitch. ') + 'Everyone available starts in the squad. Untick anyone you are leaving out.</p>'
    + order.map(x => '<div class="mdrow"><button class="mdtick' + (pick.has(x[0]) ? ' on' : '') + '" data-tick="' + esc(x[0]) + '" aria-label="In the squad">' + (pick.has(x[0]) ? '\u2713' : '') + '</button><button class="mdbar s' + x[2] + (mdSel === x[0] ? ' sel' : '') + '" data-sel="' + esc(x[0]) + '" draggable="true" data-drag="' + esc(x[0]) + '"><span class="mdn">' + esc(x[0]) + '</span><span class="mdp2">' + (AB[x[1]] || '') + '</span><span class="mdst">' + (where[x[0]] ? (where[x[0]][0] === 'b' ? 'Bench' : 'On the pitch') : STN[x[2]] || '') + '</span></button></div>').join('') + '</div>';
  const placed = Object.keys(pl).length;
  const selBar = mdSel ? '<div class="mdselbar">' + esc(mdSel) + ' selected. Tap a spot' + (where[mdSel] ? ', or <button class="linkb" id="mdoff">take them off</button>' : '') + '. <button class="linkb" id="mdcancel">Cancel</button></div>' : '';
  const cover = COVER[mdSize(t)];
  const coverCard = '<div class="card"><h3>Position cover</h3>' + POS.map(ps => { const k = P.filter(x => x[1] === ps && pick.has(x[0])).length, need = cover[ps]; return '<div class="ln"><span>' + ({ Keeper: 'Keepers', Defender: 'Defenders', Midfielder: 'Midfielders', Forward: 'Forwards' })[ps] + '</span><b class="' + (k >= need ? 'cok' : 'cshort') + '">' + k + ' of ' + need + ' \u00b7 ' + (k >= need ? 'OK' : 'Short') + '</b></div>'; }).join('') + '</div>';
  const todo = P.filter(x => x[2] === 'P');
  const todoCard = '<div class="card"><h3>Still to answer <span class="cnt">' + todo.length + '</span></h3>' + (todo.length ? todo.map(x => '<div class="ln"><span>' + esc(x[0]) + '<small>No answer in Spond</small></span><button class="btn ghost sm" data-remind="' + esc(x[0]) + '">Copy reminder</button></div>').join('') : '<p class="note">Everyone has answered.</p>') + '</div>';
  const us = (D.snap.stats || {}).us;
  return '<div class="mdg"><div class="card mdhd"><div class="mdtop"><b>' + pick.size + ' in squad \u00b7 ' + placed + ' placed</b><span class="note">' + cnt('A') + ' in \u00b7 ' + cnt('P') + ' to confirm \u00b7 ' + (cnt('U') + cnt('N')) + ' out</span></div>'
    + '<div class="chips">' + Object.keys(FORMS[mdSize(t)]).map(f => '<button class="chipb' + (f === st.form ? ' on' : '') + '" data-form="' + f + '">' + f + '</button>').join('') + '<button class="chipb" id="mdclear">Clear</button></div>'
    + selBar + '<div class="pitch mdpitch">' + pitch + '</div>' + bench + '</div>' + list + '</div>'
    + '<button class="btn" id="psave">' + (same ? 'Squad saved. Save again' : 'Save the squad') + '</button><p class="note" id="pmsg2">' + (same ? 'Saved: ' + sv.length + ' players.' : saved ? 'Changed since it was saved.' : '') + '</p>'
    + '<div class="card"><h3>Share in WhatsApp</h3><p class="note">Copy it and paste it into the team\u2019s WhatsApp group.</p><textarea id="pmsg" readonly rows="12" style="width:100%;box-sizing:border-box;font:14px/1.45 Inter,sans-serif;padding:10px;border:1px solid var(--line);border-radius:12px;background:transparent;color:inherit;resize:vertical">' + esc(waMsg(t)) + '</textarea><button class="btn" id="pcopy">Copy for WhatsApp</button></div>'
    + coverCard + todoCard
    + (t === '1s' ? '<button class="btn ghost" id="ppack" data-t="' + t + '">Match pack PDF</button><p class="note" id="ppmsg">Puts the latest match pack on your phone, ready to share in the WhatsApp group straight after the squad message.</p>' : '')
    + (t === '1s' && us ? '<div class="card"><h3>Us this season</h3><dl class="meta"><dt>League</dt><dd>' + esc(us.pos) + ', ' + esc(us.pts) + ' pts (' + esc(us.record) + ')</dd><dt>Goals</dt><dd>' + esc(us.gf) + ' for, ' + esc(us.ga) + ' against</dd><dt>Clean sheets</dt><dd>' + esc(us.cs) + '</dd></dl>'
      + (us.results || []).slice(-5).reverse().map(x => '<div class="ln"><span>' + esc(x[1]) + ' ' + esc(x[2]) + '<small>' + esc(x[0]) + (x[5] ? ' \u00b7 ' + esc(x[5]) : '') + '</small></span><b>' + esc(x[3]) + '</b></div>').join('') + '<p class="note">' + esc(us.asOf || '') + '</p></div>' : '');
}
function mdPut(t, n, id) {
  const st = mdState(t), pl = st.place[st.form];
  const from = Object.keys(pl).find(k => pl[k] === n), there = pl[id];
  if (from) delete pl[from];
  if (there && there !== n) { if (from) pl[from] = there; }
  pl[id] = n; pick.add(n); mdSet(t, st);
}
function mdWire(t, render) {
  const { toast, $ } = F();
  const q = s => document.querySelectorAll(s);
  q('[data-tick]').forEach(b => b.addEventListener('click', () => { const n = b.dataset.tick; if (pick.has(n)) { pick.delete(n); const st = mdState(t); Object.keys(st.place).forEach(f => Object.keys(st.place[f]).forEach(k => { if (st.place[f][k] === n) delete st.place[f][k]; })); mdSet(t, st); } else pick.add(n); render(); }));
  q('[data-sel]').forEach(b => b.addEventListener('click', () => { mdSel = mdSel === b.dataset.sel ? null : b.dataset.sel; render(); }));
  q('[data-spot]').forEach(b => b.addEventListener('click', () => { const st = mdState(t), n = st.place[st.form][b.dataset.spot];
    if (mdSel) { mdPut(t, mdSel, b.dataset.spot); mdSel = null; } else if (n) mdSel = n; render(); }));
  q('[data-form]').forEach(b => b.addEventListener('click', () => { const st = mdState(t); st.form = b.dataset.form; mdSet(t, st); mdSel = null; render(); }));
  const cl = $('#mdclear'); if (cl) cl.addEventListener('click', () => { const st = mdState(t); st.place[st.form] = {}; mdSet(t, st); mdSel = null; render(); });
  const off = $('#mdoff'); if (off) off.addEventListener('click', () => { const st = mdState(t), pl = st.place[st.form]; Object.keys(pl).forEach(k => { if (pl[k] === mdSel) delete pl[k]; }); mdSet(t, st); mdSel = null; render(); });
  const cc = $('#mdcancel'); if (cc) cc.addEventListener('click', () => { mdSel = null; render(); });
  q('[data-drag]').forEach(b => b.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', b.dataset.drag); e.dataTransfer.effectAllowed = 'move'; }));
  q('[data-spot]').forEach(b => { b.addEventListener('dragover', e => { e.preventDefault(); b.classList.add('over'); }); b.addEventListener('dragleave', () => b.classList.remove('over'));
    b.addEventListener('drop', e => { e.preventDefault(); const n = e.dataTransfer.getData('text/plain'); if (n) { mdPut(t, n, b.dataset.spot); mdSel = null; render(); } }); });
  q('[data-remind]').forEach(b => b.addEventListener('click', async () => { const { D } = F(), T = (D.snap.teams || {})[t] || {}, n = b.dataset.remind, first = n.split(' ')[0];
    const opp = String(T.opponent || '').replace(/\s*\((h|a)\)$/, '');
    const txt = 'Hi ' + first + ', are you available for the ' + t + ' game v ' + opp + (T.when ? ', ' + T.when : '') + '? Please answer in Spond so we can pick the squad. Thanks';
    try { await navigator.clipboard.writeText(txt); toast('Reminder copied for ' + first); } catch (e) { toast(txt); } }));
}
function waMsg(t) {
  const { D, POS, POSN } = F(), T = (D.snap.teams || {})[t] || {}, P = T.players || [];
  const opp = String(T.opponent || '').replace(/\s*\((h|a)\)$/, ''), away = /\(a\)$/.test(String(T.opponent || ''));
  const m = String(T.when || '').match(/(\d{1,2}):(\d{2})/), meet = m ? String((+m[1] + 23) % 24).padStart(2, '0') + ':' + m[2] : '';
  const lines = [`FC Britanico ${t} squad v ${opp}`, `${T.when || ''}${away && T.venue ? ', ' + T.venue : ''}`, meet ? `Meet ${meet}, an hour before kick-off.` : '', away && T.map ? T.map : '', ''];
  POS.forEach(ps => { const L = P.filter(x => x[1] === ps && pick.has(x[0])).map(x => x[0]); if (L.length) lines.push(POSN[ps] + ': ' + L.join(', ')); });
  lines.push('', `If you can't make it, tell ${TELL[t]} as soon as possible.`);
  return lines.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim();
}

/* Match pack PDF. The hub's own pack builder runs out of sight inside the app (a hidden frame of the hub's Football page,
   view "<team>.pack"), saves the PDF to the club Drive and tells the app when it's done; the app then fetches it and shares it. */
let packFile = null;
const packEl = () => [document.getElementById('ppack'), document.getElementById('ppmsg')];
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-make]'); if (a) { e.preventDefault(); makePack(a.dataset.make); } });
const madeOn = at => new Date(at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const freshLink = t => ` <button class="linkb" data-make="${t}">Make a fresh one</button>`;
async function getPack(t) {
  const F = window.FCB, j = await (await fetch(F.API + '?api=apppack&t=' + t + '&s=' + encodeURIComponent(F.store.get('s') || ''))).json();
  if (!j.ok) return j;
  const bin = atob(j.b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  packFile = { t, at: j.at, file: new File([u], j.name, { type: 'application/pdf' }) };
  return j;
}
async function sharePack() {
  const [pp, m] = packEl(), made = 'Made ' + madeOn(packFile.at) + '. ', url = URL.createObjectURL(packFile.file);
  const dl = ` <a href="${url}" download="${window.FCB.esc(packFile.file.name)}">Download instead</a> ·` + freshLink(packFile.t);
  if (navigator.canShare && navigator.canShare({ files: [packFile.file] })) {
    try { await navigator.share({ files: [packFile.file], title: packFile.file.name }); if (m) m.innerHTML = made + 'Shared.' + dl; }
    catch (e) { if (m) m.innerHTML = made + (e.name === 'NotAllowedError' ? 'Tap the button again to share it.' : 'Not shared.') + dl; }
    return;
  }
  const a = document.createElement('a'); a.href = url; a.download = packFile.file.name; document.body.appendChild(a); a.click(); a.remove();
  if (m) m.innerHTML = made + 'Downloaded.' + dl;
}
function makePack(t) {
  const F = window.FCB; let [pp, m] = packEl();
  packFile = null;
  if (pp) { pp.disabled = true; pp.textContent = 'Making the match pack…'; }
  if (m) m.textContent = 'Making it now with the latest squad. Keep the app open, about 30 seconds.';
  const old = document.getElementById('packframe'); if (old) old.remove();
  const f = document.createElement('iframe'); f.id = 'packframe'; f.setAttribute('aria-hidden', 'true');
  f.src = F.API + '?k=' + encodeURIComponent(F.store.get('s') || '') + '&page=football&view=' + t + '.pack';
  f.style.cssText = 'position:fixed;left:-3000px;top:0;width:420px;height:900px;border:0;opacity:0;pointer-events:none';
  document.body.appendChild(f);
  let done = false, timer;
  const finish = async (ok, msg) => {
    if (done) return; done = true; clearTimeout(timer); window.removeEventListener('message', on); setTimeout(() => f.remove(), 1000);
    [pp, m] = packEl();
    let j = null; if (ok) { try { j = await getPack(t); } catch (e) {} }
    [pp, m] = packEl();
    if (pp) { pp.disabled = false; pp.textContent = j && j.ok ? 'Share the match pack' : 'Match pack PDF'; }
    if (m) m.innerHTML = j && j.ok ? 'Ready. Tap the button to share it in the WhatsApp group.' : 'Could not make it' + (msg ? ': ' + F.esc(msg) : '') + '.' + freshLink(t).replace('Make a fresh one', 'Try again');
  };
  const on = e => { const d = e.data || {}; if (d.fcbPack === 'done') finish(true); else if (d.fcbPack === 'fail') finish(false, d.msg); };
  window.addEventListener('message', on);
  timer = setTimeout(() => finish(true), 90000);
}
async function packTap(pp) {
  const t = pp.dataset.t, m = document.getElementById('ppmsg');
  if (packFile && packFile.t === t) return sharePack();
  pp.disabled = true; m.textContent = 'Getting the match pack…';
  try {
    const j = await getPack(t);
    if (j.ok) { pp.textContent = 'Share the match pack'; await sharePack(); }
    else if (j.none) makePack(t);
    else m.textContent = 'Could not get it: ' + window.FCB.esc(j.error || (j.signin ? 'sign in again' : 'try again'));
  } catch (e) { m.textContent = 'Could not get it. Check your connection and try again.'; }
  finally { if (!document.getElementById('packframe')) pp.disabled = false; }
}

/* Week ahead */
function week(t) {
  const { D, esc } = F(), Fb = D.snap.football || {}, wk = Fb.week || [];
  const routine = { Sun: 'Evening: week ahead and Spond reminder', Tue: 'Chase availability', Wed: 'Confirm the 7s', Thu: 'Finalise the 1s and 2s squads', Fri: 'Morning: send squads and the match pack' };
  return `<div class="card"><h3>Games</h3>${(Fb.games || []).map(g => `<a class="ln" href="#football-${esc(g.view)}-matchday"><span>${esc(g.team)}: ${esc(String(g.vs).replace(/\s*\((h|a)\)$/, ''))}<small>${esc(g.when)}${g.empty ? '' : ' · ' + g.a + ' in, ' + g.u + ' out'}</small></span><b>›</b></a>`).join('')}</div>
  ${wk.map(d => `<div class="card${d[0] === Fb.today ? ' today' : ''}"><h3>${esc(d[0])} ${esc(d[1])}</h3>${d[2].map(e => `<div class="ln"><span>${esc(e[0])}</span><b>${esc(e[1])}</b></div>`).join('')}${routine[d[0]] ? `<p class="note">To do: ${routine[d[0]]}</p>` : ''}${!d[2].length && !routine[d[0]] ? '<p class="note">Nothing on.</p>' : ''}</div>`).join('')}
  ${(Fb.attention || []).length ? `<div class="card att"><h3><i class="dot"></i>Needs attention</h3>${Fb.attention.map(x => `<div class="li"><b>${esc(x.title)}</b><small>${esc(x.note || '')}</small></div>`).join('')}</div>` : ''}`;
}

/* Training */
function training(t) {
  const { D, esc } = F(), tr = D.snap.training || {}, at = D.snap.attendance || {}, T = D.snap.teams || {}, TARGET = 14;
  const short = n => { const w = String(n).trim().split(/\s+/); return w.length > 1 ? w[0] + ' ' + w[w.length - 1][0] : n; };
  const dLong = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  // The next sessions in Spond, whatever the week (Neil, 26 Dec). Pitch view for every session:
  // both teams on one pitch, half each, or one team on its half.
  const one = s => {
    const ks = ['1s', '2s'].filter(k => s.teams[k]), both = ks.length === 2, mv = trMoved[s.date] || {}, half = {};
    if (both) { const b1 = s.teams['1s'].yes, b2 = s.teams['2s'].yes; half['1s'] = b1.filter(n => !mv[n]).concat(b2.filter(n => mv[n])); half['2s'] = b2.filter(n => !mv[n]).concat(b1.filter(n => mv[n])); }
    else half[ks[0]] = s.teams[ks[0]].yes.slice();
    const sel = trSel && trSel.indexOf(s.date + '|') === 0 ? trSel.slice(11) : null;
    const col = k => { const x = s.teams[k], h = half[k];
      return `<div class="ph phDK"DBOTH><h4>DK <small>DCOUNT</small></h4><div class="ppl">DPPL</div><p class="pn">DUN not answered, DNO can\u2019t</p></div>`
        .replace('DK', k).replace('DK', k).replace('DBOTH', both ? '' : ' style="border:0"')
        .replace('DCOUNT', h.length > TARGET ? h.length + ', ' + (h.length - TARGET) + ' over ' + TARGET : h.length + ' of ' + TARGET)
        .replace('DPPL', h.map(n => '<button class="pk on' + (sel === n ? ' sel' : '') + (mv[n] ? ' mv' : '') + '" data-tr="' + esc(s.date + '|' + n) + '" title="' + esc(n) + '">' + esc(short(n)) + '</button>').join('') || '<p class="pn">Nobody yet</p>')
        .replace('DUN', x.un).replace('DNO', x.no); };
    const max = Math.max.apply(null, ks.map(k => half[k].length));
    const note = both ? '1s and 2s share the pitch, half each.' : ks[0] + ' training.';
    return '<div class="card"><h3>' + dLong(s.date) + '</h3><p class="note">' + esc(s.time || '19:00') + ' \u00b7 ' + note + ' Aim: ' + TARGET + (both ? ' a half' : '') + '.</p>'
      + '<div class="pitch' + (max > 20 ? ' dn xd' : max > 14 ? ' dn' : '') + '">' + (both ? col('1s') + '<i class="pc"></i>' + col('2s') : col(ks[0])) + '</div>'
      + (both ? (sel ? '<button class="btn" data-trmove="' + esc(s.date) + '">Move ' + esc(sel) + ' to the other half</button>' : '<p class="note">Tap a name, then move it to the other half.</p>') + (Object.keys(mv).length ? '<button class="btn ghost" data-trundo="' + esc(s.date) + '">Undo moves</button>' : '') + '<p class="note">Moves are just for planning on this phone. They don\u2019t change Spond.</p>' : '') + (window.FCBR ? window.FCBR.training(s.date) : '') + '</div>';
  };
  const rate = x => { const m = String(at[x] || '').match(/(\d+)\/(\d+)/); return m ? +m[1] / +m[2] : -1; };
  const att = k => ((T[k] || {}).players || []).map(x => x[0]).filter(n => at[n] != null).sort((a, b) => rate(b) - rate(a));
  const list = tr.next || null;
  return (list ? (list.length ? list.map(one).join('') : '<div class="card"><h3>No training in Spond yet</h3><p class="note">The next session shows here as soon as it is in Spond.</p></div>') : '<div class="card"><p class="note">Updating the training list. Reopen the app in a minute.</p></div>')
    + '<details class="card"><summary><b>Season attendance</b></summary>' + ['1s', '2s'].map(k => '<h4>' + k + '</h4>' + (att(k).map(n => { const r = rate(n); return '<div class="ln"><span>' + esc(n) + '</span><b>' + esc(at[n]) + '</b></div><div class="bar thin"><i style="width:' + Math.max(0, r) * 100 + '%;background:var(--in)"></i></div>'; }).join('') || '<p class="note">No attendance yet.</p>')).join('') + '</details>';
}

/* Players: availability, fitness, stats */
function players(t) {
  const { D, esc, COL } = F(), P = ((D.snap.teams || {})[t] || {}).players || [], fit = D.snap.fitness || {}, at = D.snap.attendance || {};
  const S = (D.snap.stats || {}).rows || [], st = n => t === '1s' ? S.find(r => r[1] === n || r[0] === n || String(r[0]).split(' ')[0] === n) : null;
  const ans = { A: 'Available', P: 'Not answered', N: 'Not in Spond', U: 'Out' };
  return `<div class="card"><p class="note">Tap a player to mark a knock or injury. ${t === '1s' ? 'Goals, assists and minutes come from the Federation match reports.' : ''}</p></div>
  <div class="card">${P.map(x => { const r = st(x[0]), f = fit[x[0]] || 'Fit', open = plOpen === x[0];
    return `<button class="pl" data-pl="${esc(x[0])}"><span><b>${esc(x[0])}</b> ${f !== 'Fit' ? `<span class="tag ${f === 'Injured' ? 'bad' : 'warn'}">${f}</span>` : ''}<small>${esc(x[1])} · ${ans[x[2]] || ''}${at[x[0]] ? ' · trained ' + esc(at[x[0]]) : ''}</small></span>${r ? `<span class="stat">${r[6]}<small>goals</small></span>` : ''}</button>
    ${open ? `<div class="plx">${r ? `<dl class="meta"><dt>Games</dt><dd>${r[3]} (${r[4]} off the bench)</dd><dt>Minutes</dt><dd>${r[11]}</dd><dt>Goals</dt><dd>${r[6]}${r[10] ? ' (' + r[10] + ' pens)' : ''}</dd><dt>Assists</dt><dd>${r[7]}</dd><dt>Cards</dt><dd>${r[8]} yellow${r[9] ? ', ' + r[9] + ' red' : ''}</dd>${r[12] ? `<dt>Shirt</dt><dd>${esc(r[12])}</dd>` : ''}</dl>` : ''}
      <div class="chips">${FIT.map(k => `<button class="chipb${f === k ? ' on' : ''}" data-fit="${k}" data-who="${esc(x[0])}">${k}</button>`).join('')}</div></div>` : ''}`; }).join('')}</div>`;
}

/* Recruitment */
function recruit() {
  const { D, esc, A, dShort } = F(), R = (A() || {}).recruit || [];
  const groups = REC.map(s => [s, R.filter(x => x.stage === s)]).filter(g => g[1].length);
  const card = x => { const open = recOpen === x.id, ph = String(x.phone || '').replace(/[^\d+]/g, '');
    return `<button class="pl" data-rec="${esc(x.id)}"><span><b>${esc(x.name)}</b><small>${esc(x.pos || '')}${x.on ? ' · ' + dShort(x.on) : ''}${x.when ? ' · training ' + dShort(x.when) : ''}</small></span></button>
    ${open ? `<div class="plx">${x.note ? `<p>${esc(x.note)}</p>` : ''}${x.by ? `<p class="note">Last update by ${esc(x.by)}${x.updated ? ', ' + dShort(x.updated) : ''}</p>` : ''}
      ${ph ? `<a class="btn ghost" href="https://wa.me/${esc(ph.replace(/^\+/, ''))}" target="_blank" rel="noopener">WhatsApp ${esc(x.name.split(' ')[0])}</a>` : ''}${x.email ? `<a class="btn ghost" href="mailto:${esc(x.email)}">Email</a>` : ''}
      <form class="tf rf" data-id="${esc(x.id)}"><label>Stage<div class="chips">${REC.map(s => `<label class="chip"><input type="radio" name="stage" value="${s}"${s === x.stage ? ' checked' : ''}><span>${s}</span></label>`).join('')}</div></label>
      <label>Training on<input type="date" name="when" value="${esc(x.when || '')}"></label><label>Note<textarea name="note" rows="2">${esc(x.note || '')}</textarea></label><button class="btn">Save</button><p class="note rmsg"></p></form>
      ${(x.form || []).length ? `<details><summary>Their form answers</summary><dl class="meta">${x.form.map(q => `<dt>${esc(q[0])}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl></details>` : ''}</div>` : ''}`; };
  return `${recAdd ? `<div class="card"><h3>Add someone</h3><form class="tf" id="radd"><label>Name<input name="name" required></label><label>Position<input name="pos"></label><label>Phone or email<input name="contact"></label><label>How we heard<input name="src" placeholder="Friend, walk-in, Instagram"></label><label>Note<textarea name="note" rows="2"></textarea></label><button class="btn">Add</button><button type="button" class="btn ghost" id="rcancel">Cancel</button><p class="note rmsg"></p></form></div>` : '<button class="btn ghost" id="raddb">+ Add someone</button>'}
  ${groups.map(([s, l]) => `<div class="card"><h3>${esc(s)} <small class="note">${l.length}</small></h3>${l.map(card).join('')}</div>`).join('')}`;
}

/* wiring */
function wire(r) {
  const { act, toast, render, $, store } = F(), t = r.t;
  document.querySelectorAll('[data-kit]').forEach(b => b.addEventListener('click', async () => { b.textContent = '…'; try { await act('setKitChoice', [{ auto: null, normal: false, swap: true }[b.dataset.kit]]); } catch (e) { toast(e.message); } render(); }));
  document.querySelectorAll('[data-pk]').forEach(b => b.addEventListener('click', () => { const n = b.dataset.pk; pick.has(n) ? pick.delete(n) : pick.add(n); render(); }));
  const ps = $('#psave'); if (ps) ps.addEventListener('click', async () => { const m = $('#pmsg2'); m.textContent = 'Saving… this takes a few seconds.'; ps.disabled = true; try { const { D, POS } = F(); const P = ((D.snap.teams || {})[t] || {}).players || []; const names = POS.flatMap(p => P.filter(x => x[1] === p && pick.has(x[0])).map(x => x[0])); await act('savePick', [t, names]); pick = null; toast('Squad saved'); render(); } catch (e) { ps.disabled = false; m.textContent = 'Not saved: ' + e.message; } });
  if (document.querySelector('.mdg')) mdWire(t, render);
  const pp = $('#ppack'); if (pp) pp.addEventListener('click', () => packTap(pp));
  const pw = $('#pcopy'); if (pw) pw.addEventListener('click', async () => { const ta = $('#pmsg'); try { await navigator.clipboard.writeText(ta.value); toast('Copied. Paste it into the WhatsApp group.'); } catch (e) { ta.select(); try { document.execCommand('copy'); toast('Copied'); } catch (e2) { toast('Select the text and copy it'); } } });
  document.querySelectorAll('[data-tr]').forEach(b => b.addEventListener('click', () => { trSel = trSel === b.dataset.tr ? null : b.dataset.tr; render(); }));
  document.querySelectorAll('[data-trmove]').forEach(b => b.addEventListener('click', () => { const d = b.dataset.trmove, n = trSel.slice(11), m = trMoved[d] = trMoved[d] || {}; if (m[n]) delete m[n]; else m[n] = 1; trSel = null; render(); }));
  document.querySelectorAll('[data-trundo]').forEach(b => b.addEventListener('click', () => { delete trMoved[b.dataset.trundo]; trSel = null; render(); }));
  document.querySelectorAll('[data-pl]').forEach(b => b.addEventListener('click', () => { plOpen = plOpen === b.dataset.pl ? null : b.dataset.pl; render(); }));
  document.querySelectorAll('[data-fit]').forEach(b => b.addEventListener('click', async () => { b.textContent = '…'; try { await act('setFitness', [b.dataset.who, b.dataset.fit]); } catch (e) { toast(e.message); } render(); }));
  document.querySelectorAll('[data-rec]').forEach(b => b.addEventListener('click', () => { recOpen = recOpen === b.dataset.rec ? null : b.dataset.rec; render(); }));
  const ra = $('#raddb'); if (ra) ra.addEventListener('click', () => { recAdd = true; render(); });
  const rc = $('#rcancel'); if (rc) rc.addEventListener('click', () => { recAdd = false; render(); });
  document.querySelectorAll('form.rf').forEach(f => f.addEventListener('submit', async ev => { ev.preventDefault(); const m = f.querySelector('.rmsg'); m.textContent = 'Saving…'; const fd = new FormData(f), ch = {}; fd.forEach((v, k) => ch[k] = v); try { await act('setRecruit', [f.dataset.id, ch]); recOpen = null; toast('Saved'); render(); } catch (e) { m.textContent = 'Not saved: ' + e.message; } }));
  const rf = $('#radd'); if (rf) rf.addEventListener('submit', async ev => { ev.preventDefault(); const m = rf.querySelector('.rmsg'); m.textContent = 'Adding…'; const fd = new FormData(rf), x = {}; fd.forEach((v, k) => x[k] = v); try { await act('addRecruit', [x]); recAdd = false; toast('Added'); render(); } catch (e) { m.textContent = 'Not added: ' + e.message; } });
}
window.FCBX = window.FCBX || {};
window.FCBX.football = { view, wire };
})();
