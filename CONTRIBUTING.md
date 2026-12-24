# Contributing to KillSwitch

Thank you for helping. KillSwitch is used under pressure, so every rule must be right, sourced and easy to read.

## Ground rules

1. **Never include real incident data**: no real account names, key IDs, logs, tenant screenshots or details of a live incident, anywhere.
2. **Official vendor pages only.** No forums, community or Q&A pages, AI answers, news articles or third-party blogs. `scripts/validate.mjs` enforces a domain allow-list.
3. **Say only what the page says.** Write rules in your own words. If a page does not state a behaviour, mark the item Unknown ("assume alive") instead of guessing.
4. **Clocks only for a published lifetime.** Mark a clock `"default": true` when the lifetime can be configured.
5. **When pages disagree**, use the more cautious reading, link both pages, and say so in the rule and in `docs/REVIEW.md`.
6. Never use the words "safe", "secure" or "attacker removed" for a state.

## Changing a rule

1. Open and read the vendor page. Record it in `rules/sources.json`: `title` (the page's full title), `url`, `checked` (today, `YYYY-MM-DD`), `appliesTo` (edition, if the page limits it), and a `phrase` of 12 words or fewer copied exactly from the page.
2. Edit `rules/<platform>.json`. Every step, way back in, clock and note needs a `source`. See [docs/RULES.md](docs/RULES.md).
3. Ask someone else to do the second check, and record it in [docs/REVIEW.md](docs/REVIEW.md).
4. Run `npm run check && npm run test:unit`. Run `node scripts/build-nojs.mjs` to refresh the printable checklist and README table.
5. Open a pull request. The template asks for the vendor link.

## Adding a platform

Add it to `rules/platforms.json` in the right group (alphabetical within the group) and create `rules/<id>.json`. Start with `"coverage": "links"` and the vendor's official links, then add steps once they are sourced and second-checked.

## Code

Plain HTML, CSS and JavaScript, no framework and no build step. Text from rules must be inserted as text, never as HTML. Keep the Content Security Policy strict: no inline scripts or styles and no new outside connections.

By contributing you agree that your work is released under the MIT licence and you follow the [Code of Conduct](CODE_OF_CONDUCT.md).
