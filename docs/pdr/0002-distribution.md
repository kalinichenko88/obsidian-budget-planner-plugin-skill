# 0002 Distribution: a public repository that is its own plugin marketplace

- Status: accepted
- Level: project
- Date: 2026-12-23

## Updates

- 2026-12-23 the author's request to install the skill as craft installs: Decision. Was: "Installs through a catalog (a Claude Code plugin marketplace, skills.sh) and install docs for other people come later."

## Decision

The skill lives in a public GitHub repository from the first commit. Nobody
promotes it. The repository holds no personal data: all test data is made up.

The repository is its own plugin marketplace, `budget-planner`, for Claude
Code and Codex, as the author's plugin craft is
(https://github.com/kalinichenko88/craft-skills). The skill installs with two
commands in each agent. The plugin goes to no catalog: not the Anthropic
plugin directory, not the ChatGPT plugin directory, not skills.sh.

An install updates at a release, when the `version` of the plugin changes,
not at each push to `main`. Only the `/release` project skill moves it, and
it writes `CHANGELOG.md`.

## Rests on

- A public repository is easier for the author to work with (the author,
  2026-12-23).
- The skill holds no personal data. The data stays in the person's vault.
- Claude Code and Codex read the same skill format: a folder with a `SKILL.md`
  (https://code.claude.com/docs/en/skills,
  https://learn.chatgpt.com/docs/build-skills,
  https://agentskills.io/specification).
- The author installs craft from its own marketplace, and wants the same for
  this skill, with an update at a release (the author, 2026-12-23).
- Both agents read one marketplace file, `.claude-plugin/marketplace.json`:
  Codex lists it as a legacy-compatible path
  (https://developers.openai.com/codex/plugins/build), and codex-cli 0.179.0
  installed the plugin from it on 2026-12-23. Claude Code updates a
  plugin with a `version` only when the version changes ("If you set
  `"version": "1.0.0"` and push new commits without changing it, users don't
  receive them", https://code.claude.com/docs/en/plugins/host-marketplace.md).
- A marketplace manifest in the author's own repository is no listing in a
  catalog, so Q-2 does not block it. A submission to a catalog or a post
  about the skill stays blocked by Q-2.

## Revisit when

A person other than the author installs the skill, opens an issue or asks
for it in a catalog.

## Options considered

- Keep the skill private and use it for 2–3 months first (both product
  readers, 2026-12-23). Demand is proven for one person only: the plugin has
  1111 downloads and no issue that asks for this
  (https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugin-stats.json).
  Dropped: the author finds a public repository easier, and nothing private
  goes into it.
- A catalog install later, and until then a clone and a link into
  `~/.claude/skills/` and `~/.agents/skills/` from the README (the first
  decision). Dropped: the author wants the install of craft now. The link
  stays as the way to work on the skill.
- Defer the marketplace until the January 2027 budget is built (a product
  reader, 2026-12-23): no one but the author asked for it. Dropped by the
  author.
- No `version`, so that each push to `main` is an update (a product reader,
  2026-12-23). Dropped: the author wants an update at a release, as craft
  does.
- `npx skills add` from skills.sh: a third-party tool, and not the install of
  craft.

## Links

ADR 0004, PDR 0001
