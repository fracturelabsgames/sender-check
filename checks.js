// Pure logic: no browser or network calls, so it can be unit-tested in Node (npm test).
import { PSL } from './psl.js';
export const DEFAULT_TRUSTED = ['google.com','microsoft.com','apple.com','amazon.com','paypal.com','stripe.com','docusign.com','docusign.net','linkedin.com','meta.com','facebook.com','github.com','dropbox.com','adobe.com','wise.com','revolut.com','binance.com','coinbase.com','epicgames.com','unity.com','steampowered.com','sony.com','nintendo.com','ea.com','ubisoft.com','tencent.com','netease.com','bytedance.com','openai.com','anthropic.com','nvidia.com','calendly.com','hubspot.com'];
export const FREEMAIL = new Set(['gmail.com','googlemail.com','outlook.com','hotmail.com','live.com','yahoo.com','icloud.com','me.com','aol.com','proton.me','protonmail.com','gmx.com','gmx.net','mail.com','mail.ru','yandex.com','yandex.ru','qq.com','163.com','126.com','zoho.com','naver.com']);
const RULES = new Set(PSL.split(' '));
const PRE = ['get','try','look','meet','go','join','use','hello','hi','the','my','team','with','from','ask','reach','contact','mail','visit','teams'];
const SUF = ['hq','app','team','mail','group','capital','online','official','support','partners','global','inc','llc','ltd','io','ai','co','hub','now'];

const ascii = h => { h = String(h || '').trim().toLowerCase().replace(/\.$/, ''); if (/^[a-z0-9.-]*$/.test(h)) return h; try { return new URL('http://' + h).hostname; } catch { return h; } };
// The part of a host name someone actually registered, by the Public Suffix List:
// mail.firm.co.ae -> firm.co.ae, a.b.example.com -> example.com.
export function registrable(host) {
  const p = ascii(host).split('.'), n = p.length; let ps = 1;
  for (let i = 0; i < n; i++) {
    const s = p.slice(i).join('.');
    if (RULES.has('!' + s)) { ps = n - i - 1; break; }
    if (RULES.has(s) || i + 1 < n && RULES.has('*.' + p.slice(i + 1).join('.'))) { ps = n - i; break; }
  }
  return p.slice(-Math.min(n, ps + 1)).join('.');
}
export const isSuffix = h => { const a = ascii(h); return RULES.has(a) || !a.includes('.'); };
export const label = d => registrable(d).split('.')[0];

