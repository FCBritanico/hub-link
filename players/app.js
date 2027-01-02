// FC Británico player app. Shows its saved copy at once, saves answers on the phone first, then sends them.
(() => {
const KEY = 'fcb-players', $ = q => document.querySelector(q);
const EMPTY = () => ({ s: '', email: '', data: null, q: [], team: '', draft: {}, dev: '', hide: 0, rep: {} });
let S = EMPTY(); try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
let tab = 'home', open = {}, more = 3, err = '', step = 'email', msg = '', busy = false, sending = false, offline = false, loading = false, last = 0, dirty = false, prompt = null, order = [], editing = '', rid = '', pic = {};

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const link = u => /^https:\/\//.test(u || '') ? esc(u) : '';
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const utc = d => new Date(d + 'T12:00:00Z'), iso = x => x.toISOString().slice(0, 10), plus = (d, n) => iso(new Date(+utc(d) + n * 864e5));
const day = (d, w = 1) => (w ? WD[utc(d).getUTCDay()] + ' ' : '') + utc(d).getUTCDate() + ' ' + MO[utc(d).getUTCMonth()];
const when = d => d[1] ? `Sat ${d[0].slice(5, 7) === d[1].slice(5, 7) ? utc(d[0]).getUTCDate() : day(d[0], 0)} or Sun ${day(d[1], 0)}` : day(d[0]);
const span = a => a.from === a.to ? day(a.from) : `${day(a.from)} to ${day(a.to)}`;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
const monday = d => plus(d, -((utc(d).getUTCDay() + 6) % 7));
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
const side = e => e.team || V.me.team;
const time = e => e.time || (e.kind === 'game' ? 'To be confirmed' : '');
const meet = t => { if (!t) return '1 hour before kick-off'; const [h, m] = t.split(':'); return String(h - 1).padStart(2, '0') + ':' + m; };
const short = e => e.d[1] ? 'the weekend' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][utc(e.d[0]).getUTCDay()];
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/* ---------- what is on screen = the last copy from the club + anything not sent yet ---------- */
let V = null;
function build() {
  if (!S.data) return V = null;
  V = JSON.parse(JSON.stringify(S.data));
  S.q.forEach(({ op: o }) => {
    if (o.a === 'answer') V.ans[o.e] = { v: o.v, why: o.why, note: o.note };
    if (o.a === 'away') { V.away.push({ id: o.id, from: o.from, to: o.to, note: o.note }); V.events.forEach(e => { if (e.d.some(d => o.from <= d && d <= o.to)) delete V.ans[e.id]; }); }
    if (o.a === 'unaway') V.away = V.away.filter(w => w.id !== o.id);
    if (o.a === 'prefs') V.me.prefs = o.prefs;
  });
  const t = today(); V.events = V.events.filter(e => (e.d[1] || e.d[0]) >= t); V.away.sort((a, b) => a.from < b.from ? -1 : 1);
}
function got(e) {
  const a = V.ans[e.id]; if (a) return a.v ? a : null;
  const hit = e.d.filter(d => V.away.some(w => w.from <= d && d <= w.to)); if (!hit.length) return null;
  return hit.length === e.d.length ? { v: 'out', auto: "You're away then." } : { v: 'maybe', auto: `You're away on ${day(hit[0])}, so it depends which day they play.` };
}

/* ---------- talking to the club ---------- */
async function call(o) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), o.photo ? 120000 : 30000);
  try {
    const r = await fetch(window.FCB_API, { method: 'POST', body: JSON.stringify(o), signal: c.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
function queue(op) {
  // Only the newest answer per date needs sending, unless one is already on its way
  if (op.a === 'answer') S.q = S.q.filter((x, i) => (i === 0 && sending) || x.op.a !== 'answer' || x.op.e !== op.e);
  S.q.push({ op, tries: 0 }); save(); build(); status(); flush();
}
async function flush() {
  if (sending || !S.s || !S.q.length) return; sending = true; status();
  while (S.q.length && S.s) {
    const it = S.q[0], who = S.s; let r;
    try { r = await call({ ...it.op, s: who }); } catch (e) { offline = true; break; }
    if (S.s !== who) break; // signed out meanwhile
    offline = false;
    if (r.signin) { sending = false; return expired(); }
    if (r.retry && ++it.tries < 4) { save(); break; }
    S.q.shift(); if (r.ok) { S.data = r; last = Date.now(); } else toast(r.msg || "That didn't save. Please try again.");
    save(); build(); if (!r.ok) load(true);
  }
  sending = false; status(); draw();
}
async function load(force) {
  if (!S.s || loading || (!force && Date.now() - last < 60000)) return;
  if (S.q.length) return flush();
  loading = true; status();
  const who = S.s;
  try {
    const r = await call({ a: 'view', s: who });
    if (S.s !== who) return;
    offline = false;
    if (r.signin) { loading = false; return expired(); }
    if (r.ok) { S.data = r; last = Date.now(); save(); } else toast(r.msg || 'Could not refresh.');
  } catch (e) { offline = true; } finally { loading = false; }
  build(); if (tab === 'home' && !busyTyping()) sort(); status(); draw(); device();
}
function expired() { S.s = ''; S.data = null; V = null; step = 'email'; msg = S.q.length ? 'Please sign in again. Your answers are kept on this phone and will be sent after that.' : 'Please sign in again.'; save(); draw(); }
function status() {
  const b = $('#st'); b.hidden = !S.s; if (!S.s) return;
  b.className = 's' + (offline || S.q.length ? ' w' : '');
  b.querySelector('span').textContent = sending ? 'Saving' : S.q.length ? 'Not sent yet' : offline ? 'No connection' : loading ? 'Refreshing' : 'Up to date';
}
let tt; function toast(t) { clearTimeout(tt); $('#live').innerHTML = `<div class="toast">${esc(t)}</div>`; tt = setTimeout(() => $('#live').innerHTML = '', 5000); }

/* ---------- notifications ---------- */
const raw = k => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function subscribe(ask) {
  if (!canPush() || !S.data || !S.data.key) return false;
  if (ask && await Notification.requestPermission() !== 'granted') return false;
  if (Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(S.data.key) });
  const j = sub.toJSON(), r = await call({ a: 'device', quiet: 1, s: S.s, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, phone: ios ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computer' });
  if (!r.ok) throw new Error(r.msg || 'Could not switch notifications on.');
  S.dev = j.endpoint; save(); return true;
}
let devCheck = 0;
async function device() { // phones change their address now and then, so check once each time the app opens
  if (devCheck || !S.dev || !canPush() || Notification.permission !== 'granted') return; devCheck = 1;
  try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (!sub || sub.endpoint !== S.dev) await subscribe(false); } catch (e) {}
}
const pushOn = () => !!S.dev && canPush() && Notification.permission === 'granted';

/* ---------- screens ---------- */
const COLOUR = { Navy: '#14234B', White: '#fff', Red: '#C81E36' };
const shirt = c => COLOUR[c] ? `<svg class="shirt" viewBox="0 0 24 22" aria-hidden="true"><path d="M8 1 1 5l3 6 3-1v11h10V10l3 1 3-6-7-4c-1 3-7 3-8 0z" fill="${COLOUR[c]}" stroke="${c === 'White' ? '#14234B' : '#fff'}" stroke-width="1.3"/></svg>` : '';
const REASONS = { out: ['Away', 'Injured', 'Work', 'Other'], maybe: ['Work', 'Travel', 'Injury', 'Other'] };
const SAID = { in: ['', "You're in for"], maybe: ['un', 'Not sure about'], out: ['no', "You can't make"] }, TAG = { in: "I'm in", maybe: 'Not sure', out: "Can't" };
const sort = () => { const p = e => { const a = got(e); return e.off ? 3 : !a ? 0 : a.v === 'maybe' ? 1 : 2; }; order = V ? week().map(e => [p(e), e.id]).sort((a, b) => a[0] - b[0]).map(x => x[1]) : []; };
const week = () => { const l = V.events.filter(e => e.d[0] <= plus(today(), 6)); return l.length ? l : V.events.slice(0, 1); };
const todo = () => V && V.me.plays ? week().filter(e => !e.off && !got(e)).length : 0;

function answer(e) {
  if (e.off) return '<div class="done off">Called off</div>';
  const a = got(e);
  if (!a) return `<div class="ask"><button data-a="in" data-e="${esc(e.id)}">I'm in</button><button data-a="maybe" data-e="${esc(e.id)}">Not sure</button><button data-a="out" data-e="${esc(e.id)}">Can't make it</button></div>`;
  const said = `<div class="done ${SAID[a.v][0]}">${SAID[a.v][1]} ${short(e)}<button data-a="" data-e="${esc(e.id)}">Change</button></div>`;
  if (a.v === 'in') return said;
  if (a.auto) return said + `<div class="why">${a.auto}</div>`;
  return `${said}<div class="why">${a.v === 'maybe' ? "What are you waiting on? We'll check with you again nearer the time." : 'Want to say why?'}<div class="chips">${REASONS[a.v].map(r => `<button aria-pressed="${a.why === r}" data-w="${r}" data-e="${esc(e.id)}">${r}</button>`).join('')}</div>
  <label for="n-${esc(e.id)}">Add a note (optional)</label><textarea id="n-${esc(e.id)}" data-note="${esc(e.id)}" rows="2" maxlength="200" placeholder="${a.v === 'maybe' ? 'e.g. I find out my shifts on Wednesday' : 'e.g. Back in Madrid on Monday'}">${esc(a.note)}</textarea>Only the team managers see this.</div>`;
}
const head = e => `<div class="hd"><div><small>${esc(side(e))}${e.kind === 'game' ? ' game' : ''}</small><h3>${esc(e.title)}</h3></div><div class="ko">${when(e.d)}<br>${esc(time(e))}</div></div>`;
const early = e => { if (e.kind === 'game' || side(e) !== '2s' || !e.time || utc(e.d[0]).getUTCDay() !== 2) return ''; const [h, m] = e.time.split(':'), n = h * 60 + +m - 30; return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); }; // the 2s are asked to arrive 30 minutes before their Tuesday session
const facts = e => `<dl class="facts">${e.kit ? `<dt>Kit</dt><dd>${shirt(e.kit)}${esc(e.kit)}</dd>` : ''}${e.kind === 'game' ? `<dt>Meet</dt><dd>${meet(e.time)}</dd>` : early(e) ? `<dt>Arrive</dt><dd>${early(e)}</dd>` : ''}${e.pitch ? `<dt>Pitch</dt><dd>${link(e.map) ? `<a href="${link(e.map)}" title="Open the map" target="_blank" rel="noopener">${esc(e.pitch)}</a>` : esc(e.pitch)}</dd>` : ''}</dl>`;
function coming(e) {
  if (!e.in || e.off) return '';
  const names = [...e.in, ...((got(e) || {}).v === 'in' ? ['You'] : [])], o = open['w' + e.id];
  return `<button class="in" aria-expanded="${!!o}" data-o="w${esc(e.id)}"><b>${names.length ? names.length + ' coming.' : 'No one confirmed yet'}</b> ${names.length ? o ? 'Hide names' : 'See who' : ''}</button>${o && names.length ? `<p class="nm">${names.map(esc).join(', ')}</p>` : ''}`;
}
function event(e) {
  return `<article class="card ${e.kind === 'game' ? 'game' : ''} ${e.off ? 'off' : ''}">${head(e)}${e.off ? '' : facts(e)}${e.d[1] && !e.off ? '<div class="why">Saturday or Sunday. We\'ll tell you as soon as the league confirms.</div>' : ''}${answer(e)}${coming(e)}</article>`;
}
function setup() { // one card at a time: install first, then notifications
  if (S.hide > Date.now()) return '';
  const later = '<button class="lnk" data-later>Not now</button></div>';
  if (!installed()) {
    if (ios) return `<div class="card"><h3 class="h3">Add it to your home screen</h3><ol class="steps"><li>Tap the Share button.</li><li>Tap Add to Home Screen.</li><li>Open the app from its new icon and sign in once more.</li></ol><p class="note">On iPhone, notifications only work from the icon.</p>${later}`;
    if (prompt) return `<div class="card"><h3 class="h3">Add it to your home screen</h3><p class="note">It opens like any other app.</p><button class="btn" data-install>Install the app</button>${later}`;
  }
  if (canPush() && !pushOn() && Notification.permission !== 'denied') return `<div class="card"><h3 class="h3">Get asked on your phone</h3><p class="note">One message a week, one reminder if you haven't answered, and any change of plan.</p><button class="btn" data-push>Turn on notifications</button>${later}`;
  return '';
}
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
function home() {
  const n = todo(), l = order.map(i => week().find(e => e.id === i)).filter(Boolean), m = l.filter(e => !e.off && (got(e) || {}).v === 'maybe').length;
  week().forEach(e => { if (!l.includes(e)) l.push(e); });
  return `<h1>Hi ${esc(V.me.name)}</h1><p class="sub">${!l.length ? 'Nothing coming up yet.' : n ? `${NUM[n] || n} ${n === 1 ? 'date needs' : 'dates need'} your answer` : m ? `${NUM[m] || m} ${m === 1 ? 'date' : 'dates'} still to confirm` : "You're all up to date. Thanks for answering."}</p>
  ${jobs('home')}${setup()}${l.map(event).join('')}<button class="btn g" data-g="fixtures">Answer further ahead</button>
  ${V.socials.length ? `<h2>Club socials</h2><div class="card">${V.socials.map(x => `<div class="row"><div><b>${esc(x.what)}</b><small>${esc(x.where)}</small></div><div class="ko">${day(x.d)}${x.time ? '<br>' + esc(x.time) : ''}</div></div>`).join('')}</div>` : ''}`;
}
function line(e) {
  const a = got(e), o = open[e.id];
  return `<div class="wkrow ${e.kind === 'game' && tab === 'fixtures' ? 'match' : ''}"><button class="lt" aria-expanded="${!!o}" data-o="${esc(e.id)}"><span><b>${esc(e.title)}</b><small>${side(e) !== V.me.team ? esc(side(e)) + ', ' : ''}${when(e.d)}, ${time(e).replace('To', 'to')}</small></span><em class="st ${e.off ? 's-out' : a ? 's-' + a.v : ''}">${e.off ? 'Off' : a ? TAG[a.v] : 'Answer'}</em></button>${o ? answer(e) + coming(e) : ''}</div>`;
}
function fixtures() {
  const wk = {}; V.events.forEach(e => (wk[monday(e.d[0])] ??= []).push(e));
  const all = Object.entries(wk), list = all.slice(0, more), w0 = monday(today()), d = S.draft;
  const away = `<div class="card" id="awy"><button class="lt" aria-expanded="${!!open.away}" data-o="away"><span><b>I'm going to be away</b><small>${V.away.length ? V.away.map(span).join(', ') : 'Holiday, work, a weekend off'}</small></span><em class="st">${open.away ? 'Close' : V.away.length ? 'Change' : 'Add dates'}</em></button>
  ${open.away ? `<div class="two"><label for="af">First day<input id="af" type="date" min="${today()}" data-f="from" value="${esc(d.from)}"></label><label for="at">Last day<input id="at" type="date" min="${today()}" data-f="to" value="${esc(d.to)}"></label></div>
  <label class="fl" for="an">Add a note (optional)<input id="an" data-f="note" maxlength="100" placeholder="e.g. Weekend away" value="${esc(d.note)}"></label>${err ? `<p class="late" role="alert">${err}</p>` : ''}<button class="btn" data-away>Mark me as away</button>
  <p class="note">We'll answer "Can't make it" for you on those days. Only the team managers see the note.</p>
  ${V.away.map(w => `<div class="row"><div><b>Away ${span(w)}</b>${w.note ? `<small>${esc(w.note)}</small>` : ''}</div><button class="try" data-x="${esc(w.id)}" aria-label="Remove ${span(w)}">Remove</button></div>`).join('')}` : ''}</div>`;
  return `<h1>Fixtures and training</h1><p class="sub">Tap a date to answer. Go as far ahead as you like.</p>
  ${list.map(([m, l]) => `<h2>${m === w0 ? 'This week' : m === plus(w0, 7) ? 'Next week' : 'Week of ' + day(m, 0)}</h2><div class="card">${l.map(line).join('')}</div>`).join('') || '<p class="note">No dates yet.</p>'}
  ${more >= all.length ? '' : '<button class="btn g" data-more>Show more weeks</button>'}${away}<p class="note">Kick-off times follow nearer the day.</p>`;
}
function teams() {
  const k = S.team || V.me.team || '1s', t = V.teams[k], mine = V.me.plays ? V.events.filter(e => e.kind === 'game' && side(e) === k).slice(0, 4) : null, tbc = (t.tbc || []).map(x => `<div class="row"><div><b>${esc(x)}</b><small>Date to be confirmed</small></div></div>`).join(''), us = 'FC Británico';
  const seg = (l, on, k, name) => `<div class="seg" role="tablist" aria-label="${name}" style="grid-template-columns:repeat(${l.length},1fr)">${l.map(x => `<button role="tab" aria-selected="${x[0] === on}" data-${k}="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  const table = t.table.length ? `<div class="card"><table><tr><th></th><th>Team</th><th>Played</th><th>+/-</th><th>Pts</th></tr>${t.table.map((r, i) => `<tr class="${r[0] === us ? 'us' : ''}"><td>${i + 1}</td><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${r[2] > 0 ? '+' : ''}${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join('')}</table><p class="note">${esc(t.note)}</p></div>` : '<p class="note">No table yet.</p>';
  const games = `<h2>Coming up</h2><div class="card">${mine && mine.length ? mine.map(line).join('') + tbc + '<button class="btn g" data-g="fixtures">All fixtures and training</button>' : t.next.length ? t.next.map(x => `<div class="row"><div><b>${esc(x.title)}</b><small>${when(x.d)}, ${x.time ? esc(x.time) : 'to be confirmed'}</small></div></div>`).join('') + tbc : tbc || '<div class="row"><div><b>Next game</b><small>To be confirmed</small></div></div>'}</div>
  <h2>Our results</h2><div class="card">${t.res.map(r => `<div class="row"><div><b>${esc(r[0])}</b><small>${day(r[1])}</small></div><span class="sc ${esc(r[3])}">${esc(r[2])}</span></div>`).join('')}<a class="btn g" href="https://www.fcbritanico.com" target="_blank" rel="noopener">Match reports on the website</a></div>
  ${t.other.length ? `<h2>Rest of the league, ${day(t.other[0][3], 0)}</h2><div class="card">${t.other.map(r => `<div class="row"><div><b>${esc(r[0])}</b><small>${esc(r[2])}</small></div><span class="sc">${esc(r[1])}</span></div>`).join('')}</div>` : ''}`;
  return `<h1>Teams</h1>${jobs('teams')}${seg([['1s', '1s'], ['2s', '2s'], ['7s', '7s']], k, 't', 'Team')}${seg([['games', 'Fixtures and results'], ['table', 'League table']], S.show || 'games', 'show', 'Show')}${S.show === 'table' ? table : games}`;
}
const PREFS = [['ask', 'Training and games', 'Once a week, when dates need your answer'], ['nudge', 'One reminder', "Only if you haven't answered, or said you're not sure"], ['news', 'Changes', 'A new kick-off time, pitch or kit, or something called off'], ['fees', 'Your fees', 'Once a month, only if something is due'], ['squad', 'Squad count', 'For managers, on Thursday before a game']];
function me() {
  const f = V.fees, on = pushOn();
  return `<h1>Me</h1><p class="sub">Only you can see this page.</p>
  ${V.me.plays ? `<h2>Your fees</h2><div class="card" id="fee">${!f ? '<h3 class="h3">Not showing yet</h3><p class="note">Ask Calum if you want to check what you owe.</p>' : f.test ? '<h3 class="h3">Test account</h3><p class="note">Each player sees only their own fees here.</p>' : f.owed ? `<h3 class="h3">€${esc(f.owed)} due</h3>${f.items.map(i => `<div class="row"><span>${esc(i[0])}</span><b>€${esc(i[1])}</b></div>`).join('')}${/^https:\/\/buy\.stripe\.com\//.test(f.link || '') ? `<a class="btn" href="${link(f.link)}" target="_blank" rel="noopener">Pay by card</a>` : ''}<p class="note">Just paid by transfer? It can take a week to show here.</p>` : '<h3 class="h3">All paid, thank you</h3>'}</div>` : ''}
  <h2>Notifications</h2><div class="card">${on ? '<div class="row"><div><b>On for this phone</b><small><button class="lnk" data-test>Send me a test</button></small></div><button class="lnk" data-pushoff>Turn off</button></div>' : canPush() && Notification.permission !== 'denied' ? '<button class="btn" style="margin:0" data-push>Turn on notifications</button>' : `<p class="note">${canPush() ? "Notifications are blocked in this phone's settings. Allow them there for this app, then come back." : ios && !installed() ? 'Add the app to your home screen first: tap Share, then Add to Home Screen. Then open it from the icon.' : "This browser can't show notifications. You'll get emails instead."}</p>`}
  ${V.me.plays || V.me.runs ? PREFS.filter(p => p[0] === 'squad' ? V.me.runs : V.me.plays).map(p => `<div class="row"><div><b id="l-${p[0]}">${p[1]}</b><small>${p[2]}</small></div><button class="sw" role="switch" aria-checked="${!!V.me.prefs[p[0]]}" aria-labelledby="l-${p[0]}" data-s="${p[0]}"></button></div>`).join('') + '<p class="note">These go to your email if notifications are off. The reminder always comes by email too. Fee messages only go to your phone. Nothing is sent between 21:00 and 9:00.</p>' : ''}</div>
  <div class="card"><a class="lk" href="https://www.fcbritanico.com" target="_blank" rel="noopener">Club website, reports and videos</a><button class="lk" style="width:100%" data-out>Sign out</button></div>`;
}
/* The managers' screen: who is coming, why not, and changes to a date */
const GROUPS = [['in', 'Coming'], ['maybe', 'Not sure'], ['out', "Can't make it"], ['', 'No answer yet']];
const nudge = (e, l) => 'https://wa.me/?text=' + encodeURIComponent(`Still need an answer for ${side(e) === '7s' ? '7s, ' : ''}${e.title}${e.kind === 'game' ? ', ' + when(e.d) : ', ' + day(e.d[0], 0)}: ${l.map(p => p.n).join(', ')}. ${location.origin + location.pathname}`);
function squad() {
  const l = V.events.filter(e => e.squad), wa = 'https://wa.me/?text=' + encodeURIComponent('Availability is out for this week. Please confirm if you can make it: ' + location.origin + location.pathname);
  return `<h1>Squad</h1><p class="sub">Who's coming, who isn't and why. Only the team managers see this page.</p>${jobs('squad')}<a class="btn g" href="${esc(wa)}" target="_blank" rel="noopener">Send players the app link on WhatsApp</a>
  ${l.map(e => {
    const by = v => e.squad.filter(p => p.v === v), o = open['s' + e.id], ed = editing === e.id;
    return `<article class="card ${e.off ? 'off' : ''}">${head(e)}${e.off ? '<div class="done off">Called off</div>' : facts(e) + `<div class="cnt">${GROUPS.map(g => `<div><b>${by(g[0]).length}</b>${['Coming', 'Not sure', "Can't", 'No answer'][GROUPS.indexOf(g)]}</div>`).join('')}</div>`}
    ${o ? GROUPS.filter(g => by(g[0]).length).map(g => `<div class="grp"><h4>${g[1]}</h4>${by(g[0]).map(p => { const k = e.id + '|' + p.id; return `<button class="who" data-o="p${esc(k)}" aria-expanded="${!!open['p' + k]}"><span>${esc(p.n)}</span><small>${[p.why, p.note].filter(Boolean).map(esc).join('. ')}</small></button>${open['p' + k] ? `<div class="chips">${[['in', 'Coming'], ['maybe', 'Not sure'], ['out', "Can't"]].map(b => `<button aria-pressed="${p.v === b[0]}" data-for="${esc(p.id)}" data-e="${esc(e.id)}" data-v="${b[0]}">${b[1]}</button>`).join('')}</div>` : ''}`; }).join('')}${g[0] ? '' : `<a class="btn g" href="${esc(nudge(e, by('')))}" target="_blank" rel="noopener">Ask them on WhatsApp</a>`}</div>`).join('') : ''}
    ${ed ? `<div class="ed"><label for="et">${e.kind === 'game' ? 'Kick-off' : 'Start'}<input id="et" type="time" value="${esc(e.time)}"></label>${e.kind === 'game' ? `<label for="ek">Kit<select id="ek">${[...(e.kit ? [] : ['']), 'Navy', 'White', 'Red'].map(c => `<option value="${c}" ${c === e.kit ? 'selected' : ''}>${c || 'Not set'}</option>`).join('')}</select></label>` : ''}<label for="ep">Pitch<input id="ep" maxlength="80" value="${esc(e.pitch)}"></label><button class="btn" data-save="${esc(e.id)}" ${busy ? 'disabled' : ''}>Save changes</button><button class="btn g" style="margin:0" data-off="${esc(e.id)}" ${busy ? 'disabled' : ''}>${e.off ? 'Put it back on' : 'Call it off'}</button><p class="note">Players who haven't said no are told about the change, between 9:00 and 21:00.</p></div>` : ''}
    <div class="two" style="margin-top:12px"><button class="btn g" style="margin:0" data-o="s${esc(e.id)}" aria-expanded="${!!o}">${o ? 'Hide names' : 'See names'}</button><button class="btn g" style="margin:0" data-edit="${esc(e.id)}" aria-expanded="${ed}">${ed ? 'Close' : 'Change'}</button></div></article>`;
  }).join('') || '<p class="note">Nothing in the next two weeks.</p>'}`;
}
/* Match reports: only for the people who have been given the job */
const first = () => TABS()[0][0];
function jobs(t) {
  const l = (V.rep || []).filter(r => r.check ? r.state !== 'published' : !r.state); if (t !== first() || !(V.rep || []).length) return '';
  const done = V.rep.filter(r => !l.includes(r));
  return `<div class="card"><h3 class="h3">Match reports</h3>${l.map(r => `<div class="row"><div><b>${esc(r.team)}, ${esc(r.title)}</b><small>${day(r.d)}${r.state ? ', written by ' + esc(r.r.by || 'the team') : r.check ? ', no report yet' : ''}</small></div><button class="st" data-r="${esc(r.id)}">${r.state ? 'Check' : 'Write'}</button></div>`).join('') || '<p class="note">All done, thank you.</p>'}
  ${done.map(r => `<div class="row"><div><b>${esc(r.team)}, ${esc(r.title)}</b><small>${r.state === 'published' ? 'On its way to the website' : 'Waiting to be checked'}</small></div><button class="lnk" data-r="${esc(r.id)}">${r.state === 'published' && !r.check ? 'Read' : 'Change'}</button></div>`).join('')}</div>`;
}
function report() {
  const g = V.rep.find(x => x.id === rid), d = { ...(g.r || {}), ...(S.rep[rid] || {}) }, lock = g.state === 'published' && !g.check, opp = g.title.replace(/ \([ha]\)$/, ''), pc = pic[rid], v = k => esc(d[k] == null ? '' : d[k]);
  const fld = (k, label, hint, n) => `<label class="fl" for="r-${k}">${label}<input id="r-${k}" data-rf="${k}" maxlength="${n}" placeholder="${hint}" value="${v(k)}" ${lock ? 'disabled' : ''}></label>`;
  return `<button class="lnk" data-g="${first()}">Back</button><h1>${esc(g.team)} match report</h1><p class="sub">${esc(g.title)}, ${day(g.d)}</p>
  <div class="card"><div class="two" style="margin-top:0">${[['gf', 'FC Británico'], ['ga', opp]].map(x => `<label for="r-${x[0]}">${esc(x[1])}<input id="r-${x[0]}" class="num" data-rf="${x[0]}" inputmode="numeric" maxlength="2" value="${v(x[0])}" ${lock ? 'disabled' : ''}></label>`).join('')}</div>
  ${fld('scorers', 'Our scorers', 'e.g. Smith 2, Jones', 200)}${fld('star', 'Player of the match', 'Optional', 60)}
  <label class="fl" for="r-words">What happened?<textarea id="r-words" data-rf="words" rows="7" maxlength="4000" placeholder="A few lines is plenty. Leave an empty line to start a new paragraph." ${lock ? 'disabled' : ''}>${v('words')}</textarea></label>
  ${g.check ? fld('head', 'Headline', 'Leave empty and we write one from the score', 120) : ''}
  ${pc ? `<img class="ph" src="data:image/jpeg;base64,${pc}" alt="The photo for this report">` : d.photo ? '<p class="note">Loading the photo</p>' : ''}
  ${lock ? '<p class="note">This is published. To change it, ask the person who checked it.</p>' : `<label class="btn g" for="r-pic">${pc || d.photo ? 'Change the photo' : 'Add a photo'}<input id="r-pic" type="file" accept="image/*" hidden></label>
  ${err ? `<p class="late" role="alert">${esc(err)}</p>` : ''}
  <button class="btn" data-send="${g.check ? 1 : ''}" ${busy ? 'disabled' : ''}>${busy ? 'Sending' : g.check ? g.state === 'published' ? 'Update the website' : 'Publish on the website' : g.state ? 'Send the changes' : 'Send it'}</button>
  <p class="note">${g.check ? 'The website shows it within about two hours. Anyone can read it there.' : 'Someone on the committee reads it before it goes on the website.'}</p>`}</div>`;
}
async function openReport(i) { // from the list: show it at once, then fetch its photo
  rid = i; err = ''; tab = 'report'; draw(1); const g = V.rep.find(x => x.id === i);
  if (g.r && g.r.photo && !pic[i]) try { const r = await call({ a: 'photo', s: S.s, e: i }); if (r.b64) { pic[i] = r.b64; if (tab === 'report') draw(); } } catch (e) {}
}
async function shrink(f) { // phone photos are far too big to send as they are
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); let w = 1400, out = '';
  for (const q of [0.82, 0.7, 0.55]) { const k = Math.min(1, w / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q).split(',')[1]; if (out.length < 440000) return out; w -= 250; }
  throw new Error('too big');
}
async function sendReport(publish) {
  if (busy) return; unfocus(); const g = V.rep.find(x => x.id === rid), d = { ...(g.r || {}), ...(S.rep[rid] || {}) }, i = rid;
  err = !/^\d{1,2}$/.test(d.gf) || !/^\d{1,2}$/.test(d.ga) ? 'Add the score first.' : (d.words || '').trim().length < 20 ? 'Add a few lines about the game.' : ''; if (err) return draw();
  busy = true; draw();
  try {
    const r = await call({ a: 'report', s: S.s, e: i, gf: d.gf, ga: d.ga, scorers: d.scorers, star: d.star, head: d.head, words: d.words, photo: pic[i + '*'] ? pic[i] : '', publish: !!publish });
    if (r.signin) { busy = false; return expired(); }
    if (r.ok) { S.data = r; last = Date.now(); delete S.rep[i]; delete pic[i + '*']; save(); build(); busy = false; status(); go(first()); return toast(publish ? 'Published' : 'Sent, thank you'); }
    err = r.msg || 'Please try again.';
  } catch (e) { err = "No connection, so it isn't sent yet. Your words are kept on this phone."; }
  busy = false; status(); draw();
}
function signin() {
  return `<div class="in0"><h1>Can you play?</h1><p class="sub">Tell us once and you're done. Sign in with the email the club has for you.</p>
  <form class="card" id="f">${step === 'email' ? `<label class="fl" style="margin:0" for="em">Email<input id="em" type="email" autocomplete="email" inputmode="email" required value="${esc(S.email)}"></label><button class="btn" ${busy ? 'disabled' : ''}>${busy ? 'Sending' : 'Send me a code'}</button>`
    : `<label class="fl" style="margin:0" for="co">6-digit code<input id="co" autocomplete="one-time-code" inputmode="numeric" maxlength="8" required></label><button class="btn" ${busy ? 'disabled' : ''}>${busy ? 'Checking' : 'Sign in'}</button><p class="note">If ${esc(S.email)} is on the club's list, a code is on its way. It can take a minute, and may land in spam.</p><button type="button" class="lnk" data-back>Use another email or get a new code</button><p class="note">Nothing after a few minutes? Tell your team manager which email you use.</p>`}
  ${msg ? `<p class="late" role="alert">${esc(msg)}</p>` : ''}</form></div>`;
}
const ICON = { home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', fixtures: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', squad: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.6-4 3-6 6-6s5.4 2 6 6M16 5a3.5 3.5 0 0 1 0 6.5M17.5 14.5c2 .7 3.2 2.5 3.5 5.500"/>', teams: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3 5M17 6h3c0 3-1 5-3 5M12 14v4M8 20h8"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>' };
const TABS = () => [['home', 'Home', V.me.plays], ['fixtures', 'Fixtures', V.me.plays], ['squad', 'Squad', V.me.runs], ['teams', 'Teams', 1], ['me', 'Me', 1]].filter(t => t[2]);
const busyTyping = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName);
const unfocus = () => document.activeElement && document.activeElement.blur(); // iPhones keep the cursor in a box after a button is tapped
function draw(top) {
  if (!top && busyTyping() && S.s) { dirty = true; return; } // never redraw under someone's fingers
  dirty = false; $('#nav').hidden = !(S.s && V); $('#st').hidden = !S.s;
  if (!S.s) { $('#app').innerHTML = signin(); return; }
  if (!V) { $('#app').innerHTML = offline ? '<p class="sub">No connection. Check your signal, then <button class="lnk" data-reload>try again</button>.</p>' : '<div class="skel"></div><div class="skel"></div>'; return; }
  const T = TABS(); if (tab === 'report' && !(V.rep || []).some(r => r.id === rid)) tab = T[0][0];
  if (tab !== 'report' && !T.some(t => t[0] === tab)) tab = T[0][0];
  if (top && tab === 'home') sort();
  $('#app').innerHTML = { home, fixtures, squad, teams, me, report }[tab]();
  const n = todo(); $('#tab').style.setProperty('--n', T.length);
  $('#tab').innerHTML = T.map(([k, l]) => `<button data-g="${k}" ${tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${l}${k === 'home' && n ? `<i aria-label="${n} to answer">${n}</i>` : ''}</button>`).join('');
  if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  if (top) scrollTo(0, 0);
}
const go = t => { tab = t; draw(1); };
const say = (e, v, why, note) => { queue({ a: 'answer', e, v, why: why || '', note: note || '' }); };
async function direct(o) { // managers' changes go straight away, not through the queue
  if (busy) return; unfocus(); busy = true; draw();
  try { const r = await call({ ...o, s: S.s }); if (r.signin) { busy = false; return expired(); } if (r.ok) { S.data = r; last = Date.now(); save(); build(); editing = ''; toast('Saved'); } else toast(r.msg); } catch (e) { toast("No connection, so that didn't save."); }
  busy = false; status(); draw();
}
async function signedIn(s) { S.s = s; step = 'email'; msg = ''; save(); draw(1); last = 0; await load(true); if (V) go(V.me.plays ? 'home' : 'squad'); flush(); }

document.addEventListener('submit', async ev => {
  ev.preventDefault(); if (busy) return; msg = '';
  const em = $('#em'), co = $('#co');
  if (em) { const v = em.value.trim().toLowerCase(); if (S.email && S.email !== v) S.q = []; S.email = v; save(); }
  const code = co && co.value; busy = true; draw();
  try {
    const r = await call(em ? { a: 'code', email: S.email } : { a: 'login', email: S.email, code });
    busy = false;
    if (!r.ok) msg = r.msg || 'Please try again.'; else if (em) step = 'code'; else return signedIn(r.s);
  } catch (e) { busy = false; msg = 'No connection. Please try again.'; }
  draw(); const i = $('#co') || $('#em'); if (i) i.focus();
});
document.addEventListener('input', ev => {
  const t = ev.target, d = t.dataset;
  if (d.rf) { (S.rep[rid] ??= {})[d.rf] = t.value; save(); }
  if (d.f) { S.draft[d.f] = t.value; save(); }
  if (d.note) { clearTimeout(t._t); const e = d.note, a = V.ans[e]; if (!a) return; a.note = t.value; t._t = setTimeout(() => { t._t = 0; say(e, a.v, a.why, t.value); }, 900); }
});
document.addEventListener('change', async ev => {
  if (ev.target.id !== 'r-pic' || !ev.target.files[0]) return; const i = rid;
  try { pic[i] = await shrink(ev.target.files[0]); pic[i + '*'] = 1; err = ''; } catch (e) { err = "That photo couldn't be read. Try another one."; } unfocus(); draw();
});
document.addEventListener('focusout', ev => { const t = ev.target; if (t._t) { clearTimeout(t._t); t._t = 0; const a = V && V.ans[t.dataset.note]; if (a) say(t.dataset.note, a.v, a.why, t.value); } setTimeout(() => { if (dirty) draw(); }, 250); });
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, has = k => k in d;
  if (b.id === 'st') { devCheck = 0; return load(true); }
  if (has('g')) { err = ''; go(d.g); }
  else if (has('r')) openReport(d.r);
  else if (has('send')) sendReport(d.send);
  else if (has('a')) { say(d.e, d.a); draw(); }
  else if (has('w')) { const a = V.ans[d.e] || {}, n = $('#n-' + CSS.escape(d.e)); say(d.e, a.v, a.why === d.w ? '' : d.w, n ? n.value : a.note); draw(); }
  else if (has('o')) { open[d.o] = !open[d.o]; draw(); }
  else if (has('t')) { S.team = d.t; save(); draw(); }
  else if (has('show')) { S.show = d.show; save(); draw(); }
  else if (has('s')) { queue({ a: 'prefs', prefs: { ...V.me.prefs, [d.s]: V.me.prefs[d.s] ? 0 : 1 } }); draw(); }
  else if (has('away')) {
    const { from, to, note } = S.draft, end = to || from;
    err = !from ? 'Choose the first day you are away.' : end < from ? 'The last day is before the first day.' : end < today() ? 'Those days have passed.' : '';
    if (!err) { S.draft = {}; queue({ a: 'away', id: id(), from, to: end, note: (note || '').trim() }); } draw();
  }
  else if (has('x')) { queue({ a: 'unaway', id: d.x }); draw(); }
  else if (has('more')) { more += 3; draw(); }
  else if (has('later')) { S.hide = Date.now() + 7 * 864e5; save(); draw(); }
  else if (has('install')) { const p = prompt; prompt = null; p.prompt(); await p.userChoice; draw(); }
  else if (has('push')) { b.disabled = true; try { toast(await subscribe(true) ? 'Notifications are on' : 'Notifications stay off'); } catch (e) { toast('That did not work. Please try again.'); console.warn(e); } draw(); }
  else if (has('pushoff')) { const ep = S.dev; try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (sub) await sub.unsubscribe(); await call({ a: 'undevice', quiet: 1, s: S.s, endpoint: ep }); } catch (e) {} S.dev = ''; save(); draw(); }
  else if (has('test')) { b.disabled = true; try { const r = await call({ a: 'test', quiet: 1, s: S.s }); toast(r.ok ? 'On its way' : r.msg); } catch (e) { toast('No connection.'); } b.disabled = false; }
  else if (has('back')) { step = 'email'; msg = ''; draw(); }
  else if (has('reload')) { offline = false; draw(); load(true); }
  else if (has('for')) direct({ a: 'answerfor', p: d.for, e: d.e, v: d.v });
  else if (has('edit')) { editing = editing === d.edit ? '' : d.edit; draw(); }
  else if (has('save')) direct({ a: 'edit', e: d.save, time: $('#et').value, pitch: $('#ep').value, ...($('#ek') ? { kit: $('#ek').value } : {}) });
  else if (has('off')) direct({ a: 'edit', e: d.off, off: !V.events.find(e => e.id === d.off).off });
  else if (has('out')) {
    if (S.q.length) return toast("Some answers haven't been sent yet. Wait for a signal first.");
    const s = S.s, ep = S.dev; S = EMPTY(); V = null; msg = ''; step = 'email'; save(); draw(1);
    try { const sub = ep && await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (sub) await sub.unsubscribe(); await call({ a: 'signout', s, endpoint: ep }); } catch (e) {}
  }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (S.s && V) draw(); });
addEventListener('online', () => { offline = false; flush(); load(true); });
addEventListener('offline', () => { offline = true; status(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(() => { if (S.q.length) flush(); }, 20000);
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(() => {}); navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) { go(e.data.go); load(true); } }); }

const route = async () => {
  const h = location.hash.slice(1); if (!h) return;
  history.replaceState(null, '', location.pathname + location.search); // never leave a sign-in link in the address bar
  if (h.startsWith('k=')) { if (S.s) return load(true); busy = true; draw(); try { const r = await call({ a: 'link', t: h.slice(2) }); busy = false; if (r.ok) return signedIn(r.s); msg = r.msg; } catch (e) { busy = false; msg = 'No connection. Please try again.'; } draw(); }
  else if (/^(home|fixtures|squad|teams|me)$/.test(h)) go(h);
};
addEventListener('hashchange', route);
build(); draw(1); status(); route(); load(true); flush();
})();
