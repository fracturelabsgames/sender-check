import * as C from './checks.js';
import * as T from './content.js';
const $ = s => document.querySelector(s);
let cur = null; // the run on screen: { items, mail }
let boot = null;

// Status icons. Each level has its own shape as well as its own colour, so they can be told apart without colour.
const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
  good: [['circle', 'f', { cx: 12, cy: 12, r: 10 }], ['path', 's', { d: 'M7.5 12.4l3.1 3.1 6-6.6' }]],
  warn: [['path', 'f', { d: 'M12 2.2c.7 0 1.3.4 1.7 1l9 15.6c.7 1.3-.2 2.9-1.7 2.9H3c-1.5 0-2.4-1.6-1.7-2.9l9-15.6c.4-.6 1-1 1.7-1z' }], ['path', 's', { d: 'M12 9v5.2' }], ['circle', 'd', { cx: 12, cy: 17.6, r: 1.3 }]],
  bad: [['path', 'f', { d: 'M8.3 2h7.4L22 8.3v7.4L15.7 22H8.3L2 15.7V8.3z' }], ['path', 's', { d: 'M8.6 8.6l6.8 6.8M15.4 8.6l-6.8 6.8' }]],
  unknown: [['circle', 'f', { cx: 12, cy: 12, r: 10 }], ['path', 's', { d: 'M9.4 9.4a2.6 2.6 0 1 1 3.9 2.3c-.8.5-1.3 1-1.3 2' }], ['circle', 'd', { cx: 12, cy: 17.2, r: 1.3 }]],
  info: [['circle', 'f', { cx: 12, cy: 12, r: 10 }], ['path', 's', { d: 'M12 11.2v5.6' }], ['circle', 'd', { cx: 12, cy: 7.4, r: 1.3 }]],
};
function icon(level) {
  const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ic'); svg.setAttribute('aria-hidden', 'true');
  for (const [tag, cls, attrs] of ICONS[level] || ICONS.unknown) { const e = document.createElementNS(SVG, tag); e.setAttribute('class', cls); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); }
  return svg;
}
function put(r, id, title, level, text, link) { r.items.set(id, { title, level, text, link }); if (r === cur) render(); }
// A row as shown: a finding the user dismissed for this sender becomes a note. The stored result is not changed.
const WRONG = 'You said this warning is wrong for this sender.';
function seen1(r, id, i) { return r.clear?.has(id) && ['warn', 'bad'].includes(i.level) ? { ...i, level: 'info', text: [].concat(i.text, WRONG), cleared: true } : i; }
const shownItems = r => [...r.items].map(([id, i]) => seen1(r, id, i));
function render() {
  const box = $('#results'); box.replaceChildren();
  for (const [id, raw] of cur.items) {
    const i = seen1(cur, id, raw), li = document.createElement('li'); li.className = i.level + (i.cleared ? ' cleared' : '');
    const b = document.createElement('b'); b.append(icon(i.level), i.title);
    li.append(b);
    for (const t of [].concat(i.text)) { const p = document.createElement('p'); p.textContent = t; li.append(p); }
    if (i.link) { const a = document.createElement('a'); a.href = i.link[1]; a.target = '_blank'; a.rel = 'noreferrer'; a.textContent = i.link[0]; li.append(a); }
    box.append(li);
  }
}
function showVerdict() {
  const v = C.verdict(shownItems(cur)), el = $('#verdict');
  el.hidden = false; el.className = v.level; el.querySelector('h2').replaceChildren(icon(v.level), v.title); el.querySelector('p').textContent = v.text;
  showSafe(v.level); showActions(v.level);
}
// "Mark as safe" button under the results. Marking never hides or skips a check.
function showSafe(level) {
  const m = cur?.mail; $('#safe').hidden = !m; $('#fp').hidden = true; if (!m) return;
  const dom = C.registrable(m.email.split('@').pop().toLowerCase()), free = C.FREEMAIL.has(dom), b = $('#mark'), w = $('#wrong');
  const flagged = ['warn', 'bad'].includes(level), plan = flagged ? C.clearPlan(planItems(), cur.items.get('auth')?.level, m.email) : null;
  // Mark as safe: for emails with nothing serious against them. On a High risk email the only route is "This warning is wrong".
  b.hidden = !m.marked && level === 'bad';
  b.textContent = m.marked ? 'Remove the safe mark from this sender' : 'Mark this sender as safe';
  w.hidden = !flagged; w.disabled = !plan?.ok; $('#unwrong').hidden = !m.clearedOn;
  $('#safe-note').textContent = flagged && !plan.ok ? plan.why
    : m.marked || b.hidden ? ''
    : free ? `Mark as safe remembers this exact address only. ${dom} itself is never trusted, because anyone can open an account there.`
    : `Mark as safe remembers this address and adds ${dom} to your trusted domains. Every email is still checked.`;
}
// Rows as currently shown, so a warning that is already dismissed is not offered again.
const planItems = () => [...cur.items].map(([id, i]) => [id, seen1(cur, id, i)]);
async function undoWrong() {
  const m = cur?.mail; if (!m) return;
  await chrome.storage.local.set(C.removeCleared(await chrome.storage.local.get({ cleared: {} }), m.email));
  if (cur?.mail === m) verifyEmail(m, null);
}
function askWrong() {
  const m = cur?.mail; if (!m) return;
  const plan = C.clearPlan(planItems(), cur.items.get('auth')?.level, m.email); if (!plan.ok) return;
  const fill = (sel, list) => { const ul = $(sel); ul.replaceChildren(); for (const x of list) { const li = document.createElement('li'); li.textContent = x.title; ul.append(li); } };
  $('#fp-clear-head').textContent = `You are saying these warnings about ${C.clearKey(m.email)} are wrong. They will be shown as notes from now on:`;
  fill('#fp-clear', plan.clear);
  $('#fp-keep-head').textContent = plan.keep.length ? 'These stay, because they are about this email and not the sender:' : '';
  fill('#fp-keep', plan.keep);
  $('#fp-ok').checked = false; $('#fp-yes').disabled = true; $('#fp').hidden = false; pendingWrong = { mail: m, ids: plan.clear.map(x => x.id) };
}
let pendingWrong = null;
async function confirmWrong() {
  const p = pendingWrong; pendingWrong = null; $('#fp').hidden = true; if (!p || cur?.mail !== p.mail || !$('#fp-ok').checked) return;
  const plan = C.clearPlan(planItems(), cur.items.get('auth')?.level, p.mail.email); if (!plan.ok) return; // re-checked at the moment of saving
  await chrome.storage.local.set(C.addCleared(await chrome.storage.local.get({ cleared: {} }), p.mail.email, plan.clear.map(x => x.id), new Date().toISOString().slice(0, 10)));
  if (cur?.mail === p.mail) verifyEmail(p.mail, null);
}
// Runs inside the Gmail tab, only after the user has pressed a button in the panel and confirmed.
// It opens the email's own three-dot menu and picks one entry. Gmail's own confirmation box, where it has one,
// is left for the user to click. If anything is not exactly as expected, nothing is clicked.
async function gmailAct(key, email, kind) {
  const CODE = { block: '265', spam: '9', phishing: '30' }[kind], WORD = { block: /^block\b/i, spam: /^report spam$/i, phishing: /^report phishing$/i }[kind];
  const wait = ms => new Promise(f => setTimeout(f, ms)), shown = e => !!e.offsetParent;
  const msg = [...document.querySelectorAll('[data-message-id]')].find(m => m.getAttribute('data-message-id') === key && shown(m));
  if (!CODE || !msg) return { ok: false, why: 'email' };
  const from = [...msg.querySelectorAll('span.gD[email]')].filter(shown).at(-1)?.getAttribute('email') || '';
  if (from.toLowerCase() !== String(email).toLowerCase()) return { ok: false, why: 'email' };
  const btn = [...msg.querySelectorAll('button[aria-label="More message options"], button.Wsq5Cf')].filter(shown)[0];
  if (!btn) return { ok: false, why: 'menu' };
  // A menu drawn inside an email can never be Gmail's own, so anything inside a message is ignored.
  const menus = () => [...document.querySelectorAll('[role="menu"]')].filter(m => shown(m) && !m.closest('[data-message-id], .a3s, .adn'));
  if (menus().length) return { ok: false, why: 'busy' };
  btn.click();
  let menu = null; for (let i = 0; i < 15 && !menu; i++) { await wait(100); menu = menus().at(-1) || null; }
  const close = async () => { if (btn.getAttribute('aria-expanded') === 'true') { btn.click(); await wait(150); } };
  if (!menu || btn.getAttribute('aria-expanded') !== 'true') { await close(); return { ok: false, why: 'menu' }; }
  const items = [...menu.querySelectorAll('[role="menuitem"]')].filter(shown), hits = items.filter(i => i.getAttribute('data-action-type') === CODE);
  const text = (hits[0]?.textContent || '').replace(/\s+/g, ' ').trim(), english = /^en\b/i.test(document.documentElement.lang || '');
  // Exactly one matching entry, in a menu that looks like the full message menu, and in English the words must match too.
  if (hits.length !== 1 || items.length < 6 || english && !WORD.test(text)) { await close(); return { ok: false, why: 'item' }; }
  hits[0].click();
  return { ok: true, picked: text.slice(0, 80) };
}
const MANUAL = { phishing: 'Report phishing', spam: 'Report spam', block: 'Block' };
let pending = null, flash = '';
function showActions(level) {
  const m = cur?.mail, box = $('#act-buttons'); $('#acts').hidden = !m; $('#confirm').hidden = true; pending = null; if (!m) return;
  const plan = C.actionPlan(level, cur.items.get('auth')?.level, m.marked);
  box.replaceChildren(); $('#act-note').textContent = plan.note;
  for (const k of plan.offer) {
    const b = document.createElement('button'); b.textContent = C.ACTIONS[k].label; b.className = k === plan.main ? 'danger' : 'plain';
    b.onclick = () => { pending = { kind: k, mail: m }; $('#confirm-text').textContent = C.ACTIONS[k].ask + plan.extra; $('#confirm-yes').textContent = C.ACTIONS[k].yes; $('#confirm').hidden = false; $('#confirm-no').focus(); };
    box.append(b);
  }
}
async function doAction() {
  const p = pending; pending = null; $('#confirm').hidden = true; if (!p || cur?.mail !== p.mail) return;
  $('#error').textContent = ''; $('#status').textContent = 'Asking Gmail...';
  try {
    const tab = await activeTab();
    if (!inGmail(tab?.url)) throw new Error('Go back to the email in Gmail first, then try again.');
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: gmailAct, args: [p.mail.key, p.mail.email, p.kind] });
    const out = res?.result;
    if (!out?.ok) {
      $('#status').textContent = '';
      $('#error').textContent = out?.why === 'email' ? 'That email is no longer open in Gmail, so nothing was done. Open it and check it again.'
        : out?.why === 'busy' ? 'A Gmail menu is already open, so nothing was done. Close it and try again.'
        : `Could not find that option in Gmail, so nothing was clicked. To do it by hand: in Gmail, click the three dots at the top right of the email, then "${MANUAL[p.kind]}".`;
      return;
    }
    if (p.mail.marked) await chrome.storage.local.set(C.unmarkSafe(await chrome.storage.local.get({ trusted: [], safe: {} }), p.mail.email));
    flash = `Chose "${out.picked}" in Gmail. If Gmail is showing a box asking you to confirm, click its button to finish.`;
    $('#status').textContent = flash; $('#acts').hidden = true; $('#safe').hidden = true;
  } catch (e) { $('#status').textContent = ''; $('#error').textContent = e.message; }
}
async function toggleSafe() {
  const m = cur?.mail; if (!m) return;
  const cfg = await chrome.storage.local.get({ trusted: [], safe: {} });
  await chrome.storage.local.set(m.marked ? C.unmarkSafe(cfg, m.email) : C.markSafe(cfg, m.email, new Date().toISOString().slice(0, 10)));
  if (cur?.mail === m) verifyEmail(m, null);
}
// The only places this extension may contact. Links in emails and the sender's own site are never on this list.
const ALLOWED = new Set(['data.iana.org', 'dns.google', 'www.virustotal.com']);
async function getJson(url, opt = {}) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || u.username || u.password || !ALLOWED.has(u.hostname)) throw new Error('Blocked: not an approved lookup service');
  // No cookies, no referrer, and a redirect is refused: it could lead to a server that is not on the list.
  const r = await fetch(u.href, { ...opt, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000) });
  if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
  return r.json();
}

