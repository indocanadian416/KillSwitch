# Sources

Every step, clock, way back in and note links to an official vendor page and shows the date it was last checked.

## Rules for sources

- Official vendor domains only (see `ALLOWED` in `scripts/validate.mjs`). No forums, community or Q&A pages, AI answers, news or third-party blogs.
- Each page was opened and read. We record its full title, URL, the date checked, the edition it applies to, and a phrase of 12 words or fewer copied from the page.
- Rules are written in our own words and say only what the page says.
- A clock is added only when the page states a lifetime; "default" is shown when the lifetime can be configured.
- When pages disagree, the rule follows the more cautious reading and links both. Example: Google's "Identify and secure compromised accounts" says suspending a user resets OAuth tokens, but Google's checklist for schools says suspending "doesn't revoke stored OAuth 2.0 tokens". KillSwitch tells people to revoke OAuth tokens as a separate step.
- A page that could not be opened lowers the platform's coverage.

## Checking

- **When added:** each phrase was matched against the saved text of the page on 2026-12-24 (194 sources, 0 problems).
- **In the browser:** for Microsoft Learn and GitHub Docs pages, the page re-checks the phrase against the vendor's own open copy on `raw.githubusercontent.com` and shows "Wording still found today" or a warning. If that request fails, nothing is shown.
- **Weekly:** `.github/workflows/check-sources.yml` runs `scripts/check_sources.py` every Tuesday at 06:37 UTC and on demand. It respects robots.txt, waits 3 seconds between requests to the same site, saves only results to `data/source-status.json`, and never changes rules. A page it cannot read is "not checked" and keeps its previous result and date. A broken page (404 or 410) on two checks in a row gets one issue, which is edited rather than duplicated. A phrase that is no longer found shows a warning beside every rule that uses that page.
- **Stale rules:** a source checked more than 90 days ago shows "This may be out of date. Check with the vendor".

## Pages that could not be used

These vendor pages were tried on 2026-12-24 and left out. Each "Go to the vendor" box shows only confirmed links.

| Platform | Link | Why |
|---|---|---|
| Ping Identity | Response guide | Page returned 404 |
| Dropbox | Get help | Page returned 404 |
| Microsoft Teams | Get help | Page returned 404 |
| Workday | Response guide | Page returned 404 |
| CyberArk | Get help | Redirects to a different company's site |
| GitLab | Latest security news | Redirects to general release notes |
| Active Directory | Learn more | Redirects to an unrelated page |
| Databricks | Get help | Redirects to a community site |
| Salesforce, ServiceNow, Stripe, Zoom | Get help | Page was blank or needs sign-in |
| Zscaler | Response guide, Learn more | Page was blank (needs JavaScript) |
| Jamf | Response guide | Only a general help hub was found |
| CrowdStrike Falcon LogScale | Query language docs | Site refused automated reading, so no LogScale searches are given |
| Microsoft Entra | Federation recovery | Address now leads to a different page; federation steps are not included |

Some status and security-news pages (Microsoft service health, the Microsoft Security Response Center, Zscaler Trust) build their content with JavaScript. They opened, and their titles were confirmed in a browser, but the weekly check may mark them "not checked".
