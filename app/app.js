/* FC Britanico hub app. Shows the last saved copy at once, then fetches a fresh one in the background. */
{
const API = 'https://script.google.com/macros/s/AKfycbw5hTre9a_hMSglfd4pEiop8BPjbQXEhQc3ieW0V1H3bgv2ser-RRuDUtNtUA8E94BC6w/exec';
const HUB = API + '?full=1'; // old hub, hidden since 26 Dec
const DEMO = /[?&]demo/.test(location.search) || window.FCB_DEMO;
const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('fcb_' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('fcb_' + k, JSON.stringify(v)); } catch (e) {} }
};
// Sample data (?demo) is never saved, and a saved sample is never shown in the real app (26 Dec)
let D = DEMO ? null : store.get('data'), loading = false;
if (D && D.snap && D.snap.demo) { D = null; store.set('data', null); }
const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON = { check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>', home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>', ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/>', coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2a3 3 0 1 0 0 5.6M8 11h5M8 13h5"/>', card: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6 15.5c.8-1.4 5.2-1.4 6 0M14.5 10h3M14.5 13h3"/>', mega: '<path d="M4 10v4h3l7 4V6l-7 4H4z"/><path d="M17.5 9.5a3.5 3.5 0 0 1 0 5"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>' };
const COL = { A: 'var(--in)', P: 'var(--wait)', U: 'var(--out)', N: 'var(--out)' };
const POS = ['Keeper', 'Defender', 'Midfielder', 'Forward'];
const POSN = { Keeper: 'Keepers', Defender: 'Defenders', Midfielder: 'Midfielders', Forward: 'Forwards' };
const TEAM = { '1s': '1st team', '2s': '2nd team', '7s': '7s' };

/* ---------- data ---------- */
function ago(iso) {
  if (!iso) return '';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 1 ? 'Up to date' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago';
}
function stamp() {
  const at = D && D.snap && D.snap.at, el = $('#up');
  $('#upt').textContent = loading && !at ? 'Loading' : D && D.snap && D.snap.demo ? 'Sample data' : at ? 'Updated ' + ago(at).replace('Up to date', 'just now') : 'Offline';
  el.classList.toggle('old', !at || Date.now() - new Date(at) > 20 * 60000);
}
async function load() {
  if (loading) return; loading = true; stamp();
  try {
    let j;
    if (DEMO) j = await (await fetch('demo.json', { cache: 'no-store' })).json();
    else {
      const s = store.get('s');
      if (!s) { loading = false; return signin(); }
      const r = await fetch(API + '?api=app&p=' + encodeURIComponent(route().v) + '&s=' + encodeURIComponent(s), { cache: 'no-store' });
      j = await r.json();
      if (j.signin) { store.set('s', null); loading = false; return signin(); }
    }
    if (j && j.ok) { D = j; if (!DEMO) store.set('data', j); }
  } catch (e) { console.warn(e); }
  loading = false; render();
}

/* ---------- sign in (the hub's email code) ---------- */
function signin(step, email) {
  $('#tab').innerHTML = '';
  $('#upt').textContent = 'Sign in';
  $('#app').innerHTML = step === 2 ? `
    <h1 class="hi">Check your email</h1><p class="sub">We sent a 6-digit code to ${esc(email)}.</p>
    <form id="f"><input id="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Code" required><button class="btn">Sign in</button></form>
    <button class="btn ghost" id="back">Use another email</button><p class="note" id="msg"></p>` : `
    <h1 class="hi">Welcome to the hub</h1><p class="sub">Sign in once with the email the club has for you. The app remembers you after that.</p>
    <form id="f"><input id="em" type="email" autocomplete="email" placeholder="Your email" required><button class="btn">Send me a code</button></form><p class="note" id="msg"></p>`;
  $('#f').addEventListener('submit', async ev => {
    ev.preventDefault();
    const msg = $('#msg'); msg.textContent = 'One moment…';
    try {
      if (step === 2) {
        const j = await (await fetch(API + '?api=appverify&email=' + encodeURIComponent(email) + '&code=' + encodeURIComponent($('#code').value))).json();
        if (j.ok && j.s) { store.set('s', j.s); $('#app').innerHTML = '<div class="skel"></div>'; load(); }
        else msg.textContent = j.msg || 'That code did not work. Try again, or ask for a new one.';
      } else {
        const em = $('#em').value.trim();
        await fetch(API + '?api=appcode&email=' + encodeURIComponent(em));
        signin(2, em);
      }
    } catch (e) { msg.textContent = 'No connection. Try again in a moment.'; }
  });
  const b = $('#back'); if (b) b.addEventListener('click', () => signin());
}

/* ---------- routes ---------- */
function route() { const h = location.hash.slice(1).split('-'); return { v: h[0] || 'home', t: h[1] || '1s', s: h[2] || '' }; }
function tabs(v) {
  // Phone bar (Neil, 26 Dec): Home, Football, Admin, Engagement, Tasks. Finance and Calendar are laptop menu only (.wide);
  // on a phone Finance opens from Admin (it lights Admin) and the Home tile, Calendar from its Home tile.
  $('#tab').innerHTML = [['home', 'Home', 'home'], ['football', 'Football', 'ball'], ['money', 'Finance', 'coin', 1], ['admin', 'Admin', 'card'], ['engage', 'Engagement', 'mega'], ['tasks', 'Tasks', 'check'], ['calendar', 'Calendar', 'cal', 1]].map(([k, n, i, w]) =>
    `<a href="${k === 'hub' ? HUB : '#' + k}" class="${[k === v || (k === 'admin' && v === 'money') ? 'on' : '', k === 'admin' && v === 'money' ? 'hm' : '', w ? 'wide' : ''].join(' ').trim()}" ${k === 'hub' ? 'target="_blank" rel="noopener"' : ''}>${ic(ICON[i])}${n}</a>`).join('');
}
function render() {
  stamp();
  if (!D || !D.snap) {
    if (!DEMO && !store.get('s')) { if (!$('#f')) signin(); return; }
    if (!loading) $('#app').innerHTML = '<div class="card">Nothing to show yet. Check your connection, then tap the word at the top right to try again.</div>'; return;
  }
  const r = route(); tabs(r.v);
  const X = (window.FCBX || {})[r.v];
  const V = X ? () => X.view(r) : { football: () => football(r.t), tasks: tasksView, money: moneyView, admin: adminView, engage: engageView, calendar: calView }[r.v];
  $('#app').innerHTML = V ? V() : home();
  if (X && X.wire) X.wire(r);
  if (r.v === 'tasks') tasksWire();
  if (r.v === 'calendar' && !X) calWire();
  if (r.v === 'football' && !X) document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { location.hash = 'football-' + b.dataset.t; }));
  const ib = $('#install'); if (ib) ib.addEventListener('click', install);
  const po = $('#pon'); if (po) po.addEventListener('click', pushOn);
  const pt = $('#ptest'); if (pt) pt.addEventListener('click', pushTest);
}

