# Log searches

`rules/queries.json` holds the searches shown in the proof section. **None of them has been run against live logs.** Each is marked `"tested": false` and the page says so. Please send results from a lab workspace with the "Search test result" issue form.

## Log sources

| Platform | Platform's own log | Microsoft Sentinel table | Needs |
|---|---|---|---|
| Microsoft Entra and M365 | Entra sign-in and audit logs | `SigninLogs`, `AADNonInteractiveUserSignInLogs`, `AuditLogs` | Microsoft Entra ID data connector |
| Okta | Okta System Log | `OktaSSO` | Okta Single Sign-On solution from the Content Hub |
| GitHub | Security log and organisation audit log | `GitHubAuditLogsV2_CL` | GitHub Enterprise Audit Log connector from the Content Hub |
| AWS | AWS CloudTrail | `AWSCloudTrail` | Amazon Web Services connector |
| Google Workspace | Admin console user log events | `GoogleWorkspaceReports` | Google Workspace Activities solution from the Content Hub |

Column names are used only where Microsoft's table reference confirms them (Entra and AWS). For Okta, GitHub and Google the searches use KQL's `search` operator, because the column names were not confirmed.

Every log source has an "Is the log arriving?" check that returns the newest `TimeGenerated`. The proof gate needs that time to be within 60 minutes of the end of the query window (`FRESHNESS_MINUTES` in `assets/js/config.js`).

## CrowdStrike LogScale / Next-Gen SIEM

CrowdStrike's LogScale documentation could not be opened for automated reading, so KillSwitch gives no CQL searches, tags or parser names. The page tells LogScale users to search for the account and window themselves and record what they checked.

## Safe filling

The account and key ID are reduced to letters, digits and `@ . _ + - : / =` before they go into a search, so quotes and pipes cannot change the query. The page says when characters were removed. Times are filled in as UTC.
