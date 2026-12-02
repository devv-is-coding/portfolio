#!/usr/bin/env node
/**
 * Prints the coverage totals of the last `npm run test:coverage` as a Markdown table, for the
 * CI run's summary page (`>> "$GITHUB_STEP_SUMMARY"`). Reads coverage/coverage-summary.json.
 */
import { readFileSync } from "node:fs";

const { total } = JSON.parse(readFileSync("coverage/coverage-summary.json", "utf8"));
const rows = ["lines", "statements", "branches", "functions"].map(
  (kind) => `| ${kind} | ${total[kind].pct}% | ${total[kind].covered} / ${total[kind].total} |`,
);
console.log(["### Frontend coverage", "", "| | Covered | Count |", "|---|---|---|", ...rows].join("\n"));