// Runs inside the Gmail tab.
async function readGmail() {
  const senders = [...document.querySelectorAll('span.gD[email]')].filter(e => e.offsetParent);
  const s = senders.at(-1);
  if (!s) {
    const rows = [...document.querySelectorAll('tr.zA')].filter(e => e.offsetParent).map(e => { const f = [...e.querySelectorAll('span[email]')].at(-1); return f && { email: f.getAttribute('email'), name: f.getAttribute('name') || f.textContent, unread: e.classList.contains('zE') }; });
    return { list: rows.filter(Boolean), hash: location.hash, me: (/([^\s<>()]+@[^\s<>()]+\.[a-z]{2,})\s+-\s+[^-]*$/i.exec(document.title) || [])[1] || null };
  }
  const msg = s.closest('[data-message-id]') || s.closest('.adn');
  const body = msg?.querySelector('.a3s');
  // Text, link addresses and file names only. Nothing is clicked, copied into the page or loaded.
  const quoted = [...(body?.querySelectorAll('.gmail_quote') || [])].filter(q => !q.parentElement.closest('.gmail_quote'));
  let text = body?.innerText || ''; for (const q of quoted) if (q.innerText) text = text.replace(q.innerText, ' ');
  // Links are read from quoted text too: a sender can mark their own content as a quote to hide it.
  const hrefs = [...(body?.querySelectorAll('a[href], area[href]') || [])].slice(0, 400).map(a => ({ href: a.getAttribute('href'), text: (a.innerText || '').slice(0, 300) }));
  const links = hrefs.map(a => { try { return new URL(a.href); } catch { return null; } }).filter(u => u && /^https?:$/.test(u.protocol)).map(u => u.hostname);
  const files = [...(msg?.querySelectorAll('[download_url]') || [])].map(e => (e.getAttribute('download_url').split(':')[1] || '')).concat([...(msg?.querySelectorAll('.aV3') || [])].map(e => e.textContent)).map(f => { try { return decodeURIComponent(f); } catch { return f; } });
  const out = { key: msg?.getAttribute('data-message-id') || location.hash, email: s.getAttribute('email'), name: s.getAttribute('name') || s.textContent, links: [...new Set(links)], hrefs, files, text: text.slice(0, 40000), quoted: quoted.map(q => q.innerText || '').join(' ').slice(0, 40000), thread: document.querySelectorAll('div[role="listitem"]').length, me: (/([^\s<>()]+@[^\s<>()]+\.[a-z]{2,})\s+-\s+[^-]*$/i.exec(document.title) || [])[1] || null, subject: document.querySelector('h2.hP')?.textContent || '', raw: null };
  const id = (msg?.getAttribute('data-message-id') || '').replace('#', '');
  const ik = window.GM_ID_KEY || (window.GLOBALS && window.GLOBALS[9]);
  if (id && ik) try {
    const u = new URL(location.pathname, location.origin);
    u.search = new URLSearchParams({ ik, view: 'om', permmsgid: id });
    const t = await (await fetch(u, { credentials: 'include' })).text();
    const i = t.indexOf('raw_message_text');
    if (i > 0) out.raw = t.slice(t.indexOf('>', i) + 1, i + 120000);
  } catch { /* reported as "could not read" */ }
  return out;
}

