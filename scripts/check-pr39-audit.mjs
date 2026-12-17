import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const report = JSON.parse(readFileSync("pnpm-audit.json", "utf8"));
const reviewed = JSON.parse(readFileSync("docs/security/pr39-reviewed-audit.json", "utf8"));
assert.ok(report.advisories && report.metadata?.vulnerabilities, "Missing pnpm audit data");

const actual = { low: 0, moderate: 0, high: 0, critical: 0 };
const unreviewed = [];

for (const [id, advisory] of Object.entries(report.advisories)) {
  const baseline = reviewed[id];
  const versions = advisory.findings.map((finding) => finding.version);
  actual[advisory.severity] = (actual[advisory.severity] ?? 0) + versions.length;

  if (
    advisory.severity === "critical" ||
    !baseline ||
    baseline.module !== advisory.module_name ||
    baseline.severity !== advisory.severity ||
    versions.some((version) => !baseline.versions.includes(version))
  ) {
    unreviewed.push(`${id} ${advisory.module_name}: ${versions.join(", ")} (${advisory.severity})`);
  }
}

for (const severity of ["moderate", "high", "critical"]) {
  assert.equal(actual[severity], report.metadata.vulnerabilities[severity], `Audit count mismatch: ${severity}`);
}

console.log(`Audit: ${actual.high} High, ${actual.moderate} Moderate, ${actual.critical} Critical; ${unreviewed.length} unreviewed records`);
if (unreviewed.length) {
  console.error("Unreviewed vulnerabilities:\n" + unreviewed.join("\n"));
  process.exitCode = 1;
}
