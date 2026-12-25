# KillSwitch

**Cut off a compromised account, and show your proof.**

KillSwitch is a free, single-page checklist for the first hours after an account is compromised. Pick every platform the account could reach. For each one it gives recommended steps, the ways an attacker could still get back in, token clocks where a vendor publishes a lifetime, log searches, and a proof check. When you are done, copy or print a handover note.

**Live:** https://indocanadian416.github.io/KillSwitch/

![KillSwitch with the Microsoft Entra playbook open](assets/img/screenshot.png)

> KillSwitch gives recommendations, not vendor instructions. Products change and every incident is different. Always follow each vendor's most recent guidance about your event first. Involve your security team, the vendor and legal advice, and keep logs and evidence.

## What it does

- **42 platforms.** Five main buttons (Microsoft Entra and M365, Okta, GitHub, AWS, Google Workspace) and 37 more in a grouped list.
- **Recommended steps as switches**, each with where to do it, a warning before destructive steps, and the vendor page it comes from with the date it was checked.
- **Ways back in**, each tracked on three points: action done, token clock, proof verified. States: Open, Partly open, Unknown, Running out, Needs proof, Closed by your checks.
- **Unsafe order warnings**, for example revoking AWS role sessions while the user's keys still work.
- **Proof gate** with four checks: the query window covers every step; the newest log entry is within 60 minutes of the window end; the log connector is confirmed healthy; nothing unexpected was found.
- **Log searches** for Microsoft Sentinel (KQL) and each platform's own log, with the UTC window filled in and placeholders for the account and key ID, so no real names are ever typed into the page. These searches have not been run against live logs.
- **Handover note**: Copy and Print give the same text, with local and UTC times and every vendor page used.

## Privacy

KillSwitch never asks for account names, key IDs or secrets. The only things you enter are switch times and proof details, and nothing you enter leaves the tab. There is no server, no analytics, no cookies and no storage. Closing or reloading the tab clears everything. The only outside request the page makes is to `raw.githubusercontent.com`, to re-check the wording of Microsoft and GitHub documentation pages. That request contains nothing you entered.

## Coverage

Generated from the rule files by `node scripts/build-nojs.mjs`.