async function cached(key, fn) { // remembered until the browser closes
  const c = (await chrome.storage.session.get(key))[key]; if (c) return c;
  const v = await fn(); await chrome.storage.session.set({ [key]: v }); return v;
}
const rdap = domain => cached('rdap:' + domain, () => rdapLookup(domain));
async function rdapLookup(domain) {
  if (!C.validDomain(domain)) throw new Error('not a valid domain name');
  boot ||= getJson('https://data.iana.org/rdap/dns.json').then(C.rdapServices).catch(() => null);
  const map = await boot; if (!map?.size) { boot = null; throw new Error('registry list not available'); }
  const tld = domain.split('.').pop(), base = map.get(tld);
  if (!base) throw new Error('no public registry lookup for .' + tld);
  ALLOWED.add(new URL(base).hostname); // only the one registry this lookup needs
  return C.parseRdap(await getJson(base + 'domain/' + domain));
}
const dns = (n, t) => getJson(`https://dns.google/resolve?name=${encodeURIComponent(n)}&type=${t}`).then(j => ({ exists: j.Status === 0, records: (j.Answer || []).map(a => a.data) }));

function checkName(r, domain, trusted, claimed) {
  const uni = C.toUnicode(domain), refs = [...(claimed ? [claimed] : []), ...trusted, ...(r.mail.own || []), ...r.mail.links];
  const odd = uni !== domain || /[^\x00-\x7f]/.test(domain), hit = C.lookalike(domain, refs);
  if (trusted.map(C.registrable).includes(domain)) return put(r, 'name', 'Domain name', 'good', `${domain} is on the trusted list.`);
  if (claimed && C.registrable(claimed) === domain) return put(r, 'name', 'Domain name', odd ? 'warn' : 'good', `Matches the company website you entered (${domain}).`);
  if (hit && ['characters', 'typo'].includes(hit.kind)) return put(r, 'name', 'Domain name', 'bad', `${uni} is almost identical to ${hit.ref}. This is how impersonators work.`), void (r.items.get('name').typo = true);
  if (odd) return put(r, 'name', 'Domain name', 'bad', `Contains non-English characters: it displays as ${uni} but is really ${new URL('http://' + domain).hostname}.`);
  if (hit?.kind === 'ending') return put(r, 'name', 'Domain name', 'warn', `Same name as ${hit.ref} but a different ending. Check which one the company really uses.`);
  if (hit) return put(r, 'name', 'Domain name', 'warn', `Contains the name of ${hit.ref} but is a different domain.`);
  put(r, 'name', 'Domain name', claimed ? 'warn' : 'good', claimed ? `Different from the company website you entered (${C.registrable(claimed)}).` : 'No odd characters and not a near-copy of a known domain.');
}
// The user's own trusted list plus the domain of the Gmail account itself, unless that is a free address.
// Used only to spot imitations of those names. It never makes a sender count as trusted.
function ownDomains(trusted, me) {
  const d = me ? C.registrable(me.split('@').pop().toLowerCase()) : '';
  return d && /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(d) && !C.FREEMAIL.has(d) && !trusted.map(C.registrable).includes(d) ? [...trusted, d] : trusted;
}
function checkDisplay(r, mail, brands, mine) {
  const hits = C.nameCheck(mail.name, mail.email, brands, mine);
  if (hits.length) put(r, 'display', 'Sender name', T.worst(hits), hits.map(i => i.text));
}
function checkContent(r, domain, trusted) {
  const show = (id, title, list, none) => { if (!list.length) { if (none) put(r, id, title, 'good', none); return; } put(r, id, title, T.worst(list), list.map(i => i.text)); };
  // Quoted text is normally someone else's earlier words. But in a first message nothing should be quoted,
  // so there it is read as well: marking the real content as a quote is a way to hide it.
  const own = (r.mail.text || '').trim(), q = (r.mail.quoted || '').trim(), hidden = q && (!(r.mail.thread > 1) || own.length < 20);
  show('text', 'What the email says', T.scanText(hidden ? own + ' ' + q : own, r.mail.subject, domain), 'No known scam wording. This check only knows common English phrases.');
  show('links', 'Links', T.scanLinks(r.mail.hrefs, domain, trusted), r.mail.hrefs.length ? 'No disguised or hidden links. None were opened.' : null);
  show('files', 'Attachments', T.scanFiles([...r.mail.files, ...T.rawFiles(r.mail.raw)]));
}
function checkAuth(r, domain) {
  if (!r.mail.raw) return put(r, 'auth', 'Email authentication', 'unknown', 'Could not read the original message. In Gmail use the three dots, then "Show original".');
  const t = document.createElement('textarea'); t.innerHTML = r.mail.raw.split('</pre')[0];
  const a = C.parseAuth(t.value);
  if (!a.found) return put(r, 'auth', 'Email authentication', 'unknown', 'Google\'s authentication result was not found in the headers.');
  const s = `SPF ${a.spf}, DKIM ${a.dkim}, DMARC ${a.dmarc}.`;
  if (a.dmarc === 'pass' && a.dmarcFrom && C.registrable(a.dmarcFrom) !== domain) return put(r, 'auth', 'Email authentication', 'warn', s + ` But that result is for ${a.dmarcFrom}, not the sender shown (${domain}).`);
  if (a.dmarc === 'fail' || a.dkim === 'fail' && a.spf !== 'pass') put(r, 'auth', 'Email authentication', 'bad', s + ' The sender address may be forged.');
  else if (a.dmarc === 'pass') put(r, 'auth', 'Email authentication', 'good', s + ` ${C.FREEMAIL.has(domain) ? `It really came from a ${domain} account, but anyone can open one.` : `It really came from ${domain}. Scammers can pass this too, on domains they own.`}`);
  else put(r, 'auth', 'Email authentication', 'warn', s + ' Not fully protected against forgery.');
  if (a.replyTo && C.registrable(a.replyTo) !== domain) put(r, 'reply', 'Reply address', 'warn', `Replies go to a different domain: ${a.replyTo}.`);
}
async function checkAge(r, domain, vtInfo) {
  let w = null, why = '';
  try { w = await rdap(domain); } catch (e) { why = e.message; }
  if (!w?.created) { const v = await vtInfo; if (v?.creation_date) w = { created: new Date(v.creation_date * 1000).toISOString(), registrar: v.registrar }; }
  const link = ['Open who.is', 'https://who.is/whois/' + domain];
  if (!w?.created) return put(r, 'age', 'Domain history', 'unknown', `No registration date available${why ? ' (' + why + ')' : ''}.`, link);
  const d = C.ageDays(w.created);
  const txt = `Registered ${w.created.slice(0, 10)} (${C.ageText(d)} ago)${w.registrar ? ' via ' + w.registrar : ''}${w.expires ? ', renews ' + w.expires.slice(0, 10) : ''}. Owner: ${w.registrant || 'hidden, which is normal'}.`;
  put(r, 'age', 'Domain history', d < 90 ? 'bad' : d < 365 ? 'warn' : 'good', txt, link);
  const n = r.items.get('name'); // an old domain one letter from a brand is usually just another company
  if (d > 1825 && n?.typo) put(r, 'name', n.title, 'warn', n.text.replace('This is how impersonators work.', 'It is over 5 years old, so it may simply be another company.'));
  if (d < 1095) for (const b of C.baseCandidates(domain)) { // is there an older "parent" domain?
    const o = await rdap(b).catch(() => null);
    if (o?.created && C.ageDays(o.created) > d + 180) { put(r, 'parent', 'Possible main domain', 'warn', `${b} is older (${C.ageText(C.ageDays(o.created))}). ${domain} may be a spare domain for cold email, or someone imitating ${b}.`); break; }
  }
}
async function checkSetup(r, domain) {
  try {
    const [a, mx, dm] = await Promise.all([dns(domain, 'A'), dns(domain, 'MX'), dns('_dmarc.' + domain, 'TXT')]);
    const miss = [!mx.records.length && 'cannot receive email', !a.records.length && 'has no website', !dm.records.some(x => /v=DMARC1/i.test(x)) && 'has no DMARC policy'].filter(Boolean);
    put(r, 'dns', 'Domain setup', miss.length ? 'warn' : 'good', miss.length ? `This domain ${miss.join(', ')}.` : 'Has a website address, working mail servers and a DMARC policy.');
  } catch { put(r, 'dns', 'Domain setup', 'unknown', 'DNS lookup failed.'); }
}
async function checkVt(r, domain, vtP) {
  const link = ['Open VirusTotal', 'https://www.virustotal.com/gui/domain/' + domain];
  try {
    const v = await vtP;
    if (!v) return put(r, 'vt', 'VirusTotal', 'unknown', 'Add your free API key in Settings to run this automatically.', link);
    const s = v.last_analysis_stats || {}, m = s.malicious || 0, u = s.suspicious || 0;
    put(r, 'vt', 'VirusTotal', m > 1 ? 'bad' : m + u ? 'warn' : 'good', m + u ? `${m} malicious and ${u} suspicious ratings.` : 'No security vendor flags it. New scam domains are often clean too.', link);
  } catch (e) { put(r, 'vt', 'VirusTotal', 'unknown', e.status === 401 ? 'Your API key was rejected.' : e.status === 429 ? 'Daily or per-minute limit reached. Try again shortly.' : e.status === 404 ? 'VirusTotal has never seen this domain.' : 'Lookup failed.', link); }
}
function setupLinkedIn(r, domain) {
  const co = C.FREEMAIL.has(domain) ? '' : ' ' + C.label(domain);
  $('#li').hidden = false;
  $('#li-person').href = 'https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(r.mail.name);
  $('#li-company').href = 'https://www.linkedin.com/search/results/all/?keywords=' + encodeURIComponent(r.mail.name + co);
  const upd = () => {
    const v = n => $('#li [name=' + n + ']').value, f = v('found'), j = v('joined'), c = v('conn'), k = v('ver');
    if (!f) { put(r, 'li', 'LinkedIn', 'unknown', 'Open the search below and fill in what you see.'); return showVerdict(); }
    if (f === 'no') put(r, 'li', 'LinkedIn', 'warn', 'No matching profile found.');
    else {
      const flags = [f === 'other' && 'the profile shows a different company', j === 'new' && 'the account is under 6 months old', c === 'few' && 'it has under 100 connections', k === 'no' && 'it is not verified'].filter(Boolean);
      const serious = j === 'new' && c === 'few' || f === 'other';
      put(r, 'li', 'LinkedIn', serious ? 'bad' : flags.length && !(flags.length === 1 && k === 'no') ? 'warn' : 'good', flags.length ? 'Profile found, but ' + flags.join(', ') + '.' : 'Matching profile with nothing unusual.');
    }
    showVerdict();
  };
  $('#li').onchange = upd; $('#li').reset(); upd();
}

