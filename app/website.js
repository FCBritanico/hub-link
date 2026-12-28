/* FC Britanico hub app: Website (Engagement > Website). Saves into the club website's files; the site rebuilds itself in ~2 minutes. */
(function () {
const F = () => window.FCB;
// Shown inside Engagement > Website (more.js); the tabs are #engage-web, #engage-webt2, #engage-webnews
const SUBS = [['web', 'Match report'], ['webt2', '2s table'], ['webnews', 'News and text']];
let W = null, loading = false, sub = 'web', read = null, done = null;

const formObj = f => { const x = {}; new FormData(f).forEach((v, k) => { if (!(v instanceof File)) x[k] = v; }); return x; };
// Photo from the phone, made smaller (longest side 1600px) and sent as JPEG
const photo = f => new Promise((ok, no) => {
  const file = f && f.files && f.files[0]; if (!file) return ok(null);
  const img = new Image(), u = URL.createObjectURL(file);
  img.onload = () => { const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(u); ok({ b64: c.toDataURL('image/jpeg', 0.85).split(',')[1], mime: 'image/jpeg' }); };
  img.onerror = () => no(new Error('That photo couldn\u2019t be read')); img.src = u;
});
async function load(force) {
  if (loading || (W && !force)) return; loading = true;
  try { W = await F().act('webState', []); } catch (e) { W = { error: e.message }; }
  loading = false; F().render();
}

function view(r) {
  const { esc } = F(); if (SUBS.some(x => x[0] === r.t)) sub = r.t;
  const head = `<nav class="subs" id="wsub">${SUBS.map(([k, n]) => `<a href="#engage-${k}" class="${k === sub ? 'on' : ''}">${n}</a>`).join('')}</nav>`;
  if (!W) { load(); return head + F().waiting(); }
  if (W.error) return head + `<div class="card"><p>${esc(W.error)}</p><button class="btn ghost" id="wretry">Try again</button></div>`;
  const ok = done ? `<div class="card"><h3>Saved</h3><p>It will be on the website in ${esc(done.live)}.${done.url ? ` <a class="lnk" href="${esc(done.url)}" target="_blank" rel="noopener">Open it</a>` : ''}</p></div>` : '';
  return head + ok + ({ web: report, webt2: t2, webnews: news }[sub])(W) + `<p class="note">The website: <a class="lnk" href="${esc(W.site)}" target="_blank" rel="noopener">${esc(W.site.replace('https://', ''))}</a></p>`;
}

function report(X) {
  const t = F().todayIso();
  return `<div class="card"><h3>New match report</h3><form class="tf" id="wrep">
  <label>Team<select name="team"><option>1s</option><option>2s</option><option>7s</option></select></label>
  <label>Date<input type="date" name="date" value="${t}"></label>
  <label>Home or away<select name="home"><option value="true">Home</option><option value="false">Away</option></select></label>
  <label>Opponent<input name="opp" required></label>
  <label>Our goals<input name="gf" inputmode="numeric" required></label><label>Their goals<input name="ga" inputmode="numeric" required></label>
  <label>Competition<input name="comp" placeholder="Segunda Aficionado · J13"></label><label>Pitch<input name="venue" placeholder="Cotorruelo I"></label>
  <label>Kick-off<input name="time" placeholder="15:00"></label>
  <label>Our scorers<input name="scorers" placeholder="Quinlan 8', 89', Halfon 11'"></label>
  <label>Headline<input name="title" required></label>
  <label>One line under the headline<input name="tagline"></label>
  <label>The report (a blank line between paragraphs)<textarea name="text" rows="9" required></textarea></label>
  <label>Photo (best: a wide shot of the pitch). Leave empty to reuse the last one<input type="file" name="photo" accept="image/*"></label>
  <button class="btn">Put it on the website</button><p class="note rmsg"></p></form></div>
  <div class="card"><h3>Latest reports</h3>${(X.reports || []).map(s => `<p class="note">${F().esc(s)}</p>`).join('') || '<p class="note">None yet</p>'}</div>`;
}

function t2(X) {
  const { esc } = F(), rows = (read && read.rows && read.rows.length) ? read.rows : X.t2.table;
  const cells = (r, i) => `<tr><td><input name="n${i}" value="${esc(r[0])}"></td>${[1, 2, 3, 4, 5, 6, 7].map(k => `<td><input name="v${i}_${k}" value="${esc(r[k])}" inputmode="numeric" size="2"></td>`).join('')}</tr>`;
  const res = read && read.results && read.results.length ? `<div class="card"><h3>Results read from the photo</h3>${read.results.map(r => `<p>${esc(r[0])} ${r[1]}-${r[2]} ${esc(r[3])}</p>`).join('')}<p class="note">Our own result goes in below, under Our games.</p></div>` : '';
  const g = (X.t2.games || []).slice(-6);
  return `<div class="card"><h3>Fill it in from a photo</h3><p class="note">Upload the Liga Iberos table or results graphic from their Instagram. You check what was read before anything is saved.</p>
  <form class="tf" id="wread"><input type="file" name="ph" accept="image/*" required><button class="btn ghost">Read the photo</button><p class="note rmsg"></p></form>
  ${read && !read.rows.length ? `<p class="note">No table could be read from that photo${read.results.length ? ', only results' : ''}. Type the table below instead.</p>` : ''}</div>${res}
  <div class="card"><h3>2s league table</h3>${read && read.rows.length ? '<p class="note"><b>Read from your photo: check every number.</b></p>' : `<p class="note">Now: ${esc(X.t2.asof || '')}</p>`}
  <form class="tf" id="wt2"><label>After round<input name="asof" value="${esc(read ? '' : (X.t2.asof || ''))}" placeholder="after round 9"></label>
  <div style="overflow-x:auto"><table class="wtab"><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>F</th><th>A</th><th>Pts</th></tr>${rows.map(cells).join('')}</table></div>
  <h3>Our games</h3>${g.map((x, i) => `<div class="wg"><b>R${x.round}</b> ${esc(x.opp)} ${x.home ? '(h)' : '(a)'} <input name="gf${i}" value="${x.for == null ? '' : x.for}" inputmode="numeric" size="2">-<input name="ga${i}" value="${x.against == null ? '' : x.against}" inputmode="numeric" size="2"><input type="hidden" name="gr${i}" value="${x.round}"></div>`).join('')}
  <button class="btn">Save the 2s table</button><p class="note rmsg"></p></form></div>`;
}

function news(X) {
  const { esc } = F(), B = X.blocks || {};
  return `<div class="card"><h3>Add a club news story</h3><p class="note">Club news only (new manager, pre-season, socials). Match reports go under Match report.</p><form class="tf" id="wnews">
  <label>Headline<input name="title" required></label><label>One line summary<input name="tagline"></label>
  <label>Date<input type="date" name="date" value="${F().todayIso()}"></label>
  <label>The story (a blank line between paragraphs)<textarea name="text" rows="8" required></textarea></label>
  <label>Photo<input type="file" name="photo" accept="image/*"></label>
  <button class="btn">Put it on the website</button><p class="note rmsg"></p></form></div>
  <div class="card"><h3>Text on the website</h3><form class="tf" id="wblk">${Object.keys(B).map(k => `<label>${esc(B[k].label || k)}<textarea name="${esc(k)}" rows="3">${esc(B[k].text || '')}</textarea></label>`).join('') || '<p class="note">None yet</p>'}
  <button class="btn">Save the text</button><p class="note rmsg"></p></form></div>`;
}

function wire() {
  const { $, act, render, toast } = F();
  const go = async (f, fn, makeArgs, after) => { const m = f.querySelector('.rmsg'); m.textContent = 'Saving…';
    try { const a = await makeArgs(); done = await act(fn, a); if (after) after(); W = null; render(); scrollTo(0, 0); }
    catch (e) { m.textContent = 'Not saved: ' + e.message; } };
  const r = $('#wretry'); if (r) r.onclick = () => { W = null; render(); };
  const rep = $('#wrep'); if (rep) rep.onsubmit = ev => { ev.preventDefault(); go(rep, 'webSaveReport', async () => [Object.assign(formObj(rep), { photo: await photo(rep.photo) })]); };
  const nw = $('#wnews'); if (nw) nw.onsubmit = ev => { ev.preventDefault(); go(nw, 'webSaveNews', async () => [Object.assign(formObj(nw), { photo: await photo(nw.photo) })]); };
  const bl = $('#wblk'); if (bl) bl.onsubmit = ev => { ev.preventDefault(); go(bl, 'webSaveBlocks', async () => [formObj(bl)]); };
  const rd = $('#wread'); if (rd) rd.onsubmit = async ev => { ev.preventDefault(); const m = rd.querySelector('.rmsg'); m.textContent = 'Reading… (about 10 seconds)';
    try { const p = await photo(rd.ph); read = await act('webReadPhoto', [p.b64, p.mime]); done = null; render(); } catch (e) { m.textContent = 'Couldn\u2019t read it: ' + e.message; } };
  const t = $('#wt2'); if (t) t.onsubmit = ev => { ev.preventDefault(); const x = formObj(t), rows = [], games = [];
    for (let i = 0; x['n' + i] != null; i++) rows.push([x['n' + i]].concat([1, 2, 3, 4, 5, 6, 7].map(k => x[`v${i}_${k}`])));
    for (let i = 0; x['gr' + i] != null; i++) games.push({ round: x['gr' + i], for: x['gf' + i], against: x['ga' + i] });
    const bad = rows.find(r => +r[1] !== +r[2] + +r[3] + +r[4]); if (bad && !confirm(bad[0] + ': played doesn\u2019t equal won + drawn + lost. Save anyway?')) return;
    go(t, 'webSave2s', async () => [rows, games, x.asof], () => { read = null; }); };
}
// games keep their date, opponent and home/away; only the score is changed here
window.FCBX = window.FCBX || {};
window.FCBX.web = { view, wire };
})();
