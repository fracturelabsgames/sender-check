# Sender Check privacy policy

Last updated: 31 December 2026

Sender Check is a Chrome extension that helps you judge whether the sender of an email in Gmail is who they claim to be. It is published by Fracture Labs. Questions: studio@fracturelabs.net

## The short version

- Sender Check has no server. Nothing you do in it is sent to Fracture Labs.
- Your emails are read and analysed inside your own browser.
- The only thing that leaves your browser is the domain name of a sender (for example `example.com`), sent to public lookup services so the domain can be checked.
- There are no ads, no analytics, no tracking and no accounts.

## What Sender Check reads

When you click "Check this email", or when you have turned on automatic checking and open an email, Sender Check reads the following from the email that is open in your Gmail tab:

- the sender's name and email address
- the subject and the text of the email
- the addresses of links in the email (links are never opened)
- the names of attachments (attachments are never opened, downloaded or previewed)
- the email's technical headers, to see Google's authentication result

When you click "Scan senders in this list", it reads the sender name and address of each email shown on that page of your inbox.

All of this is analysed inside your browser and is discarded when you move to another email or close the panel. It is not saved and not sent anywhere.

## What leaves your browser

To check a sender's domain, Sender Check sends the domain name only (never the full email address, never any email content) to:

| Service | What is sent | Why |
|---|---|---|
| IANA (data.iana.org) | Nothing about you or the email. A public list is downloaded. | To find the official registry for a domain ending |
| The domain registry for that ending | The sender's domain name | To find out when the domain was registered |
| Google Public DNS (dns.google) | The sender's domain name | To see whether the domain has mail servers, a website address and a DMARC policy |
| VirusTotal (www.virustotal.com) | The sender's domain name and your own VirusTotal API key | To see whether security vendors have flagged the domain. Only if you add a key in Settings. |

A list scan sends the domain of each sender on the page to its registry, but not to VirusTotal.

These services receive your IP address, as any website you visit does, and handle it under their own privacy policies. No cookies are sent with these requests.

If you click a link in the panel such as "Open VirusTotal", "Open who.is" or a LinkedIn search, that site opens in a new tab like any other link you click.

## What is stored on your device

Sender Check stores the following in Chrome's local extension storage on your own device. It is not synced and not sent anywhere:

- your settings (manual or automatic checking)
- your VirusTotal API key, if you add one
- the domains you list as trusted
- the email addresses you mark as safe, and the date
- the senders whose warnings you dismissed, and the date
- a count of how many checks you have run, used once to offer automatic mode

Lookup results are kept in memory until you close the browser, so the same domain is not looked up twice.

This storage is not encrypted by Sender Check. Anyone with access to your Chrome profile could read it. You can erase all of it at any time by removing the extension.

## Actions in Gmail

If you press "Report phishing", "Report spam" or "Block sender" and confirm, Sender Check selects that entry in Gmail's own menu for the open email. The report or block is then handled by Google under Google's privacy policy. Sender Check never does this without you pressing the button and confirming.

## What Sender Check does not do

- It does not ask for your Google password or for access to your mailbox through Google's sign-in.
- It does not send, sell or share your emails, contacts or browsing with anyone.
- It does not use your data for advertising, profiling or credit decisions.
- It does not load or run code from the internet.

## Chrome Web Store user data policy

The use of information received from Gmail adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Changes

Changes to this policy will be published in this file, with the date at the top.