const vtLookup = (domain, key) => cached('vt:' + domain, async () => { if (!C.validDomain(domain)) throw new Error('not a valid domain name'); const a = (await getJson('https://www.virustotal.com/api/v3/domains/' + domain, { headers: { 'x-apikey': key } })).data.attributes; return { last_analysis_stats: a.last_analysis_stats, creation_date: a.creation_date, registrar: a.registrar }; });

async function verifyEmail(mail, claimed) {
  const r = cur = { items: new Map(), mail };
  const domain = C.registrable(mail.email.split('@').pop().toLowerCase());
  $('#list').hidden = true; $('#email').hidden = false; $('#verdict').hidden = true; $('#li').hidden = true; $('#more').hidden = C.FREEMAIL.has(domain);
  $('#who').textContent = `${mail.name} <${mail.email}>`; render(); $('#status').textContent = 'Checking this sender...';
  const cfg = await chrome.storage.local.get({ vtKey: '', trusted: [], safe: {}, cleared: {} });
  const mine = ownDomains(cfg.trusted, mail.me); mail.own = mine; mail.marked = !!cfg.safe[mail.email.toLowerCase()]; $('#safe').hidden = true; $('#acts').hidden = true;
  checkDisplay(r, mail, [...C.DEFAULT_TRUSTED, ...mine], mine);
  checkContent(r, domain, mine);
  checkAuth(r, domain);
  const note = C.safeNote(mail.email, cfg.safe, r.items.get('auth')?.level), known = note?.exact && note.level === 'info';
  if (note) { r.items = new Map([['safe', { title: 'Marked safe by you', level: note.level, text: note.text }], ...r.items]); render(); }
  const gone = C.clearedNote(mail.email, cfg.cleared, r.items.get('auth')?.level); mail.clearedOn = gone ? true : false;
  if (gone) { r.clear = new Set(gone.ids); r.items = new Map([['cleared', { title: 'Warnings dismissed by you', level: gone.level, text: gone.text }], ...r.items]); render(); }
  if (!C.validDomain(domain)) put(r, 'name', 'Domain name', 'bad', 'The sender address does not contain a valid domain name. Nothing was looked up for it.');
  else if (C.FREEMAIL.has(domain)) put(r, 'free', 'Free email address', known ? 'info' : 'warn', known ? `Sent from a free ${domain} address that you marked as safe.` : `Sent from ${domain}, so there is no company domain to check. Anyone can open an account under any name.`);
  else {
    checkName(r, domain, [...C.DEFAULT_TRUSTED, ...cfg.trusted], claimed);
    const vtP = cfg.vtKey ? vtLookup(domain, cfg.vtKey) : Promise.resolve(null);
    vtP.catch(() => {});
    await Promise.all([checkAge(r, domain, vtP.catch(() => null)), checkSetup(r, domain), checkVt(r, domain, vtP)]);
  }
  if (r !== cur) return; // the user has moved on to another email
  setupLinkedIn(r, domain); showVerdict(); $('#status').textContent = '';
}

