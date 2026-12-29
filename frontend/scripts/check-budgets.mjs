#!/usr/bin/env node
/**
 * Lighthouse CI for each motion level (lib/motion-level.ts), one after the other: the limits, the
 * pages and the devices are in lighthouserc.js. All three run even when one is over its budget;
 * then it exits 1.
 *
 *   npm run check:budgets            all three
 *   npm run check:budgets -- medium  only this one
 */
import { spawnSync } from "node:child_process";

const LEVELS = ["low", "medium", "high"];
const asked = process.argv.slice(2);
const unknown = asked.filter((level) => !LEVELS.includes(level));
if (unknown.length > 0) {
  console.error(`Unknown level: ${unknown.join(", ")}. There are ${LEVELS.join(", ")}.`);
  process.exit(1);
}

const failed = (asked.length > 0 ? asked : LEVELS).filter((level) => {
  console.log(`\nMotion level ${level}`);
  const { status } = spawnSync("npx --yes @lhci/cli@0.15.1 autorun --config=lighthouserc.js", {
    // On Windows npx is a command file, which only a shell can start.
    shell: true,
    stdio: "inherit",
    env: { ...process.env, MOTION_LEVEL: level },
  });
  return status !== 0;
});

if (failed.length > 0) {
  console.error(`\nOver budget on: ${failed.join(", ")}`);
  process.exit(1);
}
console.log("\nEvery level is within its budget.");
