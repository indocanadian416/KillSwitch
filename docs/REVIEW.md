# Second check

Every platform got a second check on 2026-12-24, separate from the first research pass. Checks were made against the saved text of each vendor page, and for Microsoft Learn and GitHub Docs also against the vendor's open copy on raw.githubusercontent.com.

## What the second check covers

- **Full and partial playbooks:** each step, way back in, clock and note was re-read against its source, looking for a sentence on the page that supports it. Items with no support were removed or marked Unknown.
- **Vendor links only:** each link was opened again, the page title matched, and the domain checked against the allow-list.
- **All sources:** the quoted phrase was found on the page (194 of 194).

## Changes made by the second check

- **Okta:** removed "Suspend the user". Okta's page says suspension keeps app and group assignments but does not say it blocks sign-in or ends sessions. The point is now a note.
- **Okta:** apps that use Okta sign-in are Unknown ("assume alive"), because no Okta page we read says their own sessions end. Okta is therefore a partial playbook.
- **Microsoft Entra:** the advice not to email the new password is now linked to the compromised-mailbox page, where it appears, as well as to the emergency-revoke page.
- **Microsoft Entra:** the quoted phrase for "Review permissions granted to enterprise applications" was changed to wording found both on the page and in Microsoft's open copy.
- **GitHub:** short phrases such as "OAuth" were replaced with full sentences, and a note was added that SSH keys created by a revoked fine-grained token keep working (from "Reviewing and revoking personal access tokens in your organization").
- **Google Workspace:** two Google pages disagree on whether suspending a user revokes OAuth tokens. The rule follows the cautious reading and links both pages.
- **Not included:** Entra federation recovery (no official page found; the old address now leads elsewhere) and Power Automate flows (no official response page found).

## Rules we are less sure of

- **Entra access-token clock (2 hours).** Microsoft gives 60 to 90 minutes by default, and 2 hours for Teams and Microsoft 365 clients in tenants without Conditional Access. KillSwitch counts the longer figure. Tenants with custom lifetimes or continuous access evaluation can differ.
- **Okta access-token clock (60 minutes).** This is the Okta org authorization server value. Custom authorization servers can set up to 24 hours, so check your policy.
- **Google session clocks (60 minutes).** Google says "up to an hour" for Gmail sign-out and "usually 1 hour" for IMAP OAuth access.
- **Sentinel searches for Okta, GitHub and Google** use free-text search because column names were not confirmed.

## Per platform

| Platform | Coverage | Sources checked | Second check |
|---|---|---|---|
| Microsoft Entra and M365 | full | 12 | Every item re-read against its source, 2026-12-24 |
| Okta | partial | 12 | Every item re-read; unconfirmed items marked Unknown, 2026-12-24 |
| GitHub | full | 12 | Every item re-read against its source, 2026-12-24 |
| AWS | full | 9 | Every item re-read against its source, 2026-12-24 |
| Google Workspace | full | 7 | Every item re-read against its source, 2026-12-24 |
| Cloudflare | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Google Cloud | links | 5 | Links re-opened and titles matched, 2026-12-24 |
| Microsoft Azure | links | 6 | Links re-opened and titles matched, 2026-12-24 |
| Netlify | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Vercel | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Bitbucket | links | 5 | Links re-opened and titles matched, 2026-12-24 |
| Docker Hub | links | 5 | Links re-opened and titles matched, 2026-12-24 |
| GitLab | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| JFrog Artifactory | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Active Directory (on-premises) | links | 2 | Links re-opened and titles matched, 2026-12-24 |
| JumpCloud | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| Ping Identity | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| 1Password | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| CyberArk | links | 2 | Links re-opened and titles matched, 2026-12-24 |
| HashiCorp Vault | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Keeper | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Atlassian (Jira and Confluence) | links | 5 | Links re-opened and titles matched, 2026-12-24 |
| Box | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Dropbox | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| Microsoft Teams | links | 5 | Links re-opened and titles matched, 2026-12-24 |
| Slack | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Zoom | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| HubSpot | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Salesforce | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| ServiceNow | links | 2 | Links re-opened and titles matched, 2026-12-24 |
| Stripe | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| Workday | links | 1 | Links re-opened and titles matched, 2026-12-24 |
| Zendesk | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| Databricks | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| Datadog | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Snowflake | links | 4 | Links re-opened and titles matched, 2026-12-24 |
| Splunk | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| CrowdStrike Falcon | links | 2 | Links re-opened and titles matched, 2026-12-24 |
| Jamf Pro | links | 3 | Links re-opened and titles matched, 2026-12-24 |
| Microsoft Intune | links | 5 | Links re-opened and titles matched, 2026-12-24 |
| Palo Alto Networks | links | 5 | Links re-opened and titles matched, 2026-12-24 |
| Zscaler | links | 1 | Links re-opened and titles matched, 2026-12-24 |

The reviewer for this release was the project owner. Future changes need a second person or a second pass recorded here.