async function scanList(list, tabId, me) {
  const r = cur = { items: new Map(), mail: null };
  $('#email').hidden = true; $('#list').hidden = false;
  const cfg = await chrome.storage.local.get({ trusted: [], safe: {}, cleared: {} }), mine = ownDomains(cfg.trusted, me), trusted = [...C.DEFAULT_TRUSTED, ...cfg.trusted], own = new Set(trusted.map(C.registrable));
  const by = new Map();
  for (const x of list) { const e = x.email.toLowerCase(); if (!by.has(e)) by.set(e, { ...x, domain: C.registrable(e.split('@').pop()) }); }
  const all = [...by.values()]; let done = 0;
  $('#status').textContent = `Checking ${all.length} senders in this list...`; $('#senders').replaceChildren();
  const rank = { bad: 0, warn: 1, unknown: 2, info: 3, good: 4 };
  const one = async s => {
    const fake = C.nameCheck(s.name, s.email, [...trusted, ...mine], mine)[0];
    if (!C.validDomain(s.domain)) Object.assign(s, { level: 'bad', why: 'The address does not contain a valid domain name' });
    else if (fake) Object.assign(s, { level: fake.level, why: fake.text });
    else if (own.has(s.domain)) Object.assign(s, { level: 'good', why: 'Known company. Open it to check the address is not forged' });
    else if (C.FREEMAIL.has(s.domain)) Object.assign(s, { level: 'info', why: cfg.safe[s.email.toLowerCase()] ? 'Personal address you marked as safe. Open it to check it is not forged' : 'Personal email address' });
    else {
      const t = { items: new Map(), mail: { links: [], own: mine } }; checkName(t, s.domain, trusted, null);
      const n = t.items.get('name'); let age = null;
      try { const w = await rdap(s.domain); if (w.created) age = C.ageDays(w.created); } catch { /* shown as unknown */ }
      const a = age === null ? 'unknown' : age < 90 ? 'bad' : age < 365 ? 'warn' : 'good';
      if (n.level !== 'good' && !(n.typo && age > 1825)) Object.assign(s, { level: n.level === 'bad' || a === 'bad' ? 'bad' : 'warn', why: n.text });
      else Object.assign(s, { level: a, why: age === null ? 'Domain age not available' : `Domain is ${C.ageText(age)} old` });
    }
    if (['warn', 'bad'].includes(s.level) && cfg.cleared[C.clearKey(s.email)] && C.validDomain(s.domain)) Object.assign(s, { level: 'info', why: 'You said the warnings about this sender are wrong. Open it for the full check' });
    done++; if (r === cur) $('#status').textContent = `Checked ${done} of ${all.length} senders...`;
  };
  const q = [...all]; await Promise.all(Array.from({ length: 4 }, async () => { while (q.length && r === cur) await one(q.shift()); }));
  if (r !== cur) return;
  const flagged = all.filter(s => ['bad', 'warn'].includes(s.level)).length;
  $('#status').textContent = all.length ? `${all.length} senders in this list, ${flagged} worth a look. Open one for the full check.` : 'No senders to check on this page.';
  for (const s of all.sort((a, b) => rank[a.level] - rank[b.level])) {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), e = document.createElement('span'), w = document.createElement('span');
    li.className = s.level; b.className = 'row'; n.append(icon(s.level), s.name); e.textContent = s.email; w.textContent = s.why; b.append(n, e, w); li.append(b); $('#senders').append(li);
    b.onclick = () => chrome.scripting.executeScript({ target: { tabId }, args: [s.email], func: m => [...document.querySelectorAll('tr.zA')].find(x => x.offsetParent && [...x.querySelectorAll('span[email]')].some(y => y.getAttribute('email').toLowerCase() === m.toLowerCase()))?.click() });
  }
}

