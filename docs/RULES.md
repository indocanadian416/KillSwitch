# Rule files

KillSwitch reads everything it says from JSON files in `rules/`. The page never invents a step.

| File | What it holds | Schema |
|---|---|---|
| `rules/platforms.json` | The 42 platforms, their group and file name | `schemas/platforms.schema.json` |
| `rules/<id>.json` | One platform's playbook | `schemas/platform.schema.json` |
| `rules/sources.json` | Every vendor page used, with title, URL, checked date, edition and a quoted phrase | `schemas/sources.schema.json` |
| `rules/queries.json` | Log searches and "Is the log arriving?" checks | checked by `scripts/validate.mjs` |

Each platform file loads on its own. If one fails, only that platform shows as Unknown and the page names it.

## A platform file

- `coverage`: `full`, `partial` (some items Unknown) or `links` (vendor links only, counts as Unknown).
- `vendorBox`: source ids for the "Go to the vendor" box: `guide` (response guide), `news` (latest security news), `status`, `help`, `learn`. Links that could not be confirmed are left out.
- `dependsNotes`: notes about linked platforms, for example "Microsoft Teams sign-in is controlled by Microsoft Entra".
- `steps`: the switches, in recommended order. Each has `id`, `group` (`people` or `nonhuman`), `title`, `where`, optional `detail` and `warning` (shown before destructive steps), `source`, and optional `see` (more sources).
- `ways`: ways back in. `requires` is a list of groups; each group is a list of step ids, and any one of them closes the group. All groups must be closed. Optional `clocks`, `order` rules (`first` steps must be done before `then`, with `why`; `onlyIfDone` makes the rule apply only when a `first` step was done) and `unknown` (the vendor does not confirm this, so it always shows Unknown).
- `clocks`: published token lifetimes: `minutes`, `startsWith` (the step that starts the clock), `default` (true when the lifetime can be configured), `source`, `note`.
- `mistakes`: "Things teams get wrong", up to 5 (exactly 5 for the five main platforms), each with a source.

## States

| State | Meaning |
|---|---|
| Open | No step for this way back in is done |
| Partly open | Some required steps are done, or they were done in an unsafe order |
| Unknown | The vendor does not confirm the behaviour, the platform has vendor links only, or its rules did not load. Assume it is still alive |
| Running out | All steps are done, but a token issued earlier may still work |
| Needs proof | Steps done and clocks ended, but no accepted log check covers them |
| Closed by your checks | Steps done, clocks ended, and accepted proof whose window covers the first step, the last step and the end of every clock |

Proof is accepted only after the step it covers. Redoing a step after proof means that proof no longer counts. A suspicious result makes the headline "Activity found. They may still be inside".

## Integrity checks

`node scripts/validate.mjs` fails if any item has no source, a source is not on an official vendor domain or is a community, forum or blog page, a way back in names a missing switch, a clock starts with a missing step, a step closes no way back in, a phrase is longer than 12 words, a search is not marked `tested: false`, or a source is unused. The only allowed source that is not a vendor page is `standard` ("Standard practice"); no rule uses it yet.
