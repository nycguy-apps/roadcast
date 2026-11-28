import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../workflows/pages.yml", import.meta.url), "utf8");
const pushBlock = workflow.match(/^  push:\s*\n([\s\S]*?)(?=^  workflow_dispatch:)/m)?.[1];
assert.ok(pushBlock, "push trigger must be defined");
assert.match(pushBlock, /^    branches: \[main\]\s*$/m, "pushes must be limited to main");
const pathBlock = pushBlock.match(/^    paths:\s*\n((?:^      - .*\n)+)/m)?.[1];
assert.ok(pathBlock, "push trigger must have a positive path allowlist");
const patterns = pathBlock.split("\n").filter(Boolean).map((line) => line.trim().slice(2).replace(/^['"]|['"]$/g, ""));
const required = [
  ".github/workflows/pages.yml",
  ".github/scripts/test-pages-workflow.mjs",
  "index.html",
  "assets/**",
  "release.json",
  "manifest.webmanifest",
  ".nojekyll",
  "/*.png",
  "/*.svg",
];
for (const pattern of required) assert.ok(patterns.includes(pattern), `missing deployment path filter: ${pattern}`);

function matches(pattern, file) {
  if (pattern.endsWith("/**")) return file.startsWith(pattern.slice(0, -2));
  if (pattern.startsWith("/*.") ) return !file.includes("/") && file.endsWith(pattern.slice(2));
  return file === pattern;
}
function shouldDeploy(files) {
  return files.some((file) => patterns.some((pattern) => matches(pattern, file)));
}

assert.equal(shouldDeploy(["README.md"]), false, "README-only change must not deploy");
assert.equal(shouldDeploy(["docs/assessment.md"]), false, "documentation-only change must not deploy");
assert.equal(shouldDeploy(["index.html"]), true, "HTML change must deploy");
assert.equal(shouldDeploy(["assets/index-new.js"]), true, "asset change must deploy");
assert.equal(shouldDeploy(["favicon.svg"]), true, "root SVG change must deploy");
assert.equal(shouldDeploy([".github/workflows/pages.yml"]), true, "workflow change must deploy for validation");
assert.equal(shouldDeploy([".github/scripts/test-pages-workflow.mjs"]), true, "trigger-test change must deploy for validation");

assert.match(workflow, /^  workflow_dispatch:\s*$/m, "manual dispatch must remain available");
assert.doesNotMatch(workflow, /^  (pull_request|schedule|release|deployment):/m, "no PR, schedule, release, or deployment trigger may be introduced");
assert.match(workflow, /cancel-in-progress:\s*false/, "active Pages deployments must not be cancelled");
console.log("Pages workflow trigger tests passed.");