const want = Number(new URLSearchParams(location.search).get('tab')); // used by the automated tests
const activeTab = async () => want ? chrome.tabs.get(want) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
const inGmail = u => !!u?.startsWith('https://mail.google.com/');
const isEmail = u => /[/#][A-Za-z0-9]{16,}$/.test(u || ''); // judged from the address alone, without reading the page
let mode = 'manual', tick = 0, seen = null;

// Shows what a click would do. Reads nothing from the page and contacts no one.
function idle(tab) {
  tick++; cur = null; seen = tab?.url || null; $('#error').textContent = '';
  $('#email').hidden = true; $('#list').hidden = true; $('#offer').hidden = true;
  const b = $('#check'), ok = inGmail(tab?.url), mail = isEmail(tab?.url);
  b.disabled = !ok; b.textContent = mail || !ok ? 'Check this email' : 'Scan senders in this list';
  const said = flash; flash = '';
  $('#status').textContent = (said ? said + ' ' : '') + (!ok ? 'Open an email in Gmail to check its sender.' : mail ? 'Ready. Nothing is read until you click.' : 'Ready. Open an email, or scan the senders on this page.');
}
async function check(asked) {
  const t = ++tick, b = $('#check'); $('#error').textContent = ''; $('#offer').hidden = true;
  try {
    const tab = await activeTab();
    if (!inGmail(tab?.url)) return idle(tab);
    const opening = isEmail(tab.url); let p = null; seen = tab.url; b.disabled = true; $('#status').textContent = 'Reading the page...';
    for (let i = 0; i < 12; i++) { // Gmail fills the page in a moment after the address changes
      const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: readGmail });
      if (t !== tick) return;
      p = res?.result;
      if (p?.email ? opening && (p.key !== last?.key || tab.url === last?.url) || i > 3 : p?.list?.length && !opening) break;
      await new Promise(f => setTimeout(f, 400));
      if (t !== tick) return;
    }
    if (p?.email) { last = { key: p.key, url: tab.url }; await verifyEmail(p, null); if (asked && t === tick) await maybeOffer(); }
    else if (opening) { $('#status').textContent = ''; $('#error').textContent = 'Could not read this email. Try again.'; }
    else if (asked) await scanList(p?.list || [], tab.id, p?.me); // lists are only ever scanned on request
  } catch (e) { if (t === tick) { $('#status').textContent = ''; $('#error').textContent = e.message; } }
  if (t === tick) { b.disabled = false; if (cur) b.textContent = cur.mail ? 'Check again' : 'Scan again'; }
}
let last = null; // the email checked most recently, so a page that has not refreshed yet is not mistaken for the new one

