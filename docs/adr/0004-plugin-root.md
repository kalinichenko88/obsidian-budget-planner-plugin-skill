# 0004 Plugin root: the `skills/` folder, not the repository root

- Status: accepted
- Date: 2026-12-23

## Context

The repository is its own plugin marketplace for Claude Code and Codex
(PDR 0002). A marketplace entry names the folder of the plugin, its root, and
each agent copies that folder into its plugin cache at install. The
repository root holds `package.json` and `package-lock.json` for the type
check and the tests: devDependencies only. The skill itself has no
dependency (ADR 0001).

Claude Code runs a dependency install when the plugin root holds
`package.json` and a supported lockfile, and "You can't turn the automatic
install off" (https://code.claude.com/docs/en/plugins/loading.md). Codex
finds the skills of a plugin in its `skills/` folder or in the folders that
its `skills` field names (https://developers.openai.com/codex/plugins/build).

The tests of 2026-12-23, with Claude Code and codex-cli 0.179.0, each in a
new config folder:

- Root `./`, as craft has it: Claude Code put 37 MB of `node_modules`
  (TypeScript and `@types/node`) into the cache, with `tests/` and `docs/`.
- Root `skills/budget-planner/`, with `SKILL.md` at the root: Claude Code
  loaded the skill; Codex did not list it, with a `skills` field of `./`,
  `.` or `["./"]` alike.
- Root `skills/`, with `"skills": "./budget-planner"`: both agents loaded
  `budget-planner:budget-planner`, and the cache held only `.claude-plugin/`
  and `budget-planner/`. Codex read `skills/.claude-plugin/plugin.json`, as
  the folder has no `.codex-plugin/plugin.json`.

## Options considered

- The repository root, as craft: the same files, but each install holds the
  devDependencies and the tests.
- `skills/budget-planner/` as the root: Codex does not find the skill.
- A new `plugin/` folder with `plugin/skills/budget-planner/`: no `skills`
  field, but each file of the skill moves, with each import of the tests,
  the default path of `source.json` in `.github/scripts/check-upstream.sh`
  and the `include` of `tsconfig.json`.
- `skills/` as the root: chosen.

## Decision

We will make `skills/` the root of the plugin. The marketplace is
`.claude-plugin/marketplace.json` at the repository root, with
`"source": "./skills"`. The one manifest of the plugin is
`skills/.claude-plugin/plugin.json`, with `"skills": "./budget-planner"`,
and it alone holds the `version`: a manifest's `version` wins over the
marketplace entry's (https://code.claude.com/docs/en/plugins/loading.md).
No `.codex-plugin/plugin.json`: Codex reads the Claude manifest.

## Consequences

Good: an install holds the skill and its manifest only; no file of the skill
moved; one `version` to move at a release.
Bad: the root differs from craft's, so a reader who copies craft's layout
brings the dependency install back. Codex reads the Claude manifest by
compatibility ("accepts legacy and Claude-compatible manifests",
https://developers.openai.com/codex/plugins/build): a Codex release that
drops it needs a `.codex-plugin/plugin.json` with the same `skills` field. A
second skill goes into `skills/<name>/` and into the `skills` field.

## Invariants

None.

## Confirmation

Review only: `skills/` holds no `package.json` with a lockfile. At each
release, `/release` runs `claude plugin validate skills`.
