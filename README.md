# Sender Check 0.10 (beta)

Reads the email open in Gmail and checks who is really behind it. Nothing to type.

## Install
1. Unzip to a folder you will keep.
2. Open chrome://extensions and turn on Developer mode.
3. Click "Load unpacked" and pick the sender-check folder.
4. Pin the icon. Open Settings in the panel, add a free VirusTotal API key and your trusted domains.

## Use
Click the icon to open the side panel.
- Manual (the default): nothing is read and nothing is sent until you click. On an open email the button is "Check this email". On the inbox or any list it is "Scan senders in this list".
- Automatic: each email you open is checked for you. Lists are still only scanned when you click.
- Switch at the bottom of the panel. After 5 manual checks it offers automatic once, and never asks again after you answer.
- Optional: "Compare with the company's real website" gives the strongest look-alike check.

## Safety rules
- Every email is suspicious until all checks pass.
- The only thing it ever clicks is Gmail's own Block or Report menu entry, and only after you press the button in the panel and confirm.
- It never clicks a link, visits the sender's website, or opens, downloads or previews an attachment. It only reads link addresses and file names.
- The code only contacts Google DNS, VirusTotal, IANA's list of domain registries, and the one registry on that list that handles the sender's domain ending. This is enforced by an allow-list in panel.js. Redirects are refused and no cookies are sent.
- It asks for no access to any website other than Gmail and those lookup services, and has no option to ask for more.
- Wording, links and attachment names are checked inside your browser.

## New in 0.10
- "This warning is wrong" on Suspicious and High risk emails, for false positives. It lists the warnings it will dismiss, asks you to confirm you checked the sender another way, and remembers the choice for that sender's domain (or exact address for free mail).
- Only warnings about who the sender is can be dismissed: sender name, domain name, domain history, domain setup. They stay visible as notes. Warnings about what an email contains (links, attachments, wording, reply address, VirusTotal) are checked fresh every time.
- Refused when the email is not proven to come from that address, when the domain is a near-copy of a trusted one, or when a free address claims a company's name.
- "Bring back the warnings for this sender" undoes it.

## New in 0.9 (security hardening)
- Removed the optional permission to access all websites, and the settings button that asked for it.
- The registry list from IANA is validated before use: only plain https addresses of named hosts are accepted, and only the one registry needed for a lookup is contacted.
- Removed the rdap.org fallback, which worked by redirecting to servers not on the list.
- Sender domains are validated before being used in any lookup address.
- The block and report buttons ignore any menu drawn inside an email.

## New in 0.8
- Logo, name and a Beta tag at the top of the panel and the settings page.
- A status icon on the verdict, on every result and on every sender in a list scan: tick (OK), triangle (check), stop sign (warning or High risk), question mark (not checked), i (note).

## New in 0.7
- Block sender, Report spam and Report phishing buttons under the results. The panel asks you to confirm, then picks that entry in the email's own Gmail menu. Where Gmail shows its own confirmation box, you click that yourself.
- Report phishing is highlighted on High risk emails. Block is not offered when the address looks forged, because that would block the real owner.
- If the exact Gmail menu entry cannot be found, nothing is clicked and the panel tells you how to do it by hand.

## New in 0.6
- "Mark this sender as safe" under the results. It remembers the exact address and, for a company, adds the domain to your trusted list. Free-mail domains such as gmail.com are never added.
- The next email from that sender shows "You previously marked this sender as safe" above the full results. Every check still runs, and if the email fails authentication the note turns into a forgery warning.
- Not offered while an email is rated High risk. The same button removes the mark. Marked addresses are stored only in this browser.

## New in 0.5
- Authentication results can no longer be faked through the sender's envelope address.
- Domains are split with the bundled Public Suffix List (psl.js), so endings like .co.ae and .co.ke are checked correctly.
- Links: flags brand names used in the wrong domain, in a subdomain or before an @, and pages on free hosting platforms (Google Sites and Forms, web.app, pages.dev and others).
- Links inside quoted text are always checked. Quoted wording is read too when the email is the first in its thread.
- New "Sender name" check: a brand, your own company or another email address shown as the name of an unrelated address.
- Tests: run `npm test` in this folder (needs Node 20 or later). Nothing in test/ or package.json is used by Chrome.

After updating the files, open chrome://extensions and click the reload arrow on Sender Check.

## What leaves your browser
Only domain names, sent to the domain registry, Google DNS and (with a key) VirusTotal. Scanning a list sends the domain of each sender on that page to its registry, but not to VirusTotal. Email text is never sent anywhere.

## Limits
- The wording check looks for common English scam phrases. It can miss new or well-written scams, and can flag honest emails.
- Attachments are judged by file name only, not scanned for viruses.
- "No warnings found" is not proof that an offer is honest.
- LinkedIn is checked by hand: it bans extensions that read profiles automatically.
- Some endings (.co, .de, .cn and others) may have no public registry lookup. Some registries also refuse lookups from browser extensions. VirusTotal's date is used if available, otherwise use the who.is link.
- Gmail only. If Google changes Gmail's page, reading the sender may need an update.
- VirusTotal's free API is for non-commercial use. A public or paid version needs a commercial licence.
