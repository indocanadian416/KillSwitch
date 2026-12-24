# Security policy

## Reporting a vulnerability

Please report security problems in KillSwitch privately, using GitHub's private vulnerability reporting:
https://github.com/indocanadian416/KillSwitch/security/advisories/new

Do not open a public issue for a vulnerability.

Examples of what to report: a way for page content or rule files to run script, a way for entered data to leave the browser tab, a bypass of the Content Security Policy, or a rule that would lead people to make an incident worse.

## Never send incident data

KillSwitch never needs real incident data, and neither do we. Do not include real account names, key IDs, log extracts, screenshots of your tenant, or anything about a live incident in a report, issue, pull request or test. Use made-up values such as `jane@example.com`.

## What is in scope

- The site at https://indocanadian416.github.io/KillSwitch/ and the code in this repository.
- Rule content that is wrong in a way that could cause harm. For ordinary corrections, use the "Wrong rule" issue form.

Vendor products themselves are out of scope. Report those to the vendor.

## Supported versions

Only the latest version on the `main` branch is supported.