// After a few checks the user asked for, offer automatic mode once.
async function maybeOffer() {
  const c = await chrome.storage.local.get({ checks: 0, offered: false }), n = c.checks + 1;
  await chrome.storage.local.set({ checks: n });
  if (mode === 'manual' && !c.offered && n >= 5) $('#offer').hidden = false;
}
async function setMode(m) {
  mode = m; await chrome.storage.local.set({ mode: m, offered: true }); showMode();
  if (m === 'auto' && !cur) follow();
}
function showMode() {
  document.querySelector(`[name=mode][value=${mode}]`).checked = true;
  $('#mode-note').textContent = mode === 'auto' ? 'Checks each email you open. Inbox lists are only scanned when you click.' : 'Only checks when you click.';
}
// The user moved to another tab or another email.
async function follow() {
  const tab = await activeTab();
  if (!inGmail(tab?.url)) { if (!cur) idle(tab); return; } // leave results up while the user is on LinkedIn or VirusTotal
  if (tab.url === seen && (cur || mode === 'manual')) return;
  idle(tab);
  if (mode === 'auto' && isEmail(tab.url)) check(false);
}
$('#check').onclick = () => check(true);
$('#mark').onclick = toggleSafe;
$('#wrong').onclick = askWrong;
$('#unwrong').onclick = undoWrong;
$('#fp-ok').onchange = e => { $('#fp-yes').disabled = !e.target.checked; };
$('#fp-yes').onclick = confirmWrong;
$('#fp-no').onclick = () => { pendingWrong = null; $('#fp').hidden = true; };
$('#confirm-yes').onclick = doAction;
$('#confirm-no').onclick = () => { pending = null; $('#confirm').hidden = true; };
$('#settings').onclick = () => chrome.runtime.openOptionsPage();
$('#modes').onchange = e => setMode(e.target.value);
$('#yes').onclick = () => { $('#offer').hidden = true; setMode('auto'); };
$('#no').onclick = () => { $('#offer').hidden = true; chrome.storage.local.set({ offered: true }); };
$('#compare').onsubmit = e => {
  e.preventDefault(); const v = $('#claimed').value.trim(); if (!v || !cur?.mail) return;
  try { verifyEmail(cur.mail, new URL(/^https?:/.test(v) ? v : 'https://' + v).hostname); } catch { $('#error').textContent = 'That is not a valid website address.'; }
};
let timer; const soon = () => { clearTimeout(timer); timer = setTimeout(follow, 250); };
chrome.tabs.onUpdated.addListener(async (id, c) => { if (c.url && id === (await activeTab())?.id) soon(); });
chrome.tabs.onActivated.addListener(soon);
mode = (await chrome.storage.local.get({ mode: 'manual' })).mode; showMode();
idle(await activeTab()); if (mode === 'auto') { seen = null; follow(); }