/* ---------- home ---------- */
function greet() { const h = new Date().getHours(); return h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening'; }
function nextGame(S) {
  const g = (S.football && S.football.games) || [];
  const t = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }, today = (new Date().getDay() + 6) % 7 + 1;
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const score = x => { const d = t[String(x.when).slice(0, 3)]; if (!d) return 1e9; const m = String(x.when).match(/(\d+):(\d+)/), tm = m ? +m[1] * 60 + +m[2] : 0; let s = (d - today + 7) % 7 * 1440 + tm; if (d === today && tm + 120 < nowMin) s += 7 * 1440; return s; };
  return g.filter(x => x.when && !/Not in Spond/.test(x.when)).sort((a, b) => score(a) - score(b))[0];
}
function kickoff(when) {
  const m = String(when).match(/^(\w{3})\s+(\d+\s+\w{3})?,?\s*(\d{1,2}:\d{2})?/);
  return m ? (m[3] && m[3] !== '00:00' && m[3] !== '0:00' ? m[3] : 'TBC') + '<br>' + m[1] : esc(when);
}
function home() {
  const S = D.snap, F = S.football || {}, me = (D.me && D.me.name) || '';
  const att = (F.attention || []).length;
  const g = nextGame(S);
  const X = A() || {}, me1 = (D.me && D.me.name) || '';
  const myTasks = (X.tasks || []).filter(t => t.owner === me1 && t.status !== 'Done'), late = myTasks.filter(t => t.due && t.due < todayIso()).length;
  const fe = (X.finance && X.finance.fees) || {}, adm = ((X.admin && X.admin.list) || []).filter(x => x.status || (!x.staff && x.medState === 'expired')).length;
  const evs = (X.calendar && X.calendar.events) || [], nextEv = evs.find(e => e.date >= todayIso() && e.kind === 'game') || evs.find(e => e.date >= todayIso() && e.kind !== 'train');
  const spon = (X.sponsors || []).filter(x => x.stage === 'Signed').reduce((a, x) => a + (+x.deal || 0), 0);
  const tiles = [
    ['Football', att ? `<i class="dot"></i>${att} to look at` : 'All in order', '#football'],
    ['Finance', fe.owed != null ? eur(fe.owed) + ' in fees owed' : 'Fees and payments', '#money'],
    ['Admin', adm ? `<i class="dot"></i>${adm} player${adm > 1 ? 's' : ''} to sort` : 'Players and Federation', '#admin'],
    ['Engagement', spon ? eur(spon) + ' sponsorship signed' : 'Sponsorship, media, socials', '#engage'],
    ['Tasks', myTasks.length ? (late ? '<i class="dot"></i>' : '') + myTasks.length + ' open for you' : 'Nothing for you', '#tasks'],
    ['Calendar', nextEv ? esc(nextEv.title) + ', ' + dShort(nextEv.date) : 'Games and events', '#calendar']];
  const wk = F.week || [];
  // Upcoming games (Neil, 31 Dec): the next game for each team, whatever the week. This week's game from Football first,
  // otherwise the next one in the club calendar (Federation for the 1s, fixture list for the 2s, league site for the 7s).
  const TN = { '1s': '1st team', '2s': '2nd team', '7s': '7s' }, td = todayIso();
  const dWhen = (d, tm) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + (tm && tm !== '00:00' ? ', ' + tm : '');
  const games = ['1s', '2s', '7s'].map(t => {
    const g = (F.games || []).find(x => x.view === t && !x.empty);
    if (g) return g;
    const T = (S.teams || {})[t] || {};
    if (T.opponent && T.when && !/Not in Spond|confirm/i.test(T.when)) return { view: t, team: TN[t], vs: T.opponent, when: T.when, kit: typeof T.kit === 'string' ? [T.kit] : Array.isArray(T.kit) ? T.kit : null };
    const e = evs.filter(x => x.kind === 'game' && x.date >= td && (x.team === t || String(x.title || '').indexOf(t + ' ') === 0)).sort((p, q) => (p.date + (p.time || '')).localeCompare(q.date + (q.time || '')))[0];
    if (!e) return null;
    const opp = String(e.title || '').replace(/^\w+\s+(v|at)\s+/, '');
    return { view: t, team: TN[t], vs: opp + (e.home === false || /^\w+\s+at\s/.test(e.title || '') ? ' (a)' : ' (h)'), when: dWhen(e.date, e.time), kit: null, _d: e.date + ' ' + (e.time && e.time !== '00:00' ? e.time : '99') };
  }).filter(Boolean);
  // Soonest first (Neil, 2 Jan): sort by date, then kick-off; a game with no time yet sorts last on its day.
  const MO = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 }, WD = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 };
  const gKey = x => {
    if (x._d) return x._d;
    const w = String(x.when || ''), now = new Date(td + 'T12:00:00'), m = w.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/), k = w.match(/(\d{1,2}):(\d{2})/);
    let d = null;
    if (m) { d = new Date(now.getFullYear(), MO[m[2]], +m[1], 12); if (d < now - 60 * 864e5) d.setFullYear(d.getFullYear() + 1); }
    else if (WD[w.slice(0, 3)] != null) { d = new Date(now); d.setDate(d.getDate() + (WD[w.slice(0, 3)] - now.getDay() + 7) % 7); }
    if (!d) return '9999';
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return iso + ' ' + (k && k[0] !== '00:00' ? k[1].padStart(2, '0') + ':' + k[2] : '99');
  };
  games.sort((p, q) => gKey(p).localeCompare(gKey(q)));
  return `<h1 class="hi">${greet()}${me ? ', ' + esc(me.split(' ')[0]) : ''}</h1>
  <p class="sub">${att ? att + ' thing' + (att > 1 ? 's' : '') + ' to look at this week.' : 'Nothing needs you right now.'}</p>
  ${games.length ? `<h2 class="sec">Upcoming games</h2>${games.map(x => `<a class="hero" href="#football-${esc(x.view)}"><img src="crest.webp" alt="" width="40" height="40"><div class="t"><small>${esc(x.team)}</small><b>${esc(String(x.vs).replace(/\s*\((h|a)\)$/, ''))}</b><small>${esc(String(x.when || '').split(',')[0])} · ${/\(a\)$/.test(x.vs) ? 'Away' : 'Home'}${x.kit && x.kit[0] ? ' · ' + esc(x.kit[0]) + ' kit' : ''}</small></div><div class="ko">${kickoff(x.when)}</div></a>`).join('')}` : ''}
  <div class="tiles">${tiles.map(([n, s, h]) => `<a class="tile" href="${h}"><b>${n}</b><span>${s}</span></a>`).join('')}</div>
  ${weekAhead()}
  ${pushCard()}
  ${installCard()}`;
}

