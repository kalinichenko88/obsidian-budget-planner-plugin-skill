---
name: release
description: Use when releasing the budget-planner plugin from main.
disable-model-invocation: true
argument-hint: "[major|minor|patch]"
---

# Release

A release is a `vX.Y.Z` tag on `main`, the same `version` in
`skills/.claude-plugin/plugin.json`, a section in `CHANGELOG.md` and a GitHub
release with that section as its notes. An install in Claude Code updates
only when that `version` changes; Codex takes `main` at each upgrade of the
marketplace (PDR 0002).

This skill is the only place `version` and `CHANGELOG.md` change; other pull
requests leave them alone. It releases what is already on `main`: merging
another pull request is a separate decision, never a step of the release. The
release commit reaches `main` through a pull request of its own.

Each command runs in a fresh shell, so `$last`, `$version`, `$base` and
`$merge` below stand for values: write the real ones (`v0.1.0`, `0.2.0`, a
commit hash) into every later command.

1. **Start from `main`.** Run `git fetch origin --tags`. Stop and say why if
   the branch is not `main` or the tree is dirty. Behind `origin/main`:
   `git merge --ff-only origin/main`. Stop if that fails, or if `HEAD` is
   still not `origin/main`. `git rev-parse HEAD` is `$base`, the commit that
   the release covers.
2. **Read what is unreleased.**
   `last=$(git describe --tags --abbrev=0 --match 'v[0-9]*')`, then
   `git log --format='%h %s' "$last"..HEAD`. When `git describe` finds no
   `v*` tag, the first release has no tag yet: with `version` as the value
   of `jq -r .version skills/.claude-plugin/plugin.json`, tag `$base` as
   `v$version` and push the tag as step 6 does, publish it as step 7 does,
   report as step 8 does, and stop. No commits since the tag: stop, there
   is nothing to release. If `jq -r .version skills/.claude-plugin/plugin.json`
   is not `${last#v}`, stop: the field moved outside a release. The same when
   `grep -m1 '^## ' CHANGELOG.md` is not `## ${last#v} ...`.
3. **Pick the level.** `$ARGUMENTS` when it is `major`, `minor` or `patch`;
   empty, the highest that applies; anything else, stop and say it is not a
   level. The text before a subject's first `:` holds its type, its scope in
   parentheses, and `!` for a breaking change: `feat(skill)!` is the type
   `feat`, the scope `skill`, breaking.

   | Level | When |
   | --- | --- |
   | major | a subject is breaking |
   | minor | a type is `feat` |
   | patch | anything else, reverts included |

   Bump `${last#v}` by that level: a minor resets the patch, a major resets
   both. Show the subjects, the level and the new version, and wait for a yes.
4. **Write the changelog section.** Insert it into `CHANGELOG.md` above the
   previous version's `## ` heading, under `## $version - YYYY-MM-DD` with
   today's date. One line per subject from step 2, in `git log` order,
   grouped under `### Added` (`feat`), `### Changed` (every other type but
   `fix`) and `### Fixed` (`fix`), in that order; leave out a group with no
   lines. A line is the subject without its type and scope:
   `feat(skill): ask for the income (#7)` becomes `- ask for the income (#7)`.
   A breaking subject gets `(breaking)` at the end of the line.
5. **Bump and check.**

   ```sh
   f=skills/.claude-plugin/plugin.json; tmp=$(mktemp) && jq --arg v "$version" '.version = $v' "$f" >"$tmp" && mv "$tmp" "$f"
   ```

   Then `npm run check` and `claude plugin validate skills`. If one fails,
   restore the two files and stop.
6. **Merge through a pull request, then tag the merge commit.**

   ```sh
   git switch -C "chore/release-$version"
   git commit -m "chore(release): bump the version to $version" -- skills/.claude-plugin/plugin.json CHANGELOG.md
   git push -u origin "chore/release-$version"
   ```

   After the push succeeds, in a separate command:
   `gh pr create --assignee @me --title "chore(release): bump the version to $version" --body "The version in skills/.claude-plugin/plugin.json and the $version section of CHANGELOG.md."`.
   Wait for its checks as `merge.md` of `craft:github` says, and stop where it
   stops. When the person drops the release there, close it:
   `gh pr close <PR> --delete-branch`, then `git switch main`. When the checks
   pass, run `git fetch origin main`. If `origin/main` is not `$base`, `main`
   moved and the section misses its new commits: close the release the same
   way, and start again at step 1. Otherwise merge, with no *Finishing* of
   `craft:github`, as the release closes no issue:

   ```sh
   gh pr merge <PR> --squash --delete-branch \
     --subject "chore(release): bump the version to $version (#<PR>)" \
     --body "- Set the version to $version in the plugin manifest
   - Add the $version section to CHANGELOG.md"
   ```

   `gh pr view <PR> --json mergeCommit --jq .mergeCommit.oid` is `$merge`.
   Run `git fetch origin main`. If `git rev-parse "$merge^"` is not `$base`,
   commits landed between the check and the merge: stop before the tag, and
   show the person `git log --oneline "$base..$merge^"` with the level that
   step 3 gives for them: the person decides how to correct the release.
   Otherwise:

   ```sh
   git tag -a "v$version" -m "v$version" "$merge"
   git push origin "v$version"
   git switch main && git merge --ff-only origin/main
   ```
7. **Publish the GitHub release** with the new section, heading left out, as
   its notes. One shell line, so the empty check guards the create. Nothing
   in this file may read as a dollar sign followed by a digit: Claude Code
   replaces those with the skill's arguments.

   ```sh
   notes=$(sed -n "/^## $version /,/^## /{/^## /d;p;}" CHANGELOG.md | sed '1{/^$/d;}') \
     && [ -n "$notes" ] && gh release create "v$version" --verify-tag --title "v$version" --notes "$notes"
   ```

   Empty notes mean the heading of step 4 does not read `## $version `:
   correct the heading through a pull request, as a part of this release,
   then run this again on `main`. When `gh` stops because the tag is not on
   the remote, run the tag push of step 6, then this again.
8. **Report** the new tag, the pull request, the release URL and the update
   steps from the README's *Update* section.
