#!/usr/bin/env bash
# Fail when a file that source.json copies from the plugin changed on its master.
set -euo pipefail

source_json="${SOURCE_JSON:-skills/budget-planner/scripts/plugin/source.json}"
repo=$(jq -r '.repository // empty' "$source_json")
rows=$(jq -r '(.files // [])[] | [.path, .sha] | @tsv' "$source_json")
if [ -z "$repo" ]; then
  echo "$source_json: no repository" >&2
  exit 1
fi
if [ -z "$rows" ]; then
  echo "$source_json: no files to watch" >&2
  exit 1
fi
changed=0

while IFS=$'\t' read -r path recorded; do
  if ! current=$(gh api "repos/$repo/contents/$path?ref=master" --jq .sha 2>/dev/null); then
    echo "$path: cannot read it upstream (deleted, moved or API error); recorded $recorded"
    changed=1
  elif [ "$current" != "$recorded" ]; then
    echo "$path: recorded $recorded, current $current"
    changed=1
  fi
done <<< "$rows"

exit "$changed"
