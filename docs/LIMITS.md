# Limits

KillSwitch is a checklist aid, not a guarantee. Know what it does not do.

- **It does not connect to anything.** It cannot see your tenant, run a step or read a log. "Closed by your checks" means *you* confirmed it.
- **Recommendations, not vendor instructions.** Products change and every incident is different. Always follow the vendor's most recent guidance about your event first, and involve your security team, the vendor and legal advice.
- **Coverage is uneven.** Four platforms have full playbooks, one (Okta) is partial, and 37 have vendor links only. Links-only platforms count as Unknown.
- **Clocks use published defaults.** Your tenant may use different token lifetimes. A clock is shown only where a vendor states a lifetime.
- **Searches are untested.** No search has been run against live logs. The Okta, GitHub and Google Sentinel searches need their Content Hub solutions and use free-text search. There are no LogScale searches.
- **Not everything is covered.** For example: Entra federation trust changes, Power Automate flows, mailbox delegates outside Exchange, on-premises systems other than Active Directory, and devices. Check what else the account could reach.
- **Nothing is saved.** Reloading or closing the tab clears your progress. Copy or print the handover note first.
- **Wording checks are partial.** Only Microsoft Learn and GitHub Docs pages are re-checked live in the browser. Other pages are checked weekly, and pages that need JavaScript may show as "not checked".
- **Browser testing.** Automated tests run in Chromium, Firefox and WebKit at 320, 390, 768 and 1280 px wide. They do not run on a real iPhone or Android phone.
