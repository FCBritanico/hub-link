/* FC Britanico hub app: Spond reminders. One box, used on Matchday (games) and Training (sessions).
   The hub queues the reminder; the Spond sync sends it within about 5 minutes to whoever still hasn't answered. */
(function () {
const F = () => window.FCB;
const FROM = 8, TO = 22; // reminders only go out between these hours
let open = null, when = 'now', custom = '', text = '', err = '', busy = false;

const list = () => ((F().D || {}).snap || {}).spond || [];
const fmt = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };
const people = n => n + (n === 1 ? ' player' : ' players');
const quiet = () => { const h = new Date().getHours(); return h < FROM || h >= TO; };
const day = iso => { const d = new Date(iso); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function game(team) { return list().filter(e => e.team === team && e.type === 'Match').sort((a, b) => a.start < b.start ? -1 : 1)[0]; }
function sessions(date) { return list().filter(e => e.type === 'Training' && day(e.start) === date).sort((a, b) => a.team < b.team ? -1 : 1); }

// The times a coach can tap, only those still ahead of the event
function choices(e) {
  const st = new Date(e.start), now = new Date(), at = (back, h) => { const d = new Date(st); d.setDate(d.getDate() - back); d.setHours(h, 0, 0, 0); return d; };
  const tom = new Date(now); tom.setDate(tom.getDate() + 1); tom.setHours(10, 0, 0, 0);
  const seen = {}, out = [['now', 'Now', null]];
  [['tom', 'Tomorrow 10:00', tom], ['d2', '2 days before, 18:00', at(2, 18)], ['d1', 'Day before, 18:00', at(1, 18)]].forEach(c => { const k = +c[2]; if (c[2] > now && c[2] < st && !seen[k]) { seen[k] = 1; out.push(c); } });
  out.push(['pick', 'Pick a time', null]);
  return out;
}
const usual = e => e.type === 'Training' ? 'Please answer in Spond for ' + new Date(e.start).toLocaleDateString('en-GB', { weekday: 'long' }) + ' training, even if you can\u2019t make it. Thanks.'
  : 'Please answer in Spond for the next ' + e.team + ' game, even if you can\u2019t make it. Thanks.';

function box(e, label) {
  if (!e) return '';
  const { esc } = F(), n = e.un.length, who = label ? '<b>' + esc(label) + ':</b> ' : '';
  const wrap = h => '<div class="rem" data-remid="' + esc(e.id) + '">' + h + '</div>';
  if (e.held) return wrap('<p class="note">' + who + 'The Spond invites go out ' + esc(fmt(e.invites)) + '. You can send a reminder after that.</p>');
  if (e.closed) return wrap('<p class="note">' + who + 'The deadline to answer in Spond has passed.</p>');
  const cant = e.cant.length ? '<p class="note">Spond can\u2019t reach ' + e.cant.map(esc).join(', ') + '.</p>' : '';
  const auto = e.auto && new Date(e.auto) > new Date() && !e.pend ? '<p class="note">Spond will send its own reminder ' + esc(fmt(e.auto)) + '. <button class="linkb" data-remauto="' + esc(e.id) + '">Turn it off</button></p>' : '';
  if (e.pend) return wrap('<p>' + who + (e.pend.soon || new Date(e.pend.at) <= new Date() ? (quiet() ? 'Reminder goes out at ' + FROM + ':00.' : 'Reminder on its way, within about 5 minutes.') : 'Reminder set for <b>' + esc(fmt(e.pend.at)) + '</b>.')
    + (e.pend.by ? ' <span class="note">Asked by ' + esc(e.pend.by) + '.</span>' : '') + (e.pend.sending ? '' : ' <button class="linkb" data-remstop="' + esc(e.pend.id) + '">Stop it</button>') + '</p>' + msg(e));
  const l = e.last, lt = l && l.ok ? l.at : '', sp = e.lastSpond && (!lt || new Date(e.lastSpond) - new Date(lt) > 6e5) ? e.lastSpond : lt;
  const last = l && !l.ok && (!e.lastSpond || l.at > e.lastSpond) ? '<p class="note">The last reminder wasn\u2019t sent: ' + esc(l.n) + '.</p>' : sp ? '<p class="note">Last reminder: ' + esc(fmt(sp)) + (sp === lt && l.by ? ', by ' + esc(l.by) : '') + '.</p>' : '';
  if (!n) return wrap('<p class="note">' + who + 'Everyone has answered in Spond.</p>' + cant);
  if (open !== e.id) return wrap('<p>' + who + people(n) + ' still to answer in Spond.</p>' + last + auto + '<button class="btn ghost" data-remopen="' + esc(e.id) + '">Send a reminder</button>' + msg(e));
  const C = choices(e), later = when !== 'now';
  return wrap('<p>' + who + 'Spond will remind ' + (later ? 'whoever still hasn\u2019t answered by then. Right now that\u2019s ' : '') + '<b>' + people(n) + '</b>: ' + e.un.map(esc).join(', ') + '.</p>' + cant
    + '<div class="tf"><label>Message<textarea rows="3" maxlength="140" data-remtext>' + esc(text) + '</textarea></label>'
    + '<div><span class="note">When</span><div class="chips">' + C.map(c => '<button class="chipb' + (when === c[0] ? ' on' : '') + '" data-remwhen="' + c[0] + '">' + c[1] + '</button>').join('') + '</div></div>'
    + (when === 'pick' ? '<label>Day and time<input type="datetime-local" data-remcustom value="' + esc(custom) + '"></label>' : '') + '</div>'
    + (when === 'now' && quiet() ? '<p class="note">It\u2019s late, so it will go out at ' + FROM + ':00.</p>' : when === 'pick' ? '<p class="note">Reminders go out between ' + FROM + ':00 and ' + TO + ':00.</p>' : '')
    + '<button class="btn" data-remsend="' + esc(e.id) + '"' + (busy ? ' disabled' : '') + '>' + (busy ? 'One moment\u2026' : later ? 'Schedule the reminder' : 'Send to ' + people(n)) + '</button><button class="btn ghost" data-remclose>Cancel</button>' + msg(e));
}
const msg = e => err && err.id === e.id ? '<p class="note"><b>' + F().esc(err.t) + '</b></p>' : '';

async function run(id, fn, args, ok) {
  if (busy) return; busy = true; err = ''; F().render();
  try { if (F().DEMO) throw new Error('This is sample data, nothing is sent'); await F().act(fn, args); open = null; F().toast(ok); }
  catch (x) { err = { id: id, t: x.message || String(x) }; }
  busy = false; F().render();
}
document.addEventListener('input', ev => { const d = ev.target.dataset || {}; if ('remtext' in d) text = ev.target.value; if ('remcustom' in d) custom = ev.target.value; });
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('button'); if (!b) return; const d = b.dataset, find = id => list().find(e => e.id === id);
  if (d.remopen) { const e = find(d.remopen); if (!e) return; open = e.id; when = 'now'; custom = ''; text = usual(e); err = ''; F().render(); }
  else if ('remclose' in d) { open = null; err = ''; F().render(); }
  else if (d.remwhen) { when = d.remwhen; err = ''; F().render(); }
  else if (d.remstop) { const e = list().find(x => x.pend && x.pend.id === d.remstop); run(e ? e.id : '', 'cancelReminder', [d.remstop], 'Reminder stopped'); }
  else if (d.remauto) run(d.remauto, 'stopAutoReminder', [d.remauto], 'Spond\u2019s own reminder is off');
  else if (d.remsend) {
    const e = find(d.remsend); if (!e) return; let at = '';
    if (when === 'pick') { const t = new Date(custom); if (!custom || isNaN(t)) { err = { id: e.id, t: 'Pick a day and time' }; return F().render(); }
      if (t.getHours() < FROM || t.getHours() >= TO) { err = { id: e.id, t: 'Pick a time between ' + FROM + ':00 and ' + TO + ':00' }; return F().render(); } at = t.toISOString(); }
    else if (when !== 'now') { const c = choices(e).find(x => x[0] === when); if (!c) { when = 'now'; return F().render(); } at = c[2].toISOString(); }
    run(e.id, 'askReminder', [e.id, at, text], at ? 'Reminder scheduled' : quiet() ? 'It will go out at ' + FROM + ':00' : 'On its way');
  }
});
window.FCBR = { game: t => box(game(t)), training: d => { const s = sessions(d); return s.map(e => box(e, s.length > 1 ? e.team : '')).join(''); } };
})();
