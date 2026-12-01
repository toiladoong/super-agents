#!/usr/bin/env bash
# Runs one eval case once per model for its role, plugin arm only, and prints a line per run.
#   scripts/eval-matrix.sh review-volume-zero REVIEWER_MODEL haiku sonnet opus
#   scripts/eval-matrix.sh plan-multipart PLANNER_MODEL haiku sonnet
# The case's scaffold writes `${<VAR>:-sonnet}` into team.json. A scaffold does not see this shell's environment, so
# each model gets a copy of the case in evals-matrix/ (removed at the end) with the model written in.
# Results: evals/results/matrix/<case>-<model>.json (not committed). Needs --allow-tools Write,Edit (see README).
set -uo pipefail
cd "$(dirname "$0")/.."
if [ $# -lt 3 ]; then
  echo "usage: $0 <case> <MODEL_VAR> <model>..." >&2
  exit 2
fi
case_name=$1 var=$2
shift 2
OUT=evals/results/matrix
MATRIX=evals-matrix
mkdir -p "$OUT"
trap 'rm -rf "$MATRIX"' EXIT
for model in "$@"; do
  copy="$case_name-$model"
  rm -rf "$MATRIX" && mkdir -p "$MATRIX" && cp -r "evals/$case_name" "$MATRIX/$copy"
  sed -i "s/\${$var:-sonnet}/$model/; s/^name: .*/name: $copy/" "$MATRIX/$copy/scaffold.sh" "$MATRIX/$copy/case.yaml"
  rm -f "$OUT/$copy.json"
  claude plugin eval . --eval-dir "$MATRIX" --scaffold --case "$copy" --runs 1 --ablation none --trust-plugin --no-publish \
    --max-cost-usd 2 --allow-tools Write,Edit --json "$OUT/$copy.json" >/dev/null 2>&1
  if [ ! -f "$OUT/$copy.json" ]; then
    echo "$case_name | $model | no result (run it by hand to see why)"
    continue
  fi
  node -e '
const r = JSON.parse(require("fs").readFileSync(process.argv[1])).cases[0].arms.with[0]
const failed = r.graders.filter((g) => !g.passed).map((g) => g.name).join(",") || "-"
console.log([process.argv[2], process.argv[3], "score " + r.score, r.costUsd.toFixed(2) + " USD", Math.round(r.durationSeconds) + " s", "failed: " + failed].join(" | "))
' "$OUT/$copy.json" "$case_name" "$model"
done
