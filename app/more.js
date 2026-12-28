/* FC Britanico hub app: Engagement (Sponsorship, Media, Social) and Calendar with add/remove */
(function () {
const F = () => window.FCB;
const SUBS = [['spons', 'Sponsorship'], ['media', 'Media'], ['social', 'Social'], ['web', 'Website']];
const STAGES = ['Cold', 'Warm', 'Emailed', 'Talking', 'Signed', 'Not this year', 'No reply'];
const PILLARS = ['Create connection', 'Grow the club', 'Build the FCB brand'];
let spOpen = null, spAdd = false, spF = 'live', soAdd = false, soOpen = null, askAdd = false, ideaAdd = false, calAdd = false;

const busy = async (el, fn, args, ok) => {
  const { act, toast, render } = F(), m = el && el.closest('form, .plx, .card') && el.closest('form, .plx, .card').querySelector('.rmsg');
  if (m) m.textContent = 'Saving…';
  try { await act(fn, args); if (ok) ok(); render(); } catch (e) { if (m) m.textContent = 'Not saved: ' + e.message; else toast(e.message); }
};
const formObj = f => { const x = {}; new FormData(f).forEach((v, k) => x[k] = v); return x; };

function view(r) {
  const s = SUBS.some(x => x[0] === r.t) ? r.t : /^web/.test(r.t || '') ? 'web' : 'spons', X = F().A();
  const head = `<h1 class="hi">Engagement</h1><nav class="subs">${SUBS.map(([k, n]) => `<a href="#engage-${k}" class="${k === s ? 'on' : ''}">${n}</a>`).join('')}</nav>`;
  if (s === 'web') return head + (window.FCBX.web ? window.FCBX.web.view(r) : F().waiting());
  if (!X) return head + F().waiting();
  return head + ({ spons, media, social }[s])(X);
}

/* Sponsorship */
function spons(X) {
  const { esc, eur, dShort } = F(), S = X.sponsors || [], by = k => S.filter(x => x.stage === k);
  const signed = by('Signed'), total = signed.reduce((a, x) => a + (+x.deal || 0), 0), target = 5000;
  const groups = spF === 'live' ? ['Talking', 'Warm', 'Emailed', 'Signed'] : spF === 'cold' ? ['Cold'] : ['Not this year', 'No reply'];
  const card = x => { const open = spOpen === x.id;
    return `<button class="pl" data-sp="${esc(x.id)}"><span><b>${esc(x.n)}</b><small>${esc(x.s || '')}${x.next ? ' · ' + esc(x.next) : ''}${x.deal ? ' · ' + eur(x.deal) : ''}</small></span></button>
    ${open ? `<form class="tf plx" data-spf="${esc(x.id)}">${x.via ? `<p class="note">Way in: ${esc(x.via)}</p>` : ''}${x.contact ? `<p class="note">Contact: ${esc(x.contact)}</p>` : ''}${x.last ? `<p class="note">Last contact ${dShort(x.last)}</p>` : ''}
      <label>Stage<div class="chips">${STAGES.map(s => `<label class="chip"><input type="radio" name="stage" value="${s}"${s === x.stage ? ' checked' : ''}><span>${s}</span></label>`).join('')}</div></label>
      <label>We know someone here<input name="via" value="${esc(x.via || '')}" placeholder="Who, and how"></label><label>Next step<input name="next" value="${esc(x.next || '')}"></label>
      <label>Deal (€ a season)<input name="deal" type="number" min="0" inputmode="numeric" value="${esc(x.deal || '')}"></label><label>Note<textarea name="note" rows="2">${esc(x.note || '')}</textarea></label>
      <button class="btn">Save</button><p class="note rmsg"></p></form>` : ''}`; };
  return `<div class="card"><h3>Sponsorship this season</h3><div class="num">${eur(total)} <small class="note">of ${eur(target)}</small></div>
    <div class="bar"><i style="width:${Math.min(100, total / target * 100)}%;background:var(--in)"></i></div>
    <div class="key"><span style="--c:var(--in)">${signed.length} signed</span><span style="--c:var(--wait)">${by('Talking').length} talking</span><span style="--c:var(--out)">${by('Warm').length} warm, ${by('Emailed').length} emailed</span></div></div>
  ${spAdd ? `<div class="card"><h3>Add a prospect</h3><form class="tf" id="spadd"><label>Company<input name="n" required></label><label>Type of business<input name="s" placeholder="Bar, gym, law firm"></label><label>We know someone here<input name="via" placeholder="Leave empty if not"></label><label>Contact<input name="contact" placeholder="Name, email or phone"></label><button class="btn">Add</button><button type="button" class="btn ghost" id="spc">Cancel</button><p class="note rmsg"></p></form></div>` : '<button class="btn ghost" id="spa">+ Add a prospect</button>'}
  <div class="chips" style="margin:6px 0 10px">${[['live', 'In play'], ['cold', 'Cold (' + by('Cold').length + ')'], ['dead', 'Closed']].map(([k, n]) => `<button class="chipb${spF === k ? ' on' : ''}" data-spfl="${k}">${n}</button>`).join('')}</div>
  ${groups.map(g => by(g)).some(l => l.length) ? groups.map(g => [g, by(g)]).filter(g => g[1].length).map(([g, l]) => `<div class="card"><h3>${esc(g)} <small class="note">${l.length}</small></h3>${l.map(card).join('')}</div>`).join('') : '<div class="card"><p class="note">Nobody here.</p></div>'}`;
}

/* Media */
function media(X) {
  const { esc, dShort, D } = F(), M = X.media || {}, G = M.games || [], A = M.asks || [], I = M.ideas || [];
  const st = { Posted: 'var(--in)', Skipped: 'var(--out)', '': 'var(--wait)' };
  return `<div class="card"><p class="note">${M.posted || 0} posts this month. Tap a job when it's done.</p></div>
  ${G.map(g => `<div class="card"><h3>${esc(g.title)}</h3><p class="note">${dShort(g.date)}${g.time ? ' · ' + esc(g.time) : ''}${g.where ? ' · ' + esc(g.where) : ''}</p>
    ${(g.jobs || []).map(j => `<div class="li"><b>${esc(j.name)}</b><small>${esc(j.when || '')}${j.st ? ' · ' + esc(j.st) + (j.by ? ' by ' + esc(j.by) : '') : ''}</small>
      <div class="chips">${['Posted', 'Skipped', ''].map(s => `<button class="chipb${(j.st || '') === s ? ' on' : ''}" data-job="${esc(g.id)}" data-k="${esc(j.k)}" data-st="${s}">${s || 'To do'}</button>`).join('')}</div></div>`).join('')}
    <form class="tf" data-photos="${esc(g.id)}"><label>Photos link${g.photos ? ` · <a href="${esc(g.photos)}" target="_blank" rel="noopener">open</a>` : ''}<input name="link" value="${esc(g.photos || '')}" placeholder="https://photos..."></label><button class="btn ghost">Save the link</button><p class="note rmsg"></p></form></div>`).join('') || '<div class="card"><p class="note">No games in the last few days or the week ahead.</p></div>'}
  <div class="card"><h3>Asks for David</h3>${A.filter(a => a.st !== 'Posted').map(a => `<div class="li"><b>${esc(a.what)}</b><small>${a.by ? 'by ' + dShort(a.by) + ' · ' : ''}${esc(a.from)} · ${esc(a.st)}${a.says ? ' · ' + esc(a.says) : ''}</small>
      <div class="chips">${['Yes', 'Not this time', 'Posted'].map(s => `<button class="chipb${a.st === s ? ' on' : ''}" data-ask="${esc(a.id)}" data-st="${s}">${s}</button>`).join('')}</div></div>`).join('') || '<p class="note">No asks waiting.</p>'}
    ${askAdd ? `<form class="tf" id="askf"><label>What should be posted<input name="what" required></label><label>Needed by<input name="by" type="date"></label><label>Part of the plan<select name="pillar"><option value="">Not sure</option>${PILLARS.map(p => `<option>${p}</option>`).join('')}</select></label><button class="btn">Send to David</button><button type="button" class="btn ghost" id="askc">Cancel</button><p class="note rmsg"></p></form>` : '<button class="btn ghost" id="aska">+ Ask for a post</button>'}</div>
  <details class="card"><summary><b>Post ideas</b> <small class="note">${I.length}</small></summary>${PILLARS.map(p => { const l = I.filter(i => i.pillar === p); return l.length ? `<h4>${p}</h4>${l.map(i => `<div class="ln"><span>${esc(i.idea)}<small>${esc(i.by || '')}</small></span><button class="linkb" data-delidea="${esc(i.id)}">Remove</button></div>`).join('')}` : ''; }).join('')}
    ${ideaAdd ? `<form class="tf" id="ideaf"><label>Idea<input name="idea" required></label><label>Part of the plan<select name="pillar">${PILLARS.map(p => `<option>${p}</option>`).join('')}</select></label><button class="btn">Add</button><button type="button" class="btn ghost" id="ideac">Cancel</button><p class="note rmsg"></p></form>` : '<button class="btn ghost" id="ideaa">+ Add an idea</button>'}</details>`;
}

/* Social */
function social(X) {
  const { esc, dShort } = F(), So = X.social || {}, U = So.up || [], R = So.rough || [];
  const flag = (s, k, n) => `<button class="chipb${s[k] ? ' on' : ''}" data-soflag="${esc(s.id)}" data-k="${k}" data-v="${s[k] ? '' : '1'}">${s[k] ? '✓ ' : ''}${n}</button>`;
  const one = s => { const open = soOpen === s.id;
    return `<div class="li"><b>${esc(s.what)}${s.quiz ? ' <span class="tag">Quiz</span>' : ''}</b><small>${s.date ? dShort(s.date) + (s.time ? ' · ' + esc(s.time) : '') : esc(s.rough || 'Date to set')}${s.where ? ' · ' + esc(s.where) : ''}</small>
      <div class="chips">${flag(s, 'venue', 'Venue')}${flag(s, 'host', 'Host')}${flag(s, 'promo', 'Promoted')}<button class="chipb" data-soopen="${esc(s.id)}">${s.date ? 'Change date' : 'Set the date'}</button></div>
      ${open ? `<form class="tf" data-sodate="${esc(s.id)}"><label>Date<input type="date" name="date" value="${esc(s.date || '')}" required></label><label>Time<input type="time" name="time" value="${esc(s.time || '')}"></label><button class="btn">Save</button><button type="button" class="btn ghost" data-sodel="${esc(s.id)}">Delete this social</button><p class="note rmsg"></p></form>` : ''}</div>`; };
  return `<div class="card"><div class="big" style="font-size:34px">${So.quizDone || 0} <small>of ${So.quizTarget || 8} quizzes this season</small></div><p class="note">Green ticks: venue booked, host confirmed, promoted.</p></div>
  ${soAdd ? `<div class="card"><h3>Add a social</h3><form class="tf" id="sof"><label>What<input name="what" required placeholder="Quiz night, Christmas drinks"></label><label>Date, if set<input type="date" name="date"></label><label>Or roughly<select name="rough"><option value="">Pick one</option>${R.map(x => `<option>${esc(x)}</option>`).join('')}</select></label><label>Time<input type="time" name="time"></label><label>Where<input name="where"></label><label class="chip"><input type="checkbox" name="quiz" value="1"><span>It's a quiz</span></label><button class="btn">Add</button><button type="button" class="btn ghost" id="soc">Cancel</button><p class="note rmsg"></p></form></div>` : '<button class="btn ghost" id="soa">+ Add a social</button>'}
  <div class="card"><h3>Coming up</h3>${U.map(one).join('') || '<p class="note">Nothing planned yet.</p>'}</div>
  ${(So.past || []).length ? `<details class="card"><summary><b>Past</b></summary>${So.past.map(s => `<div class="ln"><span>${esc(s.what)}<small>${dShort(s.date)}${s.where ? ' · ' + esc(s.where) : ''}</small></span></div>`).join('')}</details>` : ''}`;
}

function wire() {
  if (document.getElementById('wsub') && window.FCBX.web) return window.FCBX.web.wire();
  const { $, render } = F(), q = s => document.querySelectorAll(s), on = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
  q('[data-sp]').forEach(b => b.addEventListener('click', () => { spOpen = spOpen === b.dataset.sp ? null : b.dataset.sp; render(); }));
  q('[data-spfl]').forEach(b => b.addEventListener('click', () => { spF = b.dataset.spfl; render(); }));
  q('form[data-spf]').forEach(f => f.addEventListener('submit', ev => { ev.preventDefault(); busy(f, 'setSponsor', [f.dataset.spf, formObj(f)], () => { spOpen = null; F().toast('Saved'); }); }));
  on('#spa', () => { spAdd = true; render(); }); on('#spc', () => { spAdd = false; render(); });
  const sa = $('#spadd'); if (sa) sa.addEventListener('submit', ev => { ev.preventDefault(); busy(sa, 'addSponsor', [formObj(sa)], () => { spAdd = false; F().toast('Added'); }); });
  q('[data-job]').forEach(b => b.addEventListener('click', () => busy(b, 'setMediaJob', [b.dataset.job, b.dataset.k, b.dataset.st])));
  q('form[data-photos]').forEach(f => f.addEventListener('submit', ev => { ev.preventDefault(); busy(f, 'setMediaPhotos', [f.dataset.photos, f.link.value], () => F().toast('Saved')); }));
  q('[data-ask]').forEach(b => b.addEventListener('click', () => busy(b, 'answerMediaAsk', [b.dataset.ask, b.dataset.st, ''])));
  on('#aska', () => { askAdd = true; render(); }); on('#askc', () => { askAdd = false; render(); });
  const af = $('#askf'); if (af) af.addEventListener('submit', ev => { ev.preventDefault(); busy(af, 'addMediaAsk', [formObj(af)], () => { askAdd = false; F().toast('Sent to David'); }); });
  on('#ideaa', () => { ideaAdd = true; render(); }); on('#ideac', () => { ideaAdd = false; render(); });
  const idf = $('#ideaf'); if (idf) idf.addEventListener('submit', ev => { ev.preventDefault(); busy(idf, 'addMediaIdea', [idf.pillar.value, idf.idea.value], () => { ideaAdd = false; }); });
  q('[data-delidea]').forEach(b => b.addEventListener('click', () => busy(b, 'delMediaIdea', [b.dataset.delidea])));
  q('[data-soflag]').forEach(b => b.addEventListener('click', () => { const ch = {}; ch[b.dataset.k] = !!b.dataset.v; busy(b, 'setSocial', [b.dataset.soflag, ch]); }));
  q('[data-soopen]').forEach(b => b.addEventListener('click', () => { soOpen = soOpen === b.dataset.soopen ? null : b.dataset.soopen; render(); }));
  q('form[data-sodate]').forEach(f => f.addEventListener('submit', ev => { ev.preventDefault(); busy(f, 'setSocial', [f.dataset.sodate, { date: f.date.value, time: f.time.value }], () => { soOpen = null; F().toast('Saved'); }); }));
  q('[data-sodel]').forEach(b => b.addEventListener('click', () => { if (b.dataset.sure) busy(b, 'delSocial', [b.dataset.sodel], () => { soOpen = null; }); else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; } }));
  on('#soa', () => { soAdd = true; render(); }); on('#soc', () => { soAdd = false; render(); });
  const sf = $('#sof'); if (sf) sf.addEventListener('submit', ev => { ev.preventDefault(); const x = formObj(sf); x.quiz = !!x.quiz; busy(sf, 'addSocial', [x], () => { soAdd = false; F().toast('Added'); }); });
}

/* Calendar, with add and remove */
let calTeam = 'all';
function calView(r) {
  const { esc, dShort, todayIso, A, waiting } = F(), X = A();
  if (!X || !X.calendar) return '<h1 class="hi">Calendar</h1>' + waiting();
  const C = X.calendar, today = todayIso();
  const ev = (C.events || []).filter(e => e.date >= today && (calTeam === 'all' || (calTeam === 'games' ? e.kind === 'game' : e.kind === 'comm')));
  const days = []; ev.forEach(e => { const d = days.find(x => x[0] === e.date); d ? d[1].push(e) : days.push([e.date, [e]]); });
  const brk = C.breakFrom && today <= C.breakTo ? `<div class="card"><p class="note">Christmas break: no training ${dShort(C.breakFrom)} to ${dShort(C.breakTo)}.</p></div>` : '';
  return `<h1 class="hi">Calendar</h1>
  <div class="seg"><button data-cal="all" class="${calTeam === 'all' ? 'on' : ''}">Everything</button><button data-cal="games" class="${calTeam === 'games' ? 'on' : ''}">Games</button><button data-cal="comm" class="${calTeam === 'comm' ? 'on' : ''}">Committee</button></div>
  ${calAdd ? `<div class="card"><h3>Add to the calendar</h3><form class="tf" id="calf"><label>What<input name="what" required></label><label>Day<input type="date" name="date" required value="${today}"></label><label>Time<input type="time" name="time"></label><label>Where<input name="where"></label>
    <label>Kind<div class="chips">${['Social', 'Committee', 'Other'].map((k, i) => `<label class="chip"><input type="radio" name="kind" value="${k}"${i ? '' : ' checked'}><span>${k}</span></label>`).join('')}</div></label>
    <p class="note">Committee items only show in the committee calendar. The rest go in the players' calendar too.</p><button class="btn">Add</button><button type="button" class="btn ghost" id="calc">Cancel</button><p class="note rmsg"></p></form></div>` : '<button class="btn ghost" id="cala">+ Add to the calendar</button>'}
  ${brk}${days.slice(0, 30).map(([d, l]) => `<div class="card cal"><h3>${dShort(d)}</h3>${l.map(e => `<div class="ln"><span>${esc(e.title)}<small>${esc(e.where || '')}</small></span><b>${esc(e.time || '')}${/^c-/.test(e.id || '') ? ` <button class="linkb" data-caldel="${esc(e.id)}">Remove</button>` : ''}</b></div>`).join('')}</div>`).join('') || '<div class="card"><p class="note">Nothing in the next few weeks.</p></div>'}
  ${C.sync && C.sync.comm ? `<a class="btn ghost" href="${esc(C.sync.comm)}" target="_blank" rel="noopener">Add the committee calendar to your phone</a>` : ''}`;
}
function calWire() {
  const { $, render } = F();
  document.querySelectorAll('[data-cal]').forEach(b => b.addEventListener('click', () => { calTeam = b.dataset.cal; render(); }));
  const a = $('#cala'); if (a) a.addEventListener('click', () => { calAdd = true; render(); });
  const c = $('#calc'); if (c) c.addEventListener('click', () => { calAdd = false; render(); });
  const f = $('#calf'); if (f) f.addEventListener('submit', ev => { ev.preventDefault(); const x = formObj(f); busy(f, 'addCalEvent', [x], () => { calAdd = false; F().toast('Added'); }); });
  document.querySelectorAll('[data-caldel]').forEach(b => b.addEventListener('click', () => { if (b.dataset.sure) busy(b, 'delCalEvent', [b.dataset.caldel]); else { b.dataset.sure = 1; b.textContent = 'Tap again'; } }));
}
window.FCBX = window.FCBX || {};
window.FCBX.engage = { view, wire };
window.FCBX.calendar = { view: calView, wire: calWire };
})();
