// Run with: npm test   (or: node --test test/checks.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../checks.js';
import * as T from '../content.js';

const B = C.DEFAULT_TRUSTED, MINE = ['fracturelabs.net'];
const levels = l => l.map(i => i.level);
const auth = lines => C.parseAuth(`Delivered-To: me@example.net\nAuthentication-Results: mx.google.com;\n${lines}\nFrom: PayPal <service@paypal.com>\n\nbody`);

test('registrable: country endings use the Public Suffix List', () => {
  assert.equal(C.registrable('mail.firm.co.ae'), 'firm.co.ae');
  assert.equal(C.registrable('scam.co.ke'), 'scam.co.ke');
  assert.equal(C.registrable('a.b.firm.com.ng'), 'firm.com.ng');
  assert.equal(C.registrable('foo.co.uk'), 'foo.co.uk');
  assert.equal(C.registrable('Sub.Example.COM.'), 'example.com');
  assert.equal(C.registrable('a.www.ck'), 'www.ck');      // exception rule
  assert.equal(C.registrable('a.b.c.ck'), 'b.c.ck');      // wildcard rule
  assert.equal(C.registrable('x.github.io'), 'github.io'); // registry view, hosting is handled in scanLinks
});

test('parseAuth: a result hidden in the envelope address is ignored', () => {
  const a = auth(`       dkim=pass header.i=@evil.com header.s=s1 header.b=abc;
       spf=pass (google.com: domain of bounce+dmarc=pass@evil.com designates 1.2.3.4 as permitted sender) smtp.mailfrom="bounce+dmarc=pass@evil.com";
       dmarc=fail (p=NONE sp=NONE dis=NONE) header.from=paypal.com`);
  assert.deepEqual([a.found, a.spf, a.dkim, a.dmarc, a.dmarcFrom], [true, 'pass', 'pass', 'fail', 'paypal.com']);
});
test('parseAuth: unquoted and quoted injections, nested comments', () => {
  assert.equal(auth(`       spf=pass smtp.mailfrom=x+dmarc=pass@evil.com;\n       dmarc=fail header.from=paypal.com`).dmarc, 'fail');
  assert.equal(auth(`       spf=pass smtp.mailfrom="a; dmarc=pass"@evil.com;\n       dmarc=fail header.from=paypal.com`).dmarc, 'fail');
  assert.equal(auth(`       spf=pass (a (b; dmarc=pass) c) smtp.mailfrom=a@evil.com;\n       dmarc=fail header.from=paypal.com`).dmarc, 'fail');
  assert.equal(auth(`       dmarc=pass header.from=paypal.com;\n       dmarc=fail header.from=paypal.com`).dmarc, 'fail');
});
test('parseAuth: normal results still read correctly', () => {
  const a = auth(`       dkim=fail header.i=@a.com;\n       dkim=pass header.i=@paypal.com header.s=pp header.b=x;\n       spf=pass (google.com: domain of s@paypal.com designates 1.2.3.4 as permitted sender) smtp.mailfrom=s@paypal.com;\n       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=paypal.com`);
  assert.deepEqual([a.spf, a.dkim, a.dmarc], ['pass', 'pass', 'pass']);
  assert.equal(auth(`       spf=softfail smtp.mailfrom=a@b.com`).dmarc, 'missing');
});
test('parseAuth: only a header written by Google counts', () => {
  const a = C.parseAuth('Authentication-Results: mx.evil.com; dmarc=pass header.from=paypal.com\nFrom: a@paypal.com\n\nx');
  assert.equal(a.found, false); assert.equal(a.dmarc, null);
  assert.equal(C.parseAuth('Authentication-Results: mx.google.com.evil.com; dmarc=pass\n\nx').found, false);
});

