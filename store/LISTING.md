# Chrome Web Store submission: copy to paste

Everything below is ready to paste into the Developer Dashboard. Items marked CHECK need your decision.

## Package
Upload `sender-check-0.10.0.zip` from this folder's parent (C:\dev\sender-check).

## Store listing tab

**Name:** Sender Check

**Summary (132 characters max):**
Checks who is really behind the email you are reading in Gmail. A second line of defense against phishing and scams.

**Category:** CHECK. Suggested: Privacy and Security (under Make Chrome Yours), or the nearest equivalent shown.

**Language:** English

**Description:**

Sender Check tells you, in plain words, whether the person emailing you is who they claim to be.

Open an email in Gmail, click the Sender Check icon, and press "Check this email". In a few seconds you get a clear verdict (No warnings found, Not verified, Suspicious or High risk) and the reasons behind it.

WHAT IT CHECKS
- Forged addresses: whether Google confirmed the email really came from the address shown
- Look-alike domains: one letter swapped, a different ending, or a brand name used in someone else's domain
- Fake sender names: a company name on an unrelated or free email address
- Domain age: scam domains are often only days old
- Links: where each link really goes, without ever opening it
- Attachments: risky file types, judged by name only and never opened
- Wording: common scam phrases such as urgent account threats, gift cards, changed bank details and wallet recovery phrases
- Domain reputation on VirusTotal (optional, needs your own free VirusTotal key)

WHAT YOU CAN DO FROM THE PANEL
- Scan every sender on the current page of your inbox in one click
- Report phishing, report spam or block the sender, with a confirmation before anything happens
- Mark senders you know as safe. They are still checked every time.
- Tell it when a warning about a sender is wrong

BUILT FOR PRIVACY
- Your emails are analysed inside your own browser
- No account, no sign-in, no access to your mailbox through Google
- Only the sender's domain name is ever sent out, to public lookup services
- No ads, no tracking, no analytics, and no server run by us
- It never clicks a link and never opens an attachment

PLEASE NOTE
- This is a beta. It works with Gmail in English.
- "No warnings found" is not proof that an offer is honest. Sender Check is a second opinion, not a guarantee.
- The wording check knows common English scam phrases and can miss new ones.

Source code: https://github.com/fracturelabsgames/sender-check

**Screenshots (1280 x 800):** `store/screenshot-1.png`, `store/screenshot-2.png`, `store/screenshot-3.png`. They use made-up senders.

**Store icon (128 x 128):** `icons/128.png`

**Small promo tile (440 x 280):** CHECK. Not made yet. Ask if the dashboard requires it.

**Support / homepage URL:** https://github.com/fracturelabsgames/sender-check

## Privacy practices tab

**Single purpose:**
Sender Check has one purpose: to help the user judge whether the sender of an email open in Gmail is genuine, by checking the sender's address, domain, links and wording, and to let the user report or block that sender.

**Permission justifications:**

- **sidePanel:** The whole user interface is a side panel that sits next to Gmail and shows the result of the check.
- **storage:** Saves the user's settings on their own device: checking mode, optional VirusTotal key, trusted domains, senders marked as safe and dismissed warnings.
- **scripting:** Used only on mail.google.com, and only when the user clicks a button in the panel (or has turned on automatic checking), to read the sender, text, link addresses and attachment names of the open email, and to select Gmail's own Report or Block menu entry after the user confirms.
- **Host permission https://mail.google.com/*:** The extension works only on Gmail. This is needed to read the open email as described above.
- **Host permission https://dns.google/*:** Looks up DNS records for the sender's domain (mail servers and DMARC policy).
- **Host permission https://data.iana.org/*:** Downloads IANA's public list of domain registries, to find where to look up a domain's registration date.
- **Host permission https://www.virustotal.com/*:** Looks up the sender's domain reputation, only if the user has added their own VirusTotal API key.

**Remote code:** No, I am not using remote code. All code is in the package.

**Data usage (CHECK: tick what you agree applies):**
Suggested, to stay consistent with PRIVACY.md:
- Personal communications: yes. The open email is read and analysed locally. Only the sender's domain name is sent to lookup services.
- Personally identifiable information: yes. Email addresses the user marks as safe are stored locally.
- Website content: yes. The content of the Gmail page is read locally.
- Everything else (health, financial, authentication, location, web history, user activity): no.

Then tick all three certifications: data is not sold, not used for unrelated purposes, and not used for creditworthiness or lending.

**Privacy policy URL:** https://github.com/fracturelabsgames/sender-check/blob/main/PRIVACY.md
(The repository must be public for this link to work.)

## Distribution tab
- Free
- Visibility: CHECK. "Unlisted" lets you share the link for testing without it appearing in search. "Public" lists it for everyone.
- Regions: all

## Account tab (once per developer account)
- Publisher name and verified contact email
- Trader or non-trader declaration (required for EU users)

## Notes for the reviewer (optional field, if shown)
To test: open any email in Gmail, click the extension icon to open the side panel, and click "Check this email". No account is needed. The VirusTotal row needs a free VirusTotal API key entered under Settings; all other checks work without one.