/* ---------- week ahead (laptop Home only, like the full hub's Week ahead) ---------- */
let wkNext = false;
const isoD = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function weekAhead() {
  const X = A() || {}, C = X.calendar || {}, S = D.snap || {}, tr = S.training || {};
  const now = new Date(), mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 + (wkNext ? 7 : 0), 12);
  const today = todayIso(), days = [...Array(7)].map((_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; });
  const brk = iso => C.breakFrom && iso >= C.breakFrom && iso <= C.breakTo;
  const ev = (C.events || []), on = iso => ev.filter(e => e.date === iso && !(e.kind === 'train' && brk(iso)));
  const games = days.flatMap(d => on(isoD(d)).filter(e => e.kind === 'game'));
  const trains = days.flatMap(d => on(isoD(d)).filter(e => e.kind === 'train'));
  const allBrk = days.every(d => brk(isoD(d)));
  const has = re => games.some(e => re.test(e.title));
  // Heads-ups: only for what is actually on this week.
  const heads = [];
  if (allBrk) heads.push(['Christmas break', 'No games or training this week. The break runs to ' + dShort(C.breakTo) + '.']);
  const T = S.teams || {};
  ['1s', '2s'].forEach(t => { if (has(new RegExp('^' + t))) { const k = (T[t] || {}).kit; if (k) heads.push(['Kit', `${t} play in ${esc(k).toLowerCase()}${(T[t] || {}).theirKit ? ', they wear ' + esc(T[t].theirKit) : ''}.`]); } });
  const inj = Object.entries(S.fitness || {}).filter(([, v]) => v && v !== 'Fit');
  if ((games.length || trains.length) && inj.length) heads.push(['Fitness', inj.map(([n, v]) => esc(n) + ' (' + esc(v).toLowerCase() + ')').join(', ') + '.']);
  if (trains.length && !wkNext) { const u = tr.unanswered || {}; const n = (u['1s'] || 0) + (u['2s'] || 0); if (n) heads.push(['Training', n + ' players haven\'t answered for Tuesday yet.']); }
  // To-dos: the weekly squad routine, only when there are games.
  const todo = [];
  if (games.length || trains.length) todo.push([1, 'Chase availability for the week']);
  if (has(/^7s/)) todo.push([2, 'Confirm the 7s squad']);
  if (has(/^(1s|2s)/)) { todo.push([3, 'Pick the 1s and 2s squads']); todo.push([4, 'Send the squads and the match pack']); }
  if (!days.slice(0).some(d => brk(isoD(new Date(d.getTime() + 7 * 864e5))))) todo.push([6, 'Send next week\'s plan']);
  const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return `<div class="card wka lapo"><div class="wkh"><h3>Week ahead</h3><div class="chips"><button class="chipb${wkNext ? '' : ' on'}" data-wk="0">This week</button><button class="chipb${wkNext ? ' on' : ''}" data-wk="1">Next week</button></div></div>
  <div class="wkd">${days.map((d, i) => { const iso = isoD(d), l = on(iso); return `<div class="${iso === today ? 'td' : ''}${iso < today ? ' past' : ''}"><small>${DN[i]}</small><b>${d.getDate()}</b>${l.map(e => `<span class="${e.kind}">${esc(e.title)}${e.time ? ' ' + esc(e.time) : ''}</span>`).join('')}${brk(iso) && !l.length ? '<em>Break</em>' : ''}</div>`; }).join('')}</div>
  <div class="wkf"><div><h4>Heads-ups</h4>${heads.length ? heads.map(h => `<p><b>${h[0]}</b> ${h[1]}</p>`).join('') : '<p class="note">Nothing to flag this week.</p>'}</div>
  <div><h4>To do</h4>${todo.length ? todo.map(([d, t]) => `<p class="${!wkNext && isoD(days[d]) < today ? 'past' : ''}"><small>${DN[d]}</small> ${t}</p>`).join('') : '<p class="note">Nothing to do this week.</p>'}</div></div></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-wk]'); if (b) { wkNext = b.dataset.wk === '1'; render(); } });

/* ---------- football ---------- */
function football(t) {
  const S = D.snap, T = (S.teams || {})[t] || { players: [] }, F = S.football || {};
  const G = (F.games || []).find(g => g.view === t) || {};
  const P = T.players || [], n = s => P.filter(p => p[2] === s).length;
  const a = n('A'), p = n('P') + n('N'), u = n('U'), tot = P.length || 1;
  const kitc = { Navy: '#14234B', White: '#FFFFFF' }[T.kit] || 'transparent';
  const opp = String(T.opponent || G.vs || 'Next game');
  const waiting = P.filter(x => x[2] === 'P' || x[2] === 'N').map(x => x[0]);
  const tr = S.training || {}, tue = ((tr.tue || {})[t] || []).length, thu = ((tr.thu || {})[t] || []).length;
  const attn = (F.attention || []).filter(x => !x.go || x.go === t);
  return `<h1 class="hi">Football</h1>
  <div class="seg" role="tablist">${['1s', '2s', '7s'].map(k => `<button role="tab" data-t="${k}" class="${k === t ? 'on' : ''}" aria-selected="${k === t}">${k}</button>`).join('')}</div>
  <div class="hero"><div class="t"><small>${TEAM[t]} · ${/\(a\)$/.test(opp) ? 'Away' : 'Home'}</small><b>${esc(opp.replace(/\s*\((h|a)\)$/, ''))}</b><small>${esc(T.venue || '')}</small></div><div class="ko">${kickoff(T.when || G.when || '')}</div></div>
  <div class="card"><div class="big">${a} <small>of ${P.length} available</small></div>
  <div class="bar"><i style="width:${a / tot * 100}%;background:var(--in)"></i><i style="width:${p / tot * 100}%;background:var(--wait)"></i><i style="width:${u / tot * 100}%;background:var(--out)"></i></div>
  <div class="key"><span style="--c:var(--in)">${a} in</span><span style="--c:var(--wait)">${p} not answered</span><span style="--c:var(--out)">${u} out</span></div>
  ${waiting.length ? `<p class="note" style="margin:10px 0 0">Still to answer: ${waiting.map(esc).join(', ')}</p>` : ''}</div>
  <div class="card"><h3>Squad</h3>${POS.map(ps => { const L = P.filter(x => x[1] === ps).sort((x, y) => 'APNU'.indexOf(x[2]) - 'APNU'.indexOf(y[2])); return L.length ? `<div class="pos"><h4>${POSN[ps]}</h4><div class="ppl">${L.map(x => `<span class="p ${x[2]}" style="--c:${COL[x[2]]}">${esc(x[0])}</span>`).join('')}</div></div>` : ''; }).join('')}</div>
  <div class="card"><h3>Match details</h3><dl class="meta"><dt>When</dt><dd>${esc(T.when || G.when || 'To confirm')}</dd>
  ${T.venue ? `<dt>Where</dt><dd>${T.map ? `<a href="${esc(T.map)}" target="_blank" rel="noopener">${esc(T.venue)}</a>` : esc(T.venue)}</dd>` : ''}
  <dt>Kit</dt><dd><span class="kit" style="background:${kitc}"></span>${esc(T.kit || '')}${T.theirKit ? ` <span class="note">(they wear ${esc(String(T.theirKit).toLowerCase())})</span>` : ''}</dd></dl></div>
  ${t !== '7s' ? `<div class="row2"><div class="card"><div class="note">Tuesday training</div><div class="big" style="font-size:34px">${tue}</div></div>${t === '1s' ? `<div class="card"><div class="note">Thursday training</div><div class="big" style="font-size:34px">${thu}</div></div>` : `<div class="card"><div class="note">Not answered</div><div class="big" style="font-size:34px">${(tr.unanswered || {})[t] || 0}</div></div>`}</div>` : ''}
  ${attn.length ? `<div class="card att"><h3>Needs attention</h3>${attn.map(x => `<a href="#football"><span>${esc(x.title)}<small>${esc(x.note || '')}</small></span><span>›</span></a>`).join('')}</div>` : ''}
  <a class="btn ghost" href="#football-${t}-squad">Pick the squad</a>`;
}


/* ---------- shared bits for the other areas ---------- */
const A = () => (D && D.areas) || null;
const eur = n => (n < 0 ? '−' : '') + '€' + Math.abs(Math.round(+n || 0)).toLocaleString('en-GB');
const dShort = s => { if (!s) return ''; const d = new Date(String(s).slice(0, 10) + 'T12:00'); return isNaN(d) ? esc(s) : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const waiting = () => `<div class="card"><p class="note">This part is still loading. Tap the word at the top right in a minute to refresh.</p></div>`;
const back = () => `<a class="bk" href="#home">‹ Home</a>`;

/* ---------- tasks ---------- */
const STAGES = ['New', 'Agreed', 'In progress', 'Waiting', 'Done'];
const DEPTS = ['Operations', 'Football', 'Engagement', 'Committee'];
let taskWho = store.get('taskwho') || 'mine', taskOpen = null, taskAdd = false;
function tasksView() {
  const X = A(); if (!X) return back() + '<h1 class="hi">Tasks</h1>' + waiting();
  const me = (D.me && D.me.name) || '', T = X.tasks || [];
  const list = T.filter(t => taskWho === 'all' || t.owner === me);
  const open = list.filter(t => t.status !== 'Done'), done = list.filter(t => t.status === 'Done');
  const today = todayIso();
  const row = t => `<div class="tk${t.status === 'Done' ? ' dn' : ''}${taskOpen === t.id ? ' op' : ''}">
    <button class="tick" data-tick="${esc(t.id)}" aria-label="${t.status === 'Done' ? 'Mark not done' : 'Mark done'}">${t.status === 'Done' ? '✓' : ''}</button>
    <button class="tt" data-open="${esc(t.id)}"><b>${esc(t.title)}</b><small>${esc(t.owner || 'No one yet')}${t.due ? ' · <span class="' + (t.status !== 'Done' && t.due < today ? 'late' : '') + '">' + dShort(t.due) + '</span>' : ''}${t.status !== 'Done' ? ' · ' + esc(t.status) : ''}</small></button></div>
    ${taskOpen === t.id ? taskForm(t, X) : ''}`;
  const groups = STAGES.filter(s => s !== 'Done').map(s => [s, open.filter(t => t.status === s).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1)]).filter(g => g[1].length);
  return `${back()}<h1 class="hi">Tasks</h1><p class="sub">${open.length ? open.length + ' open' + (taskWho === 'mine' ? ' for you' : '') : 'Nothing open' + (taskWho === 'mine' ? ' for you' : '')}.</p>
  <div class="seg s2"><button data-who="mine" class="${taskWho === 'mine' ? 'on' : ''}">Mine</button><button data-who="all" class="${taskWho === 'all' ? 'on' : ''}">Everyone</button></div>
  ${taskAdd ? `<div class="card"><h3>New task</h3>${taskForm({ owner: me, status: 'New' }, X, true)}</div>` : `<button class="btn ghost" id="tadd">+ Add a task</button>`}
  ${groups.map(([s, l]) => `<div class="card"><h3>${esc(s)}</h3>${l.map(row).join('')}</div>`).join('')}
  ${done.length ? `<div class="card"><h3>Done lately</h3>${done.slice(0, 8).map(row).join('')}</div>` : ''}
  <p class="note">Everyone sees the same list as the full hub.</p>`;
}
function taskForm(t, X, isNew) {
  const ppl = X.people || [], opt = (l, v) => l.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');
  return `<form class="tf" data-id="${esc(t.id || '')}">
    ${isNew ? `<label>What needs doing<input name="title" required maxlength="160"></label>` : ''}
    <label>Stage<div class="chips">${STAGES.map(s => `<label class="chip"><input type="radio" name="status" value="${s}"${s === t.status ? ' checked' : ''}><span>${s}</span></label>`).join('')}</div></label>
    <div class="two"><label>Who<select name="owner"><option value="">No one yet</option>${opt(ppl, t.owner)}</select></label>
    <label>By when<input type="date" name="due" value="${esc(t.due || '')}"></label></div>
    ${isNew ? `<label>Area<select name="dept">${opt(DEPTS, t.dept || 'Committee')}</select></label>` : ''}
    <label>Latest note<textarea name="note" rows="2" maxlength="600">${esc(t.note || '')}</textarea></label>
    ${!isNew && t.noteBy ? `<p class="note">Note by ${esc(t.noteBy)}${t.noteOn ? ', ' + dShort(t.noteOn) : ''}</p>` : ''}
    <button class="btn">${isNew ? 'Add the task' : 'Save'}</button>${isNew ? '<button type="button" class="btn ghost" id="tcancel">Cancel</button>' : ''}<p class="note" id="tmsg"></p></form>`;
}
async function taskSave(params) {
  const q = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&');
  const j = await (await fetch(API + '?api=apptask&s=' + encodeURIComponent(store.get('s')) + '&' + q)).json();
  if (!j.ok) throw new Error(j.error || 'not saved');
  D.areas.tasks = j.tasks; (DEMO || store.set('data', D)); return j.task;
}
function tasksWire() {
  document.querySelectorAll('[data-who]').forEach(b => b.addEventListener('click', () => { taskWho = b.dataset.who; store.set('taskwho', taskWho); render(); }));
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { taskOpen = taskOpen === b.dataset.open ? null : b.dataset.open; render(); }));
  const ad = $('#tadd'); if (ad) ad.addEventListener('click', () => { taskAdd = true; render(); });
  const cc = $('#tcancel'); if (cc) cc.addEventListener('click', () => { taskAdd = false; render(); });
  document.querySelectorAll('[data-tick]').forEach(b => b.addEventListener('click', async () => {
    const t = (A().tasks || []).find(x => x.id === b.dataset.tick); if (!t) return;
    b.disabled = true; b.textContent = '…';
    try { await taskSave({ id: t.id, status: t.status === 'Done' ? 'In progress' : 'Done' }); } catch (e) { alertNote(e); }
    render();
  }));
  document.querySelectorAll('form.tf').forEach(f => f.addEventListener('submit', async ev => {
    ev.preventDefault(); const m = f.querySelector('#tmsg'); m.textContent = 'Saving…';
    const fd = new FormData(f), p = {}; fd.forEach((v, k) => p[k] = v); if (f.dataset.id) p.id = f.dataset.id;
    try { await taskSave(p); taskOpen = null; taskAdd = false; render(); } catch (e) { m.textContent = 'Not saved: ' + (e.message || e) + '. Try again.'; }
  }));
}
function alertNote(e) { console.warn(e); const m = document.createElement('div'); m.className = 'toast'; m.textContent = 'Not saved. Check your connection and try again.'; document.body.appendChild(m); setTimeout(() => m.remove(), 4000); }

/* ---------- money ---------- */
function moneyView() {
  const X = A(); if (!X || !X.finance) return back() + '<h1 class="hi">Finance</h1>' + waiting();
  const F = X.finance, fe = F.fees || {}, s = F.season || {};
  return `${back()}<h1 class="hi">Finance</h1><p class="sub">${esc(F.cashNote || '')}</p>
  <div class="row2"><div class="card"><small class="lb">In the bank</small><div class="num">${eur(F.cashToday)}</div></div>
  <div class="card"><small class="lb">Fees owed</small><div class="num">${eur(fe.owed)}</div><small class="note">${fe.players || 0} players</small></div></div>
  ${(F.attention || []).length ? `<div class="card att"><h3><i class="dot"></i>Needs a look</h3>${F.attention.map(a => `<div class="li"><b>${esc(a.title)}</b><small>${esc(a.note || '')}</small></div>`).join('')}</div>` : ''}
  <div class="card"><h3>The season</h3><dl class="meta"><dt>End of July</dt><dd>${eur(s.end)} expected</dd><dt>Lowest point</dt><dd>${eur(s.low)} around ${esc(s.lowD || '')}</dd>${s.budget != null ? `<dt>Budget said</dt><dd>${eur(s.budget)}</dd>` : ''}<dt>Fees paid so far</dt><dd>${s.rate || 0}%</dd></dl></div>
  <div class="card"><h3>Fees</h3><dl class="meta"><dt>Owed in total</dt><dd>${eur(fe.owed)} from ${fe.players || 0} players</dd><dt>2+ months behind</dt><dd>${fe.behind2 || 0} players, ${eur(fe.owed2)}</dd><dt>Paid nothing yet</dt><dd>${fe.never || 0}</dd></dl>
  <p class="note">Fee emails go out with a Pay button, and card payments tick themselves off every hour.</p></div>
  ${(F.upcoming || []).length ? `<div class="card"><h3>Coming up</h3>${F.upcoming.map(u => `<div class="ln"><span>${esc(u[0])}<small>${esc(u[2])} · ${esc(u[3])}</small></span><b>${eur(u[4])}</b></div>`).join('')}</div>` : ''}
  ${(F.recent || []).length ? `<div class="card"><h3>Latest in the bank</h3>${F.recent.slice().reverse().map(r => `<div class="ln"><span>${esc(r[1] || '')}<small>${esc(r[2] || '')} · ${dShort(r[0])}</small></span><b class="${+r[3] > 0 ? 'pos' : ''}">${eur(r[3])}</b></div>`).join('')}</div>` : ''}
 `;
}

/* ---------- admin ---------- */
function adminView() {
  const X = A(); if (!X) return back() + '<h1 class="hi">Admin</h1>' + waiting();
  const L = (X.admin && X.admin.list) || [], players = L.filter(x => !x.staff);
  const in31 = (() => { const d = new Date(Date.now() + 31 * 864e5); return d.toISOString().slice(0, 10); })();
  const blocked = L.filter(x => x.status), soon = players.filter(x => !x.status && x.med && x.med <= in31);
  const K = X.kit || {}, I = (X.inbox && X.inbox.list) || [];
  return `${back()}<h1 class="hi">Admin</h1><p class="sub">Registrations, medicals, the Federation and the boot room.</p>
  <div class="card att"><h3>${blocked.length || soon.length ? '<i class="dot"></i>' : ''}Players and medicals</h3>
  ${blocked.map(x => `<div class="li"><b>${esc(x.name)}${x.staff ? ': licence to sort' : " can't play yet"}</b><small>${esc(x.status)}${x.need ? '. ' + esc(x.need) : ''}</small></div>`).join('')}
  ${soon.map(x => `<div class="li"><b>${esc(x.name)}: medical ${x.medState === 'expired' ? 'has run out' : 'runs out ' + dShort(x.med)}</b><small>${x.appt ? 'Medical booked ' + dShort(x.appt) : 'No medical booked yet'}</small></div>`).join('')}
  ${!blocked.length && !soon.length ? '<p class="note">Everyone is registered with a valid medical.</p>' : ''}
  <p class="note">${players.length} players on the list, updated ${dShort(X.admin && X.admin.asOf)}.</p></div>
  <div class="card att"><h3>Federation inbox</h3>${I.slice(0, 6).map(m => `<div class="li"><b>${esc(m.subject || '')}</b><small>${dShort(m.date)}${m.owner ? ' · ' + esc(m.owner) : ''}${m.summary ? ' · ' + esc(m.summary) : ''}</small></div>`).join('') || '<p class="note">Nothing new.</p>'}</div>
  <div class="card"><h3>Boot room</h3>${K.due ? `<p><i class="dot"></i>This month's kit count is due.</p>` : ''}
  <dl class="meta">${Object.keys(K.checkers || {}).map(k => `<dt>${esc(k)} kit</dt><dd>${esc(K.checkers[k])} checks it</dd>`).join('')}</dl>
  ${(K.counts || []).map(c => `<p class="note">${esc(c.set)} kit, ${dShort(c.on)}: ${esc(c.shirts || '')}</p>`).join('')}
  ${(K.buy || []).map(b => `<p class="note">To decide: ${esc(b.item)}${b.cost ? ', ' + eur(b.cost) : ''}</p>`).join('')}</div>`;
}

/* ---------- sponsors & social ---------- */
function engageView() {
  const X = A(); if (!X) return back() + '<h1 class="hi">Sponsors and social</h1>' + waiting();
  const S = X.sponsors || [], by = k => S.filter(x => x.stage === k);
  const signed = by('Signed'), total = signed.reduce((a, x) => a + (+x.deal || 0), 0), target = 5000;
  const talking = by('Talking'), warm = by('Warm'), emailed = by('Emailed');
  const M = X.media || {}, So = X.social || {};
  const li = l => l.map(x => `<div class="li"><b>${esc(x.n)}</b><small>${esc(x.s || '')}${x.next ? ' · ' + esc(x.next) : ''}</small></div>`).join('');
  return `${back()}<h1 class="hi">Sponsors and social</h1>
  <div class="card"><h3>Sponsorship</h3><div class="num">${eur(total)} <small class="note">of ${eur(target)} this season</small></div>
  <div class="bar"><i style="width:${Math.min(100, total / target * 100)}%;background:var(--in)"></i></div>
  <div class="key"><span style="--c:var(--in)">${signed.length} signed</span><span style="--c:var(--wait)">${talking.length} talking</span><span style="--c:var(--out)">${warm.length} warm, ${emailed.length} emailed</span></div></div>
  ${talking.length || warm.length ? `<div class="card att"><h3>Worth a push</h3>${li(talking.concat(warm).slice(0, 8))}</div>` : ''}
  <div class="card att"><h3>Socials</h3>${(So.up || []).map(e => `<div class="li"><b>${esc(e.what)}</b><small>${e.date ? dShort(e.date) : esc(e.rough || 'Date to set')}${e.where ? ' · ' + esc(e.where) : ''}${!e.venue ? ' · venue to book' : ''}</small></div>`).join('') || '<p class="note">Nothing planned yet.</p>'}
  <p class="note">Quizzes this season: ${So.quizDone || 0} of ${So.quizTarget || 8}.</p></div>
  <div class="card att"><h3>Media</h3>${(M.games || []).map(g => `<div class="li"><b>${esc(g.title)}</b><small>${dShort(g.date)}${(g.jobs || []).length ? ' · ' + g.jobs.length + ' jobs' : ''}${g.photos ? ' · photos in' : ' · photos wanted'}</small></div>`).join('') || '<p class="note">No games waiting on photos or posts.</p>'}
  <p class="note">${(M.ideas || []).length} post ideas saved.</p></div>
  `;
}

/* ---------- calendar ---------- */
let calTeam = store.get('calteam') || 'all';
function calView() {
  const X = A(); if (!X || !X.calendar) return back() + '<h1 class="hi">Calendar</h1>' + waiting();
  const C = X.calendar, today = todayIso();
  const ev = (C.events || []).filter(e => e.date >= today && (calTeam === 'all' || (calTeam === 'games' ? e.kind === 'game' : e.kind === 'comm')));
  const days = []; ev.forEach(e => { const d = days.find(x => x[0] === e.date); d ? d[1].push(e) : days.push([e.date, [e]]); });
  const brk = C.breakFrom && today <= C.breakTo ? `<div class="card"><p class="note">Christmas break: no training ${dShort(C.breakFrom)} to ${dShort(C.breakTo)}.</p></div>` : '';
  return `${back()}<h1 class="hi">Calendar</h1>
  <div class="seg"><button data-cal="all" class="${calTeam === 'all' ? 'on' : ''}">Everything</button><button data-cal="games" class="${calTeam === 'games' ? 'on' : ''}">Games</button><button data-cal="comm" class="${calTeam === 'comm' ? 'on' : ''}">Committee</button></div>
  ${brk}${days.slice(0, 30).map(([d, l]) => `<div class="card cal"><h3>${dShort(d)}</h3>${l.map(e => `<div class="ln"><span>${esc(e.title)}<small>${esc(e.where || '')}</small></span><b>${esc(e.time || '')}</b></div>`).join('')}</div>`).join('') || '<div class="card"><p class="note">Nothing in the next few weeks.</p></div>'}
  ${C.sync && C.sync.comm ? `<a class="btn ghost" href="${esc(C.sync.comm)}" target="_blank" rel="noopener">Add the committee calendar to your phone</a>` : ''}`;
}
function calWire() { document.querySelectorAll('[data-cal]').forEach(b => b.addEventListener('click', () => { calTeam = b.dataset.cal; store.set('calteam', calTeam); render(); })); }

/* ---------- recruitment (under Football) ---------- */
function recruitCard() {
  const X = A(); if (!X || !(X.recruit || []).length) return '';
  const R = X.recruit, fresh = R.filter(x => x.stage === 'New');
  const next = R.filter(x => x.when && x.when >= todayIso() && x.stage !== 'Not this time').slice(0, 5);
  return `<div class="card att"><h3>${fresh.length ? '<i class="dot"></i>' : ''}Recruitment</h3>
  ${fresh.slice(0, 5).map(x => `<div class="li"><b>${esc(x.name)}, new</b><small>${esc(x.pos || '')}${x.on ? ' · got in touch ' + dShort(x.on) : ''}</small></div>`).join('')}
  ${next.map(x => `<div class="li"><b>${esc(x.name)}</b><small>${esc(x.stage)}${x.when ? ' · ' + dShort(x.when) : ''}${x.note ? ' · ' + esc(x.note) : ''}</small></div>`).join('')}
  <p class="note">${R.length} people on the list, ${R.filter(x => /^(1s|2s)$/.test(x.stage || '')).length} now playing.</p></div>`;
}

/* ---------- notifications (Firebase Cloud Messaging, free) ---------- */
// Public values from the club's Firebase project (safe to publish: they only identify the project).
const PUSH = window.FCB_PUSH || { apiKey: '', authDomain: '', projectId: '', messagingSenderId: '', appId: '', vapidKey: '' };
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/';
const pushReady = () => PUSH.apiKey && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function pushCard() {
  if (!pushReady() || DEMO) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (ios && !standalone()) return '';
  const on = Notification.permission === 'granted' && store.get('push');
  if (Notification.permission === 'denied') return `<div class="card"><h3>Notifications</h3><p class="note">They're blocked for this app. Turn them on in your phone's settings for this site, then come back.</p></div>`;
  return on ? `<div class="card"><h3>Notifications are on</h3><p class="note">You'll get a nudge when something needs you.</p><button class="btn ghost" id="ptest">Send me a test</button><p class="note" id="pmsg"></p></div>`
    : `<div class="card"><h3>Get notifications</h3><p class="note">A nudge on this phone when something needs you, like a squad to post or a task coming up.</p><button class="btn" id="pon">Turn on notifications</button><p class="note" id="pmsg"></p></div>`;
}
const loadJs = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); });
async function pushOn() {
  const msg = $('#pmsg'); msg.textContent = 'One moment…';
  try {
    if (await Notification.requestPermission() !== 'granted') { msg.textContent = 'No problem. You can turn them on later.'; return render(); }
    if (!window.firebase) { await loadJs(FB + 'firebase-app-compat.js'); await loadJs(FB + 'firebase-messaging-compat.js'); }
    if (!firebase.apps.length) firebase.initializeApp(PUSH);
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    const token = await firebase.messaging().getToken({ vapidKey: PUSH.vapidKey, serviceWorkerRegistration: reg });
    if (!token) throw new Error('no token');
    const j = await (await fetch(API + '?api=apppush&s=' + encodeURIComponent(store.get('s')) + '&t=' + encodeURIComponent(token) + '&d=' + encodeURIComponent(navigator.userAgent.slice(0, 120)))).json();
    if (!j.ok) throw new Error(j.error || 'not saved');
    store.set('push', token); render();
  } catch (e) { console.warn(e); msg.textContent = 'That didn\u2019t work (' + (e.message || e) + '). Try again in a moment.'; }
}
async function pushTest() {
  const msg = $('#pmsg'); msg.textContent = 'Sending…';
  try { const j = await (await fetch(API + '?api=apptest&s=' + encodeURIComponent(store.get('s')))).json();
    msg.textContent = j.ok ? 'Sent. It should arrive in a few seconds.' : 'That didn\u2019t work: ' + (j.error || 'unknown'); }
  catch (e) { msg.textContent = 'No connection. Try again in a moment.'; }
}