test('nameCheck: brand or own-company name on an unrelated address', () => {
  const n = (name, email) => levels(C.nameCheck(name, email, [...B, ...MINE], MINE));
  assert.deepEqual(n('PayPal Support', 'x@random-biz.com'), ['bad']);
  assert.deepEqual(n('PayPal', 'whoever@gmail.com'), ['bad']);
  assert.deepEqual(n('P\u0430ypal', 'a@b.com'), ['bad']);               // Cyrillic a
  assert.deepEqual(n('Fracture Labs IT', 'it@gmail.com'), ['bad']);
  assert.deepEqual(n('ceo@fracturelabs.net', 'x@gmail.com'), ['bad']);
  assert.deepEqual(n('Jane (via paypal.com)', 'j@evil.net'), ['bad']);
  assert.deepEqual(n('Sarah from HubSpot', 's@calendly.com'), ['warn']);
  assert.deepEqual(n('John', 'paypal.billing@gmail.com'), ['warn']);
});
test('nameCheck: honest names are left alone', () => {
  const n = (name, email) => levels(C.nameCheck(name, email, [...B, ...MINE], MINE));
  for (const [name, email] of [['PayPal', 'service@paypal.com'], ['Amazon', 'no-reply@amazon.co.uk'], ['Facebook', 'n@facebookmail.com'], ['Stephen Arnold', 'a@gmail.com'],
    ['Dr.Smith', 'a@b.com'], ['Wise Owl Consulting', 'a@wiseowl.com'], ['Community Unity Church', 'a@church.org'], ['Sarah from Stripe', 's@calendly.com'], ['Fracture Labs', 'studio@fracturelabs.net'], ['', 'a@b.com']])
    assert.deepEqual(n(name, email), [], name);
});

test('scanLinks: brand names in the wrong place', () => {
  const one = (href, text = 'Click here') => T.scanLinks([{ href, text }], 'sender.example', MINE);
  assert.deepEqual(levels(one('https://paypal-secure-login.com/x')), ['bad']);
  assert.deepEqual(levels(one('https://paypal.com.account-verify.net/')), ['bad']);
  assert.deepEqual(levels(one('https://paypal.co/')), ['warn']);
  assert.deepEqual(levels(one('https://sites.google.com/view/paypal-login')), ['bad']);
  assert.deepEqual(levels(one('https://docs.google.com/forms/d/e/1FAIpQLSabc/viewform')), ['warn']);
  assert.deepEqual(levels(one('https://fracturelabs-portal.web.app/')), ['bad']);
  assert.deepEqual(levels(one('https://something.pages.dev/')), ['warn']);
  assert.deepEqual(levels(one('https://paypa1.com/')), ['bad']);
  assert.ok(levels(one('https://paypal.com@evil-site.net/')).includes('bad'));
  assert.ok(levels(one('https://www.google.com/url?q=https://paypal-secure-login.com/')).includes('bad'));
});
test('scanLinks: ordinary links raise nothing', () => {
  const ok = ['https://www.paypal.com/signin', 'https://docs.google.com/document/d/abc/edit', 'https://github.com/a/b', 'https://www.fracturelabs.net/', 'https://sender.example/offer',
    'https://community.example.org/', 'https://login.microsoftonline.com/', 'https://pineapple-farm.com/', 'mailto:a@b.com'];
  for (const href of ok) assert.deepEqual(T.scanLinks([{ href, text: 'Open' }], 'sender.example', MINE), [], href);
});
test('scanLinks: link text that names a different site', () => {
  assert.deepEqual(levels(T.scanLinks([{ href: 'https://evil-site.net/', text: 'www.paypal.com' }], 'x.com', [])), ['bad']);
});

test('lookalike and verdict basics still hold', () => {
  assert.equal(C.lookalike('paypa1.com', B).kind, 'characters');
  assert.equal(C.lookalike('fracturelab.net', MINE).kind, 'typo');
  assert.equal(C.lookalike('example.com', B), null);
  assert.equal(C.lookalike('paypa1-secure.com', B).kind, 'contains'); // digit swapped for a letter inside a longer name
  assert.equal(C.verdict([{ level: 'good' }, { level: 'bad' }]).level, 'bad');
  assert.equal(C.verdict([{ level: 'good' }, { level: 'unknown' }]).level, 'unknown');
});

