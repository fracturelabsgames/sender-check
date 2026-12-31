// Reads the wording, links and attachment names of an email. Works on plain text only:
// it never opens, follows, downloads or previews anything, and makes no network requests.
import { registrable, label, lookalike, isSuffix, FREEMAIL, DEFAULT_TRUSTED } from './checks.js';

const SHORT = new Set(['bit.ly','tinyurl.com','t.co','goo.gl','is.gd','cutt.ly','rebrand.ly','ow.ly','shorturl.at','rb.gy','s.id','t.ly','tiny.cc','buff.ly','lnkd.in']);
const CHAT = new Set(['t.me','telegram.me','telegram.dog','wa.me','whatsapp.com','signal.me','discord.gg']);
// Platforms where anyone can publish a page, form or file under the platform's own trusted name.
const HOSTED = ['sites.google.com','forms.gle','storage.googleapis.com','firebasestorage.googleapis.com','appspot.com','web.app','firebaseapp.com','googleusercontent.com','pages.dev','workers.dev','r2.dev','trycloudflare.com','github.io','githubusercontent.com','gitlab.io','netlify.app','vercel.app','herokuapp.com','onrender.com','glitch.me','replit.app','repl.co','surge.sh','ngrok.io','ngrok-free.app','weebly.com','wixsite.com','wixstudio.com','blogspot.com','wordpress.com','notion.site','webflow.io','framer.app','framer.website','canva.site','carrd.co','linktr.ee','telegra.ph','godaddysites.com','square.site','mystrikingly.com','typeform.com','jotform.com','azurewebsites.net','windows.net','amazonaws.com','cloudfront.net','backblazeb2.com','digitaloceanspaces.com','ipfs.io','dweb.link','sharepoint.com','onmicrosoft.com','powerappsportals.com'];
// Extra domains the big brands really own, so they are not mistaken for imitations.
const OWNED = new Set(['microsoftonline.com','paypalobjects.com','facebookmail.com','linkedinmail.com','amazonses.com','dropboxusercontent.com','googlemail.com','adobelogin.com','appleid.com']);
const BAIT = /(secur|log-?in|sign-?in|verif|account|update|auth|wallet|billing|support|help|confirm|recover|unlock|alert|payment|invoice|refund|bonus|claim|airdrop|reward|service|portal|access|id$)/;
const hostedOn = (host, path) => host === 'docs.google.com' ? (/^\/forms\//.test(path) ? 'docs.google.com/forms' : null) : HOSTED.find(h => host === h || host.endsWith('.' + h)) || null;
const RUN = /\.(exe|scr|com|bat|cmd|ps1|vbs|vbe|js|jse|wsf|hta|msi|msix|lnk|jar|apk|dmg|pkg|iso|img|vhd|reg|cpl|pif|url|chm)$/i;
const RISKY = /\.(zip|rar|7z|gz|tar|ace|html?|shtml|xhtml|svg|docm|xlsm|pptm|xlsb|xll|one|rtf)$/i;

const clean = t => String(t || '').normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const R = {
  invest: /\b(interested (in|to) invest|(want|wish|like|love|looking|ready|keen|willing) to (invest|fund|finance|partner and invest)|(explor\w+|consider\w*|seeking|offer\w*) [\w ,]{0,30}\b(invest(ment|ing)|funding)|invest (in|into|or support|with) you|(invest|fund|finance|support)[\w ,]{0,20} your (venture|project|company|business|startup|start-up|studio|game|initiative)|(our|an?|the) (investor|client|principal)s? (is|are) (looking|interested|ready)|(business|personal|project) loans?|(loan|funding) (offer|approval|approved))/i,
  chat: /\b(telegram|whats ?app|signal|wechat|viber|discord)\b/i,
  chatMove: /\b(telegram|whats ?app|signal|wechat|viber|discord)\b\s*(:|at|on|me|-|@|\+?\d)|\b(via|on|over|through|to|add me on|message me on|contact me on)\s+(my )?(telegram|whats ?app|signal|wechat|viber|discord)\b/i,
  fee: /\b((upfront|up-front|advance|processing|due diligence|registration|clearance|activation|administrat\w+|legal|commitment|release|gas|withdrawal|insurance|transfer) (fee|fees|charge|charges|payment|deposit)|refundable deposit|pay (a|the) (small )?(fee|deposit))\b/i,
  secret: /\b(seed phrase|recovery phrase|secret phrase|private key|wallet connect|connect your wallet|(validate|verify|synchroni[sz]e) your wallet)\b/i,
  login: /\b((verify|confirm|validate|update|re-?activate|unlock|restore) your (account|identity|password|mailbox|email|e-mail|payment|billing|details|information)|(password|mailbox) (has |will |is )?(expire|expir\w+|full)|sign in to (keep|avoid|review|verify)|unusual (sign-?in|login|activity))\b/i,
  urgent: /\b(urgent(ly)?|immediate(ly)? action|act now|within (24|48|72) hours|(account|access|service|mailbox|page|domain) (will be|has been|is) (suspended|closed|locked|disabled|terminated|deleted|limited)|final (notice|warning|reminder)|last (chance|warning))\b/i,
  bank: /\b((new|changed?|updated?|different) (our )?(bank|banking|account|payment|wire|iban) (account|details|information|instructions)|bank (account|details) (has|have) (been )?(changed|updated)|send (the )?(payment|funds) to (this|the following|our new))\b/i,
  gift: /\b(gift ?cards?|itunes cards?|steam cards?|google play cards?)\b/i,
  prize: /\b(lottery|you (have )?won|inheritance|next of kin|unclaimed (funds?|assets?)|beneficiary of|late client|diplomatic (bag|parcel)|(million|m) (dollars|usd) (deposit|fund))\b/i,
  hush: /\b(keep (this|it) (strictly )?(confidential|secret|between us)|strictly confidential|do not (tell|discuss|share this with))\b/i,
  run: /\b((download|install|run|launch|play-?test|test|try) (our|the|my|this) (game|build|demo|launcher|client|installer|app|software|file)|anydesk|teamviewer|enable (macros|editing|content))\b/i,
  raise: /\b(fund-?rais\w+|rais(e|ing) capital|investor[- ](readiness|preparation|outreach|introductions?)|pitch deck (service|review|design)|capital (strategy|advisory|raising))\b/i,
  sell: /\b(we('ve| have) (advised|guided|supported|helped|partnered|worked)|has guided|our (team|services|track record|clients)|discovery call|quick call|book a call)\b/i,
  vague: /\byour (work|project|initiative|venture|company|business|profile|website|platform)\b/i,
};
const GREETS = /^(hello|hi|hey|dear|greetings|good (day|morning|afternoon|evening))( (there|sir|madam|sir or madam|sir\/madam|team|friend|founder|customer|user|member|all|everyone))*\s*[,.!:-]/i;

export function scanText(body, subject, senderDomain) {
  const t = clean(body), all = clean(subject) + '. ' + t, on = k => R[k].test(all), free = FREEMAIL.has(senderDomain), out = [];
  const add = (level, text) => out.push({ level, text });
  const invest = on('invest'), move = R.chatMove.test(all);
  if (!t) return [{ level: 'unknown', text: 'The email has no readable text. It may be a picture, which is a common way to hide wording from filters.' }];

  if (on('secret')) add('bad', 'Asks about a crypto wallet, seed phrase or private key. No honest sender needs these.');
  if (on('prize')) add('bad', 'Promises a prize, inheritance or unclaimed money.');
  if (on('gift')) add(on('urgent') || on('hush') ? 'bad' : 'warn', 'Mentions gift cards, a favourite way for scammers to be paid.');
  if (on('bank')) add('bad', 'Talks about new or changed bank details. Confirm by phone, using a number you already had.');
  if (invest && move && free) add('bad', 'Offers money from a free email address and wants to move to a private chat app. This is a very common investment scam.');
  else {
    if (invest && free) add('warn', 'Offers investment or funding from a free email address. Real investors nearly always write from their firm\'s domain.');
    else if (invest) add('warn', 'Offers investment or funding you may not have asked for. Check the firm really exists before replying.');
    if (move) add('warn', 'Wants to move to a private chat app, where there is no record and no spam filter.');
  }
  if (on('fee')) add(invest || on('raise') || on('prize') ? 'bad' : 'warn', invest || on('raise') || on('prize') ? 'Mentions a fee alongside an offer of money. Paying first to receive money is the classic advance-fee scam.' : 'Mentions an upfront fee or deposit.');
  if (on('login')) add(on('urgent') ? 'bad' : 'warn', on('urgent') ? 'Pressures you to confirm an account or password quickly. This is how phishing works.' : 'Asks you to confirm an account, password or payment details. Go to the site yourself instead of using the email.');
  else if (on('urgent')) add('warn', 'Uses urgency or threats to rush you.');
  if (on('hush')) add('warn', 'Asks you to keep it secret.');
  if (on('run')) add('warn', 'Asks you to download, install or test something. Fake game builds are a common way to steal accounts from developers.');
  if (!invest && on('raise') && on('sell')) add('warn', 'Reads like someone selling fundraising help, not an investor.');
  if ((invest || move) && (GREETS.test(t) || on('vague')) && !/\b[A-Z][\w&.-]+ (Capital|Ventures|Partners|Fund|Holdings|Group|Investments)\b/.test(t)) add('warn', (GREETS.test(t) ? 'Does not use your name and does' : 'Does') + ' not name an investment firm. It could have been sent to anyone.');
  return out;
}

const decodeSafe = s => { try { return decodeURIComponent(s); } catch { return s; } };
const urlOf = h => { try { let u = new URL(h); if (/(^|\.)google\.com$/.test(u.hostname) && u.pathname === '/url') u = new URL(u.searchParams.get('q') || u.searchParams.get('url')); return u; } catch { return null; } };
export function scanLinks(links, senderDomain, trusted = []) {
  const out = [], seen = new Set(), brands = [...DEFAULT_TRUSTED, ...trusted], known = [...new Set(brands.map(registrable))].filter(b => !isSuffix(b));
  const add = (level, text) => { if (!seen.has(text)) { seen.add(text); out.push({ level, text }); } };
  for (const l of links) {
    if (/^(javascript|data|file|vbscript):/i.test(l.href)) { add('bad', 'Contains a link that runs code instead of opening a page.'); continue; }
    const u = urlOf(l.href); if (!u || !/^https?:$/.test(u.protocol)) continue;
    const host = u.hostname.toLowerCase(), dom = registrable(host), text = clean(l.text);
    if (/^[\d.]+$/.test(host) || host.startsWith('[')) add('bad', `A link goes to a bare number address (${host}) instead of a website name.`);
    else if (host.includes('xn--')) add('bad', `A link uses non-English look-alike characters (${host}).`);
    if (u.username || u.password) add('bad', `A link is written to look like another site: the part before the @ is ignored and it really goes to ${dom}.`);
    const sub = host.slice(0, -dom.length).replace(/\.$/, ''), dl = label(dom), toks = s => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const platform = hostedOn(host, u.pathname);
    if (platform) {
      const rest = toks((platform.includes('/') ? '' : host.slice(0, -platform.length)) + ' ' + decodeSafe(u.pathname)), own = toks(platform);
      const b = known.find(x => label(x).length >= 4 && !own.includes(label(x)) && rest.some(t => t === label(x) || label(x).length >= 6 && t.includes(label(x))));
      add(b ? 'bad' : 'warn', b ? `A link goes to a free page on ${platform} that uses the name of ${b}. Anyone can publish there.` : `A link goes to ${platform}, where anyone can publish a page, form or file. It is not checked by the company whose name it carries.`);
    } else if (dom !== senderDomain && !known.includes(dom) && !OWNED.has(dom)) {
      const like = lookalike(dom, brands);
      const front = known.find(b => (sub + '.').includes(b + '.'));
      if (like && ['characters', 'typo'].includes(like.kind)) add('bad', `A link goes to ${dom}, a near-copy of ${like.ref}.`);
      else if (front) add('bad', `A link starts with ${front} to look genuine, but really goes to ${dom}.`);
      else {
        const parts = dl.split(/[^a-z]+/).filter(Boolean);
        const b = known.find(x => { const k = label(x); return k.length >= 4 && dl !== k && (parts.includes(k) || k.length >= 6 && (dl.startsWith(k) || dl.endsWith(k))); });
        const same = known.find(x => label(x) === dl && label(x).length >= 4);
        const pre = known.find(x => label(x).length >= 5 && toks(sub).includes(label(x)));
        if (b) add(BAIT.test(dl.replace(label(b), '')) ? 'bad' : 'warn', `A link goes to ${dom}, which uses the name of ${b} but is a different domain.`);
        else if (same) add('warn', `A link goes to ${dom}: the same name as ${same} with a different ending. Often a country site, sometimes a copy.`);
        else if (pre) add('warn', `A link uses the name of ${pre} as a prefix but goes to ${dom}.`);
      }
    }
    if (SHORT.has(dom)) add('warn', `A link is shortened (${dom}), so its real destination is hidden.`);
    if (CHAT.has(dom)) add('warn', `A link opens a private chat app (${dom}).`);
    const m = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/?#]\S*)?$/i.exec(text), shown = m && registrable(m[1]);
    if (shown && shown !== dom) {
      const brand = brands.map(registrable).includes(shown) && senderDomain !== shown && !label(dom).includes(label(shown));
      add(brand ? 'bad' : 'warn', `A link says ${shown} but really goes to ${dom}.`);
    }
  }
  return out;
}
export function scanFiles(names) {
  const out = [], list = [...new Set(names.map(clean).filter(Boolean))];
  for (const n of list) {
    if (RUN.test(n)) out.push({ level: 'bad', text: `"${n}" is a program or script. Do not open it.` });
    else if (RISKY.test(n)) out.push({ level: 'warn', text: `"${n}" is a file type often used to hide malware or fake login pages.` });
  }
  if (list.length && !out.length) out.push({ level: 'info', text: `${list.length} attached: ${list.join(', ')}. Not opened or scanned. Leave ${list.length > 1 ? 'them' : 'it'} closed until you trust the sender.` });
  return out;
}
// Attachment names from the message source, in case the page does not show them.
export const rawFiles = raw => [...String(raw || '').matchAll(/^Content-Disposition:\s*attachment;[\s\S]{0,80}?filename="?([^"\r\n;]+)"?/gim)].map(m => m[1]);
export const worst = l => ['bad', 'warn', 'unknown', 'info'].find(x => l.some(i => i.level === x)) || 'good';
