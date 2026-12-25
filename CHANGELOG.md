# Changelog

All notable changes to KillSwitch are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Removed
- The account name and key ID boxes, and the secret guard that checked them. KillSwitch no longer asks for any identifying details; log searches show the placeholders `ACCOUNT` and `KEY_OR_APP_ID` instead.

## [1.0.0] - 2026-12-24

### Added
- Single-page checklist with 42 platforms: five main buttons and 37 more in eight groups.
- Full playbooks for Microsoft Entra and M365, GitHub, AWS and Google Workspace, and a partial playbook for Okta, each with recommended steps, ways back in, token clocks, log searches and five sourced notes.
- Vendor links for the other 37 platforms, which count as Unknown until playbooks are added.
- Proof gate with four checks, unsafe-order warnings, and proof that stops counting when a step is redone.
- Handover note that is identical in Copy and Print.
- Secret guard, offline support, a printable checklist that works without JavaScript, and light and dark themes.
- Rule files with JSON Schemas and an integrity check; 194 vendor sources, each with a checked date and a quoted phrase.
- Weekly source check that records results only and opens one issue per broken source.
