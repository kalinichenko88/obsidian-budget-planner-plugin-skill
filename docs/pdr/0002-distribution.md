# 0002 Distribution: a public repository from day one

- Status: accepted
- Level: project
- Date: 2026-12-23

## Decision

The skill lives in a public GitHub repository from the first commit. Nobody
promotes it. The repository holds no personal data: all test data is made up.
Installs through a catalog (a Claude Code plugin marketplace, skills.sh) and
install docs for other people come later.

## Rests on

- A public repository is easier for the author to work with (the author,
  2026-12-23).
- The skill holds no personal data. The data stays in the person's vault.
- Claude Code and Codex read the same skill format: a folder with a `SKILL.md`
  (https://code.claude.com/docs/en/skills,
  https://learn.chatgpt.com/docs/build-skills,
  https://agentskills.io/specification).

## Revisit when

A person other than the author opens an issue or asks how to install the skill.

## Options considered

- Keep the skill private and use it for 2–3 months first (both product
  readers, 2026-12-23). Demand is proven for one person only: the plugin has
  1111 downloads and no issue that asks for this
  (https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugin-stats.json).
  Dropped: the author finds a public repository easier, and nothing private
  goes into it.
