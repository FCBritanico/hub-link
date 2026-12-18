/* FC Britanico hub app. Shows the last saved copy at once, then fetches a fresh one in the background. */
{
const API = 'https://script.google.com/macros/s/AKfycbw5hTre9a_hMSglfd4pEiop8BPjbQXEhQc3ieW0V1H3bgv2ser-RRuDUtNtUA8E94BC6w/exec';
const HUB = 'https://hub.fcbritanico.com';
const DEMO = /[?&]demo/.test(location.search) || window.FCB_DEMO;
const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('fcb_' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('fcb_' + k, JSON.stringify(v)); } catch (e) {} }
};
let D = store.get('data'), loading = false;
const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON = { home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>', ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>' };
const COL = { A: 'var(--in)', P: 'var(--wait)', U: 'var(--out)', N: 'var(--out)' };
const POS = ['Keeper', 'Defender', 'Midfielder', 'Forward'];
const POSN = { Keeper: 'Keepers', Defender: 'Defenders', Midfielder: 'Midfielders', Forward: 'Forwards' };
const TEAM = { '1s': '1st team', '2s': '2nd team', '7s': '7s' };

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
    if (j && j.ok) { D = j; store.set('data', j); }
  } catch (e) { console.warn(e); }
  loading = false; render();
}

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

function route() { const h = location.hash.slice(1).split('-'); return { v: h[0] || 'home', t: h[1] || '1s' }; }
function tabs(v) {
  $('#tab').innerHTML = [['home', 'Home', 'home'], ['football', 'Football', 'ball'], ['hub', 'Full hub', 'grid']].map(([k, n, i]) =>
    `<a href="${k === 'hub' ? HUB : '#' + k}" class="${k === v ? 'on' : ''}" ${k === 'hub' ? 'target="_blank" rel="noopener"' : ''}>${ic(ICON[i])}${n}</a>`).join('');
}
function render() {
  stamp();
  if (!D || !D.snap) {
    if (!DEMO && !store.get('s')) { if (!$('#f')) signin(); return; }
    if (!loading) $('#app').innerHTML = '<div class="card">Nothing to show yet. Check your connection, then tap the word at the top right to try again.</div>'; return;
  }
  const r = route(); tabs(r.v);
  $('#app').innerHTML = r.v === 'football' ? football(r.t) : home();
  if (r.v === 'football') document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { location.hash = 'football-' + b.dataset.t; }));
  const ib = $('#install'); if (ib) ib.addEventListener('click', install);
}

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
  return m ? (m[3] || 'TBC') + '<br>' + m[1] : esc(when);
}
function home() {
  const S = D.snap, F = S.football || {}, me = (D.me && D.me.name) || '';
  const att = (F.attention || []).length;
  const g = nextGame(S);
  const tiles = [
    ['Football', att ? `<i class="dot"></i>${att} to look at` : 'All in order', '#football', 0],
    ['Money', 'Fees and payments', HUB, 1], ['Admin', 'Players and Federation', HUB, 1],
    ['Sponsors & social', 'Sponsors, media, socials', HUB, 1], ['Tasks', 'Everyone\u2019s list', HUB, 1], ['Calendar', 'Games and events', HUB, 1]];
  const wk = F.week || [];
  return `<h1 class="hi">${greet()}${me ? ', ' + esc(me.split(' ')[0]) : ''}</h1>
  <p class="sub">${att ? att + ' thing' + (att > 1 ? 's' : '') + ' to look at this week.' : 'Nothing needs you right now.'}</p>
  ${g ? `<a class="hero" href="#football-${esc(g.view)}"><img src="crest.webp" alt="" width="40" height="40"><div class="t"><small>${esc(g.team)}</small><b>${esc(String(g.vs).replace(/\s*\((h|a)\)$/, ''))}</b><small>${/\(a\)$/.test(g.vs) ? 'Away' : 'Home'} · ${esc(g.kit ? g.kit[0] : '')} kit</small></div><div class="ko">${kickoff(g.when)}</div></a>` : ''}
  <div class="tiles">${tiles.map(([n, s, h, ext]) => `<a class="tile${ext ? ' ext' : ''}" href="${h}" ${ext ? 'target="_blank" rel="noopener"' : ''}><b>${n}</b><span>${s}</span></a>`).join('')}</div>
  ${wk.length ? `<div class="card"><h3>This week</h3><div class="week">${wk.map(d => `<div class="${d[0] === F.today ? 'on' : ''}">${esc(d[0])}<b>${esc(d[1])}</b><i class="${d[2].length ? 'e' : ''}"></i></div>`).join('')}</div>
  <div class="wk">${wk.flatMap(d => d[2].map(e => `<div><span>${esc(d[0])} · ${esc(e[0])}</span><span>${esc(e[1])}</span></div>`)).join('')}</div></div>` : ''}
  ${installCard()}`;
}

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
  ${attn.length ? `<div class="card att"><h3>Needs attention</h3>${attn.map(x => `<a href="${HUB}" target="_blank" rel="noopener"><span>${esc(x.title)}<small>${esc(x.note || '')}</small></span><span>›</span></a>`).join('')}</div>` : ''}
  <a class="btn ghost" href="${HUB}" target="_blank" rel="noopener">Pick the squad in the full hub</a>`;
}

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

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
$('#up').addEventListener('click', load);
document.addEventListener('visibilitychange', () => { if (!document.hidden && D && D.snap && Date.now() - new Date(D.snap.at) > 2 * 60000) load(); });
setInterval(stamp, 30000);
if (D) render();
load();
if ('serviceWorker' in navigator && !DEMO && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