test('markSafe: company domain is trusted, free-mail domain never is', () => {
  let c = C.markSafe({ safe: {}, trusted: [] }, 'Anna@Studio-Partner.co.ae', '2026-12-31');
  assert.deepEqual(c.trusted, ['studio-partner.co.ae']);
  assert.equal(c.safe['anna@studio-partner.co.ae'].on, '2026-12-31');
  c = C.markSafe(c, 'bob@gmail.com', '2026-12-31');
  assert.deepEqual(c.trusted, ['studio-partner.co.ae']);
  assert.ok(c.safe['bob@gmail.com']);
  assert.deepEqual(C.markSafe({ safe: {}, trusted: [] }, 'not an address', 'x'), { safe: {}, trusted: [] });
  assert.deepEqual(C.markSafe({ safe: {}, trusted: [] }, 'a@paypal.com', 'x').trusted, []); // already a built-in
});
test('unmarkSafe: removes the domain only when it was added by marking and nobody else uses it', () => {
  let c = C.markSafe({ safe: {}, trusted: ['typed-by-hand.com'] }, 'a@firm.com', 'd1');
  c = C.markSafe(c, 'b@firm.com', 'd2');
  c = C.markSafe(c, 'x@typed-by-hand.com', 'd3');
  c = C.unmarkSafe(c, 'a@firm.com');
  assert.deepEqual(c.trusted, ['typed-by-hand.com', 'firm.com']);
  c = C.unmarkSafe(c, 'b@firm.com');
  assert.deepEqual(c.trusted, ['typed-by-hand.com']);
  c = C.unmarkSafe(c, 'x@typed-by-hand.com');
  assert.deepEqual(c.trusted, ['typed-by-hand.com']);
  assert.deepEqual(c.safe, {});
});
test('safeNote: a safe mark only reassures when the email is authenticated', () => {
  const safe = C.markSafe(C.markSafe({ safe: {}, trusted: [] }, 'a@firm.com', '2026-12-31'), 'bob@gmail.com', '2026-12-31').safe;
  assert.equal(C.safeNote('A@firm.com', safe, 'good').level, 'info');
  assert.equal(C.safeNote('a@firm.com', safe, 'bad').level, 'bad');
  assert.equal(C.safeNote('a@firm.com', safe, 'warn').level, 'warn');
  assert.equal(C.safeNote('a@firm.com', safe, undefined).level, 'warn');
  assert.equal(C.safeNote('a@firm.com', safe, 'unknown').level, 'unknown');
  assert.equal(C.safeNote('other@firm.com', safe, 'good').exact, false);
  assert.match(C.safeNote('other@firm.com', safe, 'good').text, /different address/);
  assert.equal(C.safeNote('someone-else@gmail.com', safe, 'good'), null); // same free-mail domain is not the same sender
  assert.equal(C.safeNote('a@firm-lookalike.com', safe, 'good'), null);
});

test('actionPlan: which block/report buttons are offered', () => {
  assert.deepEqual(C.actionPlan('bad', 'bad', false).offer, ['phishing', 'spam']);            // forged: no Block
  assert.match(C.actionPlan('warn', 'bad', false).note, /forged/);
  assert.deepEqual(C.actionPlan('bad', 'good', false).offer, ['phishing', 'spam', 'block']);
  assert.equal(C.actionPlan('bad', 'good', false).main, 'phishing');
  assert.deepEqual(C.actionPlan('good', 'good', false).offer, ['spam', 'block', 'phishing']);
  assert.equal(C.actionPlan('good', 'good', false).main, null);
  assert.match(C.actionPlan('warn', 'good', true).extra, /removes that mark/);
  for (const k of ['phishing', 'spam', 'block']) assert.ok(C.ACTIONS[k].label && C.ACTIONS[k].ask && C.ACTIONS[k].yes);
});