/* ---------- actions (the hub's own functions, through one route) ---------- */
async function act(fn, args) {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ api: 'appdo', s: store.get('s'), fn: fn, args: args || [] }) });
  const j = await r.json();
  if (j.signin) { store.set('s', null); signin(); throw new Error('Please sign in again'); }
  if (!j.ok) throw new Error(j.error || 'Not saved');
  if (j.snap) D.snap = j.snap; if (j.areas) D.areas = j.areas; (DEMO || store.set('data', D));
  return j.result;
}
function toast(t) { const m = document.createElement('div'); m.className = 'toast'; m.textContent = t; document.body.appendChild(m); setTimeout(() => m.remove(), 3500); }
// Shared with the screen files (football.js and the others)
window.FCB = { get D() { return D; }, football, store, esc, $, API, HUB, A, eur, dShort, todayIso, back, waiting, render, act, toast, kickoff, nextGame, ic, ICON, COL, POS, POSN, TEAM, recruitCard, DEMO };

/* ---------- install ---------- */
let deferred = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (D && D.snap) render(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function installCard() {
  if (standalone()) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="card"><h3>Put the hub on your home screen</h3>
  ${deferred ? `<p class="note">It opens like an app, straight away.</p><button class="btn" id="install">Install the app</button>`
    : ios ? `<p class="note">In Safari, tap the Share button at the bottom, then <b>Add to Home Screen</b>. It then opens like an app, with the club crest.</p>`
    : `<p class="note">In your browser menu, choose <b>Install app</b> or <b>Add to Home screen</b>.</p>`}</div>`;
}
async function install() { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; render(); }

/* ---------- start ---------- */
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
$('#up').addEventListener('click', load);
document.addEventListener('visibilitychange', () => { if (!document.hidden && D && D.snap && Date.now() - new Date(D.snap.at) > 2 * 60000) load(); });
setInterval(stamp, 30000);
if (D) render();
load();
// New version (Neil, 30 Dec): when a new release has been saved on this device, offer a one-tap refresh
// instead of needing the app closed and opened again. Checks for a release whenever the app comes back to the front.
function newVersion() {
  if (document.getElementById('nv')) return;
  const b = document.createElement('button'); b.id = 'nv'; b.type = 'button'; b.textContent = 'New version ready. Tap to refresh';
  b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:99;background:#F5C518;color:#14234B;border:0;border-radius:999px;padding:12px 18px;font:600 14px Inter,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);white-space:nowrap';
  b.addEventListener('click', () => location.reload());
  document.body.appendChild(b);
}
if ('serviceWorker' in navigator && !DEMO && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').then(reg => {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) newVersion(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  setInterval(() => reg.update().catch(() => {}), 30 * 60000);
}).catch(() => {});
}

// On the sample page, say so and link to the real hub
if (window.FCB && window.FCB.DEMO && !window.FCB_DEMO) { const b = document.createElement('a'); b.href = './'; b.textContent = 'Sample data only. Tap here for the real hub.'; b.style.cssText = 'display:block;background:#F5C518;color:#14234B;text-align:center;font:600 13px Inter,sans-serif;padding:9px;text-decoration:none'; document.body.prepend(b); }