export function punyDecode(s) {
  const base = 36, out = []; let n = 128, i = 0, bias = 72;
  const d = s.lastIndexOf('-');
  for (let j = 0; j < Math.max(d, 0); j++) out.push(s.charCodeAt(j));
  for (let ix = d > 0 ? d + 1 : 0; ix < s.length;) {
    const old = i;
    for (let w = 1, k = base; ; k += base) {
      if (ix >= s.length) return s;
      const c = s.charCodeAt(ix++), dg = c - 48 < 10 && c >= 48 ? c - 22 : c >= 97 && c <= 122 ? c - 97 : base;
      if (dg >= base) return s;
      i += dg * w;
      const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
      if (dg < t) break;
      w *= base - t;
    }
    const len = out.length + 1; let dl = old === 0 ? Math.floor((i - old) / 700) : (i - old) >> 1, k = 0;
    dl += Math.floor(dl / len);
    for (; dl > 455; k += base) dl = Math.floor(dl / 35);
    bias = k + Math.floor(36 * dl / (dl + 38));
    n += Math.floor(i / len); i %= len;
    if (n > 0x10ffff) return s;
    out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
}
export const toUnicode = d => d.split('.').map(x => x.startsWith('xn--') ? punyDecode(x.slice(4)) : x).join('.');

const CONF = { 'а':'a','е':'e','о':'o','р':'p','с':'c','у':'y','х':'x','і':'i','ј':'j','ѕ':'s','ԁ':'d','ԛ':'q','ԝ':'w','к':'k','м':'m','т':'t','н':'h','в':'b','ӏ':'l','α':'a','ο':'o','ν':'v','ρ':'p','τ':'t','ι':'i','κ':'k','ı':'i','ł':'l','ø':'o','đ':'d','ß':'b','ɡ':'g' };
export function skeleton(s) {
  return [...toUnicode(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')].map(c => CONF[c] || c).join('')
    .replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/0/g, 'o').replace(/[1i|]/g, 'l').replace(/5/g, 's').replace(/-/g, '');
}
export function distance(a, b) { // Damerau-Levenshtein (adjacent swaps count as one)
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1;
    m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) m[i][j] = Math.min(m[i][j], m[i - 2][j - 2] + 1);
  }
  return m[a.length][b.length];
}
// Which reference domain, if any, is this one imitating?
export function lookalike(domain, refs) {
  const d = registrable(domain), dl = label(d);
  const list = [...new Set(refs.map(registrable))].filter(r => r.includes('.') && r !== d);
  for (const r of list) {
    const rl = label(r);
    if (rl.length < 4) continue;
    if (dl === rl) return { ref: r, kind: 'ending' };
    if (skeleton(dl) === skeleton(rl)) return { ref: r, kind: 'characters' };
    const n = distance(toUnicode(dl), rl);
    if (n === 1 && rl.length >= 5 || n === 2 && rl.length >= 9) return { ref: r, kind: 'typo' };
  }
  for (const r of list) {
    const rl = label(r);
    if (rl.length >= 5 && (dl.includes(rl) || skeleton(dl).includes(skeleton(rl)))) return { ref: r, kind: 'contains' };
  }
  return null;
}
// lookdivocate.com -> divocate.com, acme-hq.com -> acme.com
export function baseCandidates(domain) {
  const d = registrable(domain), l = label(d), tld = d.slice(l.length), out = new Set();
  const add = x => { x = x.replace(/^-|-$/g, ''); if (x.length >= 4) { out.add(x + tld); out.add(x + '.com'); } };
  for (const p of PRE) if (l.startsWith(p)) add(l.slice(p.length));
  for (const s of SUF) if (l.endsWith(s)) add(l.slice(0, -s.length));
  out.delete(d);
  return [...out].slice(0, 4);
}
export function parseHeaders(raw) {
  const head = raw.replace(/\r\n/g, '\n').replace(/^\s+/, '').split(/\n\n/)[0].replace(/\n[ \t]+/g, ' ');
  return head.split('\n').map(l => { const i = l.indexOf(':'); return [l.slice(0, i).toLowerCase(), l.slice(i + 1).trim()]; });
}
const addrDomain = v => { const m = /@([^\s>,;"]+)/.exec((/<([^>]*)>/.exec(v || '') || [])[0] || v || ''); return m ? m[1].toLowerCase() : null; };
export function parseAuth(raw) {
  const h = parseHeaders(raw), get = n => (h.find(x => x[0] === n) || [])[1];
  // Only the topmost header, and only if Google wrote it. Lower ones can be forged by the sender.
  const ar = get('authentication-results');
  const ok = !!ar && /^mx\.google\.com\s*;/i.test(ar);
  const res = { spf: [], dkim: [], dmarc: [] }; let dmarcFrom = null;
  if (ok) {
    // Parts of this header are chosen by the sender (the envelope address, the DKIM signer), so a result
    // only counts when it opens a clause. Quoted strings and (comments) are removed first.
    let s = ar.replace(/"(?:[^"\\]|\\.)*"/g, '""');
    for (let p = null; p !== s;) { p = s; s = s.replace(/\([^()]*\)/g, ' '); }
    for (const c of s.split(';').slice(1)) {
      const m = /^\s*(spf|dkim|dmarc)\s*=\s*(\w+)/i.exec(c); if (!m) continue;
      const k = m[1].toLowerCase(); res[k].push(m[2].toLowerCase());
      if (k === 'dmarc') dmarcFrom = (/\bheader\.from=([a-z0-9.-]+)/i.exec(c) || [])[1]?.toLowerCase() || dmarcFrom;
    }
  }
  // One answer is expected for SPF and DMARC. If there are several and they disagree, believe the worst.
  const one = a => !a.length ? 'missing' : a.every(x => x === a[0]) ? a[0] : a.includes('fail') ? 'fail' : a.find(x => x !== 'pass');
  const any = a => !a.length ? 'missing' : a.includes('pass') ? 'pass' : a[0]; // several DKIM signatures are normal
  return { found: ok, spf: ok ? one(res.spf) : null, dkim: ok ? any(res.dkim) : null, dmarc: ok ? one(res.dmarc) : null, dmarcFrom, replyTo: addrDomain(get('reply-to')), from: addrDomain(get('from')) };
}

// Does the name shown next to the address claim to be someone the address is not?
const ROLE = /\b(support|security|secure|team|billing|service|services|accounts?|help|helpdesk|admin|administrator|notifications?|alerts?|payments?|verification|customer|care|desk|cent(er|re)|recovery|compliance|legal|payroll|hr|noreply|no-reply)\b/i;
const COMMON = new Set(['unity', 'wise', 'meta', 'apple', 'stripe']); // brand names that are also everyday words
const HIDDEN = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad]/g;
export function nameCheck(name, email, brands = [], own = []) {
  const addr = String(email || '').trim().toLowerCase(), at = addr.lastIndexOf('@'), local = addr.slice(0, at), dom = registrable(addr.slice(at + 1)), dl = label(dom);
  const raw = String(name || '').normalize('NFKC').replace(HIDDEN, '').trim(), low = raw.toLowerCase(), out = [], free = FREEMAIL.has(dom);
  const add = (level, text) => out.push({ level, text });
  const em = /[\w.+-]+@((?:[a-z0-9-]+\.)+[a-z]{2,})/i.exec(low);
  if (em && em[0] !== addr && (registrable(em[1]) !== dom || free)) add('bad', `The name shows ${em[0]}, but the real address is ${addr}.`);
  else if (!em) {
    const dm = /(?:^|[^a-z0-9.-])((?:[a-z0-9-]+\.)*[a-z0-9-]{4,}\.[a-z]{2,})(?![a-z0-9-])/i.exec(low);
    if (dm && RULES.has(dm[1].split('.').pop()) && registrable(dm[1]) !== dom) add('bad', `The name shows ${dm[1]}, but the address is at ${dom}.`);
  }
  const words = skeleton(low).split(/[^a-z0-9]+/).filter(Boolean), squash = words.join(''), odd = /[^\x00-\x7f]/.test(raw);
  const hit = (b, loose) => { const k = skeleton(label(b)); return k.length >= 4 && (words.includes(k) || squash === k || (loose || k.length >= 6) && squash.includes(k)); };
  const mine = [...new Set(own.map(registrable))].filter(b => b.includes('.') && label(b).length >= 5);
  const all = [...new Set(brands.map(registrable))].filter(b => b.includes('.'));
  const b = mine.find(x => hit(x, true)) || all.find(x => hit(x, false));
  if (b && b !== dom && !dl.includes(label(b)) && !out.length) {
    const only = squash === skeleton(label(b)), common = COMMON.has(label(b)), strong = mine.includes(b) || only || odd || ROLE.test(low) || free && !common;
    if (strong || !common) add(strong ? 'bad' : 'warn', `The name says "${raw}", but the address is at ${dom}, not ${b}.${free ? ' Anyone can open a free account under any name.' : ''}`);
  }
  if (!out.length && free) {
    const lw = skeleton(local).split(/[^a-z0-9]+/).filter(Boolean), lb = all.find(x => { const k = skeleton(label(x)); return k.length >= 5 && lw.some(w => w === k || k.length >= 6 && w.includes(k)); });
    if (lb) add('warn', `The address uses the name of ${lb} but is a free ${dom} account.`);
  }
  return out;
}
// "Mark as safe". The exact address is always remembered. A company domain is also added to the trusted
// list; a free-mail domain (gmail.com and the like) never is, because anyone can open an account there.
const addrOk = e => /^[^\s@<>]+@[a-z0-9.-]+\.[a-z0-9-]+$/.test(e);
export function markSafe(cfg, email, day) {
  const e = String(email || '').trim().toLowerCase(), safe = { ...(cfg.safe || {}) }, trusted = [...(cfg.trusted || [])];
  if (!addrOk(e)) return { safe, trusted };
  const d = registrable(e.split('@').pop());
  const add = !FREEMAIL.has(d) && !isSuffix(d) && ![...DEFAULT_TRUSTED, ...trusted].map(registrable).includes(d);
  if (add) trusted.push(d);
  safe[e] = { on: day, domain: add ? d : null };
  return { safe, trusted };
}
export function unmarkSafe(cfg, email) {
  const e = String(email || '').trim().toLowerCase(), safe = { ...(cfg.safe || {}) }, was = safe[e]; let trusted = [...(cfg.trusted || [])];
  delete safe[e];
  if (was?.domain) { // the domain was added by marking: keep it only while another marked address still uses it
    const other = Object.keys(safe).find(k => registrable(k.split('@').pop()) === was.domain);
    if (other) safe[other] = { ...safe[other], domain: was.domain }; else trusted = trusted.filter(t => registrable(t) !== was.domain);
  }
  return { safe, trusted };
}
// What to say about a sender the user marked earlier. authLevel is the level of this email's authentication check:
// a safe mark only counts when the email is proven to come from that address.
export function safeNote(email, safe, authLevel) {
  const e = String(email || '').trim().toLowerCase(), d = registrable(e.split('@').pop()), exact = (safe || {})[e];
  const other = exact || FREEMAIL.has(d) ? null : Object.keys(safe || {}).find(k => registrable(k.split('@').pop()) === d);
  if (!exact && !other) return null;
  const base = exact ? `You previously marked this sender as safe (${exact.on}).` : `You previously marked ${other} as safe (${safe[other].on}). This is a different address at the same company.`;
  if (authLevel === 'good') return { exact: !!exact, level: 'info', text: base + ' The checks below still run on every email.' };
  if (authLevel === 'bad') return { exact: !!exact, level: 'bad', text: base + ' But this email failed authentication, so it may be a forgery using their address.' };
  return { exact: !!exact, level: authLevel === 'unknown' ? 'unknown' : 'warn', text: base + ' But this email could not be confirmed as really coming from them. Read the results below before trusting it.' };
}
// Block / report buttons. Pure decision logic: which actions to offer for this email, and what to ask first.
// authLevel 'bad' means the address is probably forged, so blocking it would block the real owner instead.
export const ACTIONS = {
  phishing: { label: 'Report phishing', yes: 'Yes, report phishing', ask: 'Report this email to Google as phishing? Use this when an email pretends to be someone else or tries to steal passwords or money. Gmail will ask you to confirm.' },
  spam: { label: 'Report spam', yes: 'Yes, report spam', ask: 'Report this email as spam? Use this for junk you never asked for. Gmail moves it to your Spam folder.' },
  block: { label: 'Block sender', yes: 'Yes, block', ask: 'Block this sender? Future emails from this address go straight to Spam. Gmail will ask you to confirm.' },
};
export function actionPlan(verdictLevel, authLevel, marked) {
  const forged = authLevel === 'bad', offer = forged ? ['phishing', 'spam'] : verdictLevel === 'bad' ? ['phishing', 'spam', 'block'] : ['spam', 'block', 'phishing'];
  return { offer, main: verdictLevel === 'bad' || forged ? 'phishing' : null,
    note: forged ? 'Blocking is not offered: this address looks forged, so blocking it would block the real owner, not the scammer.' : '',
    extra: marked ? ' You marked this sender as safe earlier. Continuing removes that mark.' : '' };
}
// "This warning is wrong". Only findings about WHO the sender is can be dismissed, and only for a sender whose
// email is proven to come from that address. Findings about what an email contains are judged on every email.
export const IDENTITY = ['display', 'name', 'age', 'dns', 'parent', 'free'];
export const clearKey = email => { const e = String(email || '').trim().toLowerCase(), d = registrable(e.split('@').pop()); return FREEMAIL.has(d) ? e : d; };
// items: [[id, { level, title }]] as checked, before any dismissal is applied.
export function clearPlan(items, authLevel, email) {
  const get = id => (items.find(x => x[0] === id) || [])[1], flagged = items.filter(x => ['warn', 'bad'].includes(x[1].level) && x[0] !== 'cleared' && x[0] !== 'safe');
  const d = registrable(String(email || '').toLowerCase().split('@').pop());
  if (authLevel === 'bad') return { ok: false, why: 'This email failed authentication, so the address may be forged. That cannot be dismissed.' };
  if (authLevel !== 'good') return { ok: false, why: 'This email could not be confirmed as really coming from this address, so its warnings cannot be dismissed.' };
  if (get('name')?.level === 'bad') return { ok: false, why: 'The domain is a near-copy of a trusted one or is not a normal domain name. That cannot be dismissed.' };
  if (get('display')?.level === 'bad' && FREEMAIL.has(d)) return { ok: false, why: 'The name claims to be a company but the address is a free account. That cannot be dismissed.' };
  const clear = flagged.filter(x => IDENTITY.includes(x[0])).map(x => ({ id: x[0], title: x[1].title })), keep = flagged.filter(x => !IDENTITY.includes(x[0])).map(x => ({ id: x[0], title: x[1].title }));
  if (!clear.length) return { ok: false, keep, why: 'The warnings on this email are about what it contains, not who sent it. Those are checked fresh on every email and cannot be dismissed.' };
  return { ok: true, clear, keep };
}
export function addCleared(cfg, email, ids, day) {
  const cleared = { ...(cfg.cleared || {}) }, k = clearKey(email), ok = ids.filter(i => IDENTITY.includes(i));
  if (k && ok.length) cleared[k] = { on: day, ids: [...new Set([...(cleared[k]?.ids || []), ...ok])], by: String(email).trim().toLowerCase() };
  return { cleared };
}
export function removeCleared(cfg, email) { const cleared = { ...(cfg.cleared || {}) }; delete cleared[clearKey(email)]; return { cleared }; }
// What a stored dismissal does to this email: which rows to soften, and the note to show at the top.
export function clearedNote(email, cleared, authLevel) {
  const e = (cleared || {})[clearKey(email)]; if (!e) return null;
  const base = `You told Sender Check the warnings about this sender were wrong (${e.on}).`;
  if (authLevel === 'good') return { ids: e.ids.filter(i => IDENTITY.includes(i)), level: 'info', text: base + ' Those rows are shown as notes. Everything about the content of this email is still checked.' };
  return { ids: [], level: authLevel === 'bad' ? 'bad' : authLevel === 'unknown' ? 'unknown' : 'warn', text: base + (authLevel === 'bad' ? ' But this email failed authentication, so it may be a forgery. All warnings are shown again.' : ' But this email could not be confirmed as really coming from them, so all warnings are shown again.') };
}
// A sender domain must look like a real host name before it is put into any lookup address.
export const validDomain = d => typeof d === 'string' && d.length <= 253 && /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(d) && /[a-z]/.test(d.split('.').pop()) && !/^-|-$/.test(d.split('.').pop());
// Reads IANA's list of domain registries defensively: the list decides which servers the extension may contact,
// so anything that is not a plain https address of a named host is dropped. Returns Map(ending -> registry address).
export function rdapServices(table) {
  const out = new Map();
  if (!table || !Array.isArray(table.services)) return out;
  for (const s of table.services) {
    if (!Array.isArray(s) || !Array.isArray(s[0]) || !Array.isArray(s[1])) continue;
    let base = null;
    for (const u of s[1]) {
      if (typeof u !== 'string' || u.length > 200 || base) continue;
      try { const p = new URL(u); if (p.protocol === 'https:' && !p.username && !p.password && !p.port && !p.search && !p.hash && validDomain(p.hostname)) base = p.origin + p.pathname.replace(/\/*$/, '/'); } catch { /* skipped */ }
    }
    if (!base) continue;
    for (const t of s[0]) { const k = typeof t === 'string' ? t.toLowerCase() : ''; if (/^[a-z0-9-]{2,63}$/.test(k) && !out.has(k)) out.set(k, base); }
    if (out.size > 3000) break;
  }
  return out;
}
export function parseRdap(j) {
  const ev = a => (j.events || []).find(e => e.eventAction === a)?.eventDate || null;
  const org = role => { const e = (j.entities || []).find(x => (x.roles || []).includes(role)); return e?.vcardArray?.[1]?.find(v => v[0] === 'fn' || v[0] === 'org')?.[3] || null; };
  return { created: ev('registration'), expires: ev('expiration'), registrar: org('registrar'), registrant: org('registrant') };
}
export const ageDays = (iso, now = Date.now()) => Math.floor((now - new Date(iso)) / 864e5);
export const ageText = d => d < 60 ? `${d} days` : d < 730 ? `${Math.round(d / 30.4)} months` : `${Math.floor(d / 365.25)} years`;

// level: good | info | warn | bad | unknown
export function verdict(items) {
  const bad = items.filter(i => i.level === 'bad').length, warn = items.filter(i => i.level === 'warn').length;
  const unknown = items.filter(i => i.level === 'unknown').length;
  if (bad) return { level: 'bad', title: 'High risk', text: 'Do not reply, click, open attachments or pay. Treat this as a scam unless you can confirm the sender another way.' };
  if (warn) return { level: 'warn', title: 'Suspicious', text: 'Something needs a second look. Do not click links or open attachments until you have confirmed the sender.' };
  if (unknown) return { level: 'unknown', title: 'Not verified', text: 'No warnings so far, but some checks are missing. Treat it as suspicious until they are done.' };
  return { level: 'good', title: 'No warnings found', text: 'Every check passed. This still does not prove the offer is honest.' };
}