<!-- COVERAGE:START -->
| Platform | Group | Coverage | Steps | Ways back in | Clocks | Notes |
|---|---|---|---|---|---|---|
| Microsoft Entra and M365 | Main | Full playbook | 11 | 10 | 1 | 5 |
| Okta | Main | Partial playbook | 6 | 8 | 1 | 5 |
| GitHub | Main | Full playbook | 10 | 10 | 0 | 5 |
| AWS | Main | Full playbook | 5 | 5 | 0 | 5 |
| Google Workspace | Main | Full playbook | 9 | 8 | 2 | 5 |
| Cloudflare | Cloud and hosting | Vendor links only | 0 | 0 | 0 | 0 |
| Google Cloud | Cloud and hosting | Vendor links only | 0 | 0 | 0 | 0 |
| Microsoft Azure | Cloud and hosting | Vendor links only | 0 | 0 | 0 | 0 |
| Netlify | Cloud and hosting | Vendor links only | 0 | 0 | 0 | 0 |
| Vercel | Cloud and hosting | Vendor links only | 0 | 0 | 0 | 0 |
| Bitbucket | Code and packages | Vendor links only | 0 | 0 | 0 | 0 |
| Docker Hub | Code and packages | Vendor links only | 0 | 0 | 0 | 0 |
| GitLab | Code and packages | Vendor links only | 0 | 0 | 0 | 0 |
| JFrog Artifactory | Code and packages | Vendor links only | 0 | 0 | 0 | 0 |
| Active Directory (on-premises) | Identity and directory | Vendor links only | 0 | 0 | 0 | 0 |
| JumpCloud | Identity and directory | Vendor links only | 0 | 0 | 0 | 0 |
| Ping Identity | Identity and directory | Vendor links only | 0 | 0 | 0 | 0 |
| 1Password | Secrets and password managers | Vendor links only | 0 | 0 | 0 | 0 |
| CyberArk | Secrets and password managers | Vendor links only | 0 | 0 | 0 | 0 |
| HashiCorp Vault | Secrets and password managers | Vendor links only | 0 | 0 | 0 | 0 |
| Keeper | Secrets and password managers | Vendor links only | 0 | 0 | 0 | 0 |
| Atlassian (Jira and Confluence) | Collaboration and files | Vendor links only | 0 | 0 | 0 | 0 |
| Box | Collaboration and files | Vendor links only | 0 | 0 | 0 | 0 |
| Dropbox | Collaboration and files | Vendor links only | 0 | 0 | 0 | 0 |
| Microsoft Teams | Collaboration and files | Vendor links only | 0 | 0 | 0 | 0 |
| Slack | Collaboration and files | Vendor links only | 0 | 0 | 0 | 0 |
| Zoom | Collaboration and files | Vendor links only | 0 | 0 | 0 | 0 |
| HubSpot | Business apps | Vendor links only | 0 | 0 | 0 | 0 |
| Salesforce | Business apps | Vendor links only | 0 | 0 | 0 | 0 |
| ServiceNow | Business apps | Vendor links only | 0 | 0 | 0 | 0 |
| Stripe | Business apps | Vendor links only | 0 | 0 | 0 | 0 |
| Workday | Business apps | Vendor links only | 0 | 0 | 0 | 0 |
| Zendesk | Business apps | Vendor links only | 0 | 0 | 0 | 0 |
| Databricks | Data and monitoring | Vendor links only | 0 | 0 | 0 | 0 |
| Datadog | Data and monitoring | Vendor links only | 0 | 0 | 0 | 0 |
| Snowflake | Data and monitoring | Vendor links only | 0 | 0 | 0 | 0 |
| Splunk | Data and monitoring | Vendor links only | 0 | 0 | 0 | 0 |
| CrowdStrike Falcon | Devices and security tools | Vendor links only | 0 | 0 | 0 | 0 |
| Jamf Pro | Devices and security tools | Vendor links only | 0 | 0 | 0 | 0 |
| Microsoft Intune | Devices and security tools | Vendor links only | 0 | 0 | 0 | 0 |
| Palo Alto Networks | Devices and security tools | Vendor links only | 0 | 0 | 0 | 0 |
| Zscaler | Devices and security tools | Vendor links only | 0 | 0 | 0 | 0 |
<!-- COVERAGE:END -->

- **Full playbook**: every item is backed by an official vendor page.
- **Partial playbook**: some items are not confirmed by the vendor and show as Unknown ("assume alive").
- **Vendor links only**: no checked steps yet; the platform counts as Unknown and never looks clear.

See [docs/COVERAGE.md](docs/COVERAGE.md) for details and what is next.

## Quick start

Open the live page. Choose the platforms, turn on each switch as you finish the step, enter the time if it differs, check proof when the clocks have run out, then copy or print the handover note.

## Host your own copy

KillSwitch is plain HTML, CSS and JavaScript with no build step.

1. Download or clone this repository: `git clone https://github.com/indocanadian416/KillSwitch.git`
2. Serve the folder with any static web server. To try it locally: `node scripts/serve.mjs` and open http://127.0.0.1:4173/KillSwitch/ (Node 20 or later, no install needed).
3. To publish it on GitHub Pages: fork the repository, then in **Settings → Pages** set **Source** to **GitHub Actions**. The `Deploy` workflow publishes it on the next push to `main`.

All paths are relative, so it works in any folder. The 404 page links to `/KillSwitch/`; change those two links if you serve it elsewhere.

## Development

```sh
npm ci                      # test tools only (Playwright, Ajv)
npm run check               # validate rule files and generated sections
npm run test:unit           # engine, rules, handover and time zone tests
npx playwright install      # first time only
npm run test:e2e            # browser tests in Chromium, Firefox and WebKit
```

- Rules: [docs/RULES.md](docs/RULES.md) · Sources: [docs/SOURCES.md](docs/SOURCES.md) · Searches: [docs/QUERIES.md](docs/QUERIES.md)
- Second check of each platform: [docs/REVIEW.md](docs/REVIEW.md) · Limits: [docs/LIMITS.md](docs/LIMITS.md)
- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) · Security: [SECURITY.md](SECURITY.md)

Never put real incident data in an issue, pull request or test.

## Licence

MIT © 2026 Pratik. The Barlow Semi Condensed font is under the SIL Open Font License; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Created by [Pratik](https://github.com/indocanadian416). Independent and not affiliated with any vendor. A checklist aid, not a guarantee.
