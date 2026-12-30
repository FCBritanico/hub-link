/* FC Britanico hub app: paste the league organiser's message (2s Matchday).
   Reads the date, kick-off, ground and teams, shows them to check, then the hub puts the game everywhere. */
(function () {
const F = () => window.FCB;
const TEAMS = ['Cuervos FC', 'Iberos CF', 'Sporting Madrid', 'Unión Argentina', 'Kaktus FC', 'Dynamo de Ucrania', 'Athletic Club Socopó', 'Lucero FC', 'Atlético Zamora', 'Atlético Caribe'];
const MONTHS = ['ene|jan', 'feb', 'mar', 'abr|apr', 'may', 'jun', 'jul', 'ago|aug', 'sep|set', 'oct', 'nov', 'dic|dec'];
const DAYS = ['domingo|sunday', 'lunes|monday', 'martes|tuesday', 'miercoles|wednesday', 'jueves|thursday', 'viernes|friday', 'sabado|saturday'];
const flat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const keyOf = s => flat(s).replace(/\b(fc|cf|cd|ud|ad|club|de|ath|atletico|athletic|atl|at)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const two = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
const US = /brit[aá]nn?ic/i, VS = /\s+(?:vs?\.?|contra|against)\s+|\s+[-–—]\s+/i;

function dates(line, now) {
  const f = flat(line), out = []; let m;
  const add = (d, mo, y) => {
    d = +d; if (d < 1 || d > 31) return;
    let yr = y ? +y : now.getFullYear(); if (yr < 100) yr += 2000;
    let t = new Date(yr, mo, d, 12);
    if (!y && t < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30)) t = new Date(yr + 1, mo, d, 12);
    if (t.getMonth() === mo && t.getDate() === d) out.push(t);
  };
  const names = MONTHS.map(x => '(?:' + x + ')[a-z]*').join('|');
  const which = w => MONTHS.findIndex(x => new RegExp('^(?:' + x + ')').test(w));
  let re = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th|º)?\\s*(?:de |of )?\\s*(' + names + ')\\b\\.?(?:\\s*(?:de |del |,)?\\s*(20\\d\\d))?', 'g');
  while ((m = re.exec(f))) add(m[1], which(m[2]), m[3]);
  if (!out.length) { re = new RegExp('\\b(' + names + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*[:.h]\\s*\\d)', 'g'); while ((m = re.exec(f))) add(m[2], which(m[1]), ''); }
  re = /(?:^|[^\d:])(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?(?!\d|:)/g;
  while ((m = re.exec(f))) if (+m[2] >= 1 && +m[2] <= 12) add(m[1], +m[2] - 1, m[3]);
  return out;
}
function times(line) {
  const f = flat(line), out = [], re = /(?:^|[^\d\/.:-])(\d{1,2})\s*(?:[:.h]\s*([0-5]\d)\s*(?:h(?:rs|oras?)?\b)?|(?=\s*(?:h(?:rs|oras?)?\b|[ap]\.?\s?m\b)))\s*(?:h(?:rs|oras?)?\b\.?)?\s*([ap])?(?:\.?\s?m\b)?/g; let m;
  while ((m = re.exec(f))) {
    let h = +m[1]; if (h > 23) continue;
    if (m[3] === 'p' && h < 12) h += 12; if (m[3] === 'a' && h === 12) h = 0;
    if (!m[3] && h >= 1 && h <= 8 && /tarde|noche|evening/.test(f)) h += 12;
    out.push(two(h) + ':' + (m[2] || '00'));
  }
  return out;
}
const clean = s => s.replace(/[*_~]/g, '').replace(/^[\s\p{Extended_Pictographic}\uFE0F•·\-–>:]+/u, '').replace(/[\s\p{Extended_Pictographic}\uFE0F.,;:!]+$/u, '').trim();
const PLACE = /^(?:(?:lugar|campo|sede|ground|venue|pitch|donde|ubicacion)\s*:\s*)/i;
function teamsIn(s) {
  const p = s.split(VS).map(clean).filter(Boolean); if (p.length < 2) return null;
  const i = p.findIndex(x => US.test(x)); if (i < 0) return null;
  const j = i > 0 ? i - 1 : 1; let opp = p[j].replace(/^.*(?:partido|jornada\s*\d*|match)\s*:\s*/i, '').replace(/\s*\(.*\)$/, '');
  if (j > i) opp = opp.split(/[,.]\s|\s+(?=\d{1,2}[:.h]\d\d)/)[0];
  const known = TEAMS.find(t => (' ' + keyOf(opp) + ' ').includes(' ' + keyOf(t) + ' ')) || TEAMS.find(t => { const k = keyOf(opp); return k.length > 4 && keyOf(t).includes(k); });
  return { opp: known || opp, home: i < j, known: !!known };
}
// The message, read. Anything not found comes back empty, and "warn" says what to look at twice.
function read(text, now) {
  now = now || new Date();
  const seg = String(text || '').split(/\n+|\.\s+(?=[A-ZÁÉÍÓÚÑ\d])/).map(clean).filter(Boolean), warn = [];
  let at = seg.findIndex(s => teamsIn(s)); const T = at >= 0 ? teamsIn(seg[at]) : null;
  const near = (fn) => { // on our own line, else the closest line above it, else below
    const order = seg.map((s, i) => i).sort((a, b) => (at < 0 ? a - b : (a <= at ? at - a : 1000 + a - at) - (b <= at ? at - b : 1000 + b - at)));
    for (const i of order) { const r = fn(seg[i]); if (r.length) return r[0]; } return null; };
  const d = near(s => dates(s, now)), t = near(times), allT = new Set(seg.flatMap(times)), allD = new Set(seg.flatMap(s => dates(s, now)).map(iso));
  const g = near(s => { const m = clean(s).match(/(?:^|[\s,(])((?:campo|polideportivo|estadio|instalacion(?:es)?|ciudad deportiva|cdm|cfm|idm|idb|pol\.)\b[^,;()\n]*)/i); const lab = PLACE.test(flat(s)) ? [clean(s.replace(/^[^:]*:\s*/, ''))] : null; return lab || (m && !teamsIn(m[1]) ? [clean(m[1].split(/\s+(?=\d{1,2}[:.h]\d\d)/)[0])] : []); });
  const wd = DAYS.findIndex(x => new RegExp('\\b(?:' + x + ')\\b').test(flat(text)));
  if (d && wd >= 0 && allD.size === 1 && d.getDay() !== wd) warn.push('The message says ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd] + ', but that date is a ' + d.toLocaleDateString('en-GB', { weekday: 'long' }) + '. Check the date.');
  if (allT.size > 1) warn.push('The message has more than one time. Check the kick-off.');
  if (allD.size > 1) warn.push('The message has more than one date. Check ours.');
  if (/aplaza|suspend|postpon|cancel/.test(flat(text))) warn.push('This sounds like a postponed game. Only confirm if it has a new date and time.');
  if (T && !T.known) warn.push('I don\u2019t know this opponent. Check the name.');
  return { date: d ? iso(d) : '', time: t || '', opp: T ? T.opp : '', home: T ? T.home : null, ground: g || '', warn };
}

let step = '', raw = '', x = null, err = '', busy = false, done = null;
const day = s => new Date(s + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const meet = t => { const p = t.split(':'); return two((+p[0] + 23) % 24) + ':' + p[1]; };
const names = g => g.home ? 'FC Britanico v ' + g.opp : g.opp + ' v FC Britanico';
const say = g => 'The 2s game is confirmed: ' + names(g) + '.\n' + day(g.date) + ', kick-off ' + g.time + '. Meet at ' + meet(g.time) + '.\n' + g.ground + (g.map ? '\n' + g.map : '') + '\nPlease check your answer in Spond.';
function status(g) {
  const { esc } = F(), row = (a, b) => '<dt>' + a + '</dt><dd>' + esc(b) + '</dd>';
  const sp = g.spond === 'Waiting' || g.spond === 'Sending' ? 'On its way, within about 10 minutes' : (g.spond === 'Not done' ? 'Needs a look: ' : '') + (g.spondMsg || 'Done');
  return '<dl class="meta">' + row('Hub', 'Done') + row('Spond', sp) + row('Website', g.web === 'Updated' ? 'Done, shows in a few minutes' : g.web || 'Not updated') + row('Players\u2019 app', 'Picks it up within about 2 hours') + '</dl>';
}
function box() {
  const { D, esc } = F(), list = ((D || {}).snap || {}).fx2s || [], open = '<button class="btn ghost" data-fxopen>Paste the league message</button>', e = err ? '<p class="note"><b>' + esc(err) + '</b></p>' : '';
  if (step === 'paste') return '<div class="card"><h3>Paste the league message</h3><p class="note">Paste it exactly as it came, in Spanish or English.</p><div class="tf"><label>Message<textarea rows="6" data-fxraw>' + esc(raw) + '</textarea></label></div>' + e + '<button class="btn" data-fxread>Read it</button><button class="btn ghost" data-fxclose>Cancel</button></div>';
  if (step === 'check') return '<div class="card"><h3>Is this right?</h3>' + (x.warn.length ? x.warn.map(w => '<p class="note"><b>' + esc(w) + '</b></p>').join('') : '')
    + '<div class="tf"><label>Opponent<input data-fx="opp" value="' + esc(x.opp) + '"></label><div><span class="note">Listed first in the message means home</span><div class="chips">' + [[true, 'Home'], [false, 'Away']].map(c => '<button class="chipb' + (x.home === c[0] ? ' on' : '') + '" data-fxhome="' + c[0] + '">' + c[1] + '</button>').join('') + '</div></div>'
    + '<label>Date' + (x.date ? ' (' + esc(day(x.date)) + ')' : '') + '<input type="date" data-fx="date" value="' + esc(x.date) + '"></label><label>Kick-off<input type="time" data-fx="time" value="' + esc(x.time) + '"></label><label>Ground<input data-fx="ground" value="' + esc(x.ground) + '"></label></div>'
    + '<p class="note">Confirming updates the hub, Spond, the players\u2019 app and the website. If the game isn\u2019t in Spond yet, it\u2019s added and the invites go out 8 days before.</p>' + e
    + '<button class="btn" data-fxsave' + (busy ? ' disabled' : '') + '>' + (busy ? 'Updating\u2026' : 'Yes, update everywhere') + '</button><button class="btn ghost" data-fxback' + (busy ? ' disabled' : '') + '>Back</button></div>';
  const fresh = list.filter(g => Date.now() - new Date(g.at) < 48 * 36e5).sort((a, b) => a.at < b.at ? 1 : -1)[0];
  if (fresh) return '<div class="card"><h3>Kick-off confirmed</h3><p>' + esc(names(fresh)) + '<br>' + esc(day(fresh.date)) + ', ' + esc(fresh.time) + ', ' + esc(fresh.ground) + '</p>' + status(fresh)
    + '<div class="tf"><label>Message for the players<textarea rows="6" readonly id="fxsay">' + esc(say(fresh)) + '</textarea></label></div><button class="btn" data-fxcopy>Copy the message</button>' + open + '</div>';
  return '<div class="card"><h3>Kick-off confirmed?</h3><p class="note">When the league sends the date, time and ground, paste the message here. It goes everywhere for you.</p>' + open + '</div>';
}
async function save() {
  if (busy) return; busy = true; err = ''; F().render();
  try { if (F().DEMO) throw new Error('This is sample data, nothing is saved'); await F().act('saveFixture', [{ date: x.date, time: x.time, opp: x.opp, home: x.home, ground: x.ground, text: raw }]); step = ''; raw = ''; x = null; F().toast('Confirmed'); }
  catch (z) { err = z.message || String(z); }
  busy = false; F().render();
}
document.addEventListener('input', ev => { const d = ev.target.dataset || {}; if ('fxraw' in d) raw = ev.target.value; if (d.fx && x) x[d.fx] = ev.target.value; });
document.addEventListener('change', ev => { const d = ev.target.dataset || {}; if (d.fx === 'date' && x) F().render(); });
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('fxopen' in d) { step = 'paste'; raw = ''; err = ''; F().render(); const t = document.querySelector('[data-fxraw]'); if (t) t.focus(); }
  else if ('fxclose' in d) { step = ''; err = ''; F().render(); }
  else if ('fxback' in d) { step = 'paste'; err = ''; F().render(); }
  else if ('fxread' in d) { if (!raw.trim()) { err = 'Paste the message first'; return F().render(); } x = read(raw); err = !x.opp && !x.date && !x.time ? 'I couldn\u2019t read a game in that. Fill it in below, or go back and paste it again.' : ''; step = 'check'; F().render(); }
  else if (d.fxhome) { x.home = d.fxhome === 'true'; F().render(); }
  else if ('fxsave' in d) save();
  else if ('fxcopy' in d) { const t = document.getElementById('fxsay'); navigator.clipboard.writeText(t.value).then(() => F().toast('Copied'), () => { t.select(); F().toast('Press copy'); }); }
});
window.FCBFX = { box, read };
})();
