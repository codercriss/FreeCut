// Print — and put on the GitHub run summary page — a short digest of the Playwright failures, so one screenshot shows
// WHICH tests failed and the first lines of WHY. Usage: node scripts/ci-failures.mjs [playwright-results.json]
import { existsSync, readFileSync, appendFileSync } from "node:fs";

const file = process.argv[2] ?? "playwright-results.json";
if (!existsSync(file)) {
  console.log(`ci-failures: ${file} not found (the run may have stopped before writing it)`);
  process.exit(0);
}

// eslint-disable-next-line no-control-regex -- the escape character is exactly what ANSI colour codes start with
const strip = (s) => s.replace(/\u001b\[[0-9;]*m/g, ""); // colour codes
const report = JSON.parse(readFileSync(file, "utf8"));
const failures = [];
let passed = 0;
let skipped = 0;

const walk = (suite, titles) => {
  const here = suite.title && !suite.title.endsWith(".ts") ? [...titles, suite.title] : titles;
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      if (test.status === "skipped") skipped += 1;
      else if (test.status === "expected" || test.status === "flaky") passed += 1;
      else {
        const results = test.results ?? [];
        const last = results[results.length - 1];
        const error = strip(last?.error?.message ?? last?.errors?.[0]?.message ?? "(no message)");
        failures.push({
          project: test.projectName,
          file: spec.file,
          line: spec.line,
          title: [...here, spec.title].join(" › "),
          error: error.split("\n").slice(0, 14).join("\n"),
          attempts: results.length,
        });
      }
    }
  }
  for (const s of suite.suites ?? []) walk(s, here);
};
for (const s of report.suites ?? []) walk(s, []);

const head = `${failures.length} failed · ${passed} passed · ${skipped} skipped`;
console.log(`\n===== Playwright failures: ${head} =====`);
for (const f of failures) {
  console.log(
    `\n[${f.project}] ${f.file}:${f.line} › ${f.title} (${f.attempts} attempt(s))\n${f.error}`,
  );
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [`### Playwright: ${head}`, ""];
  for (const f of failures) {
    md.push(
      `<details><summary><b>[${f.project}]</b> ${f.file}:${f.line} — ${f.title}</summary>`,
      "",
      "```",
      f.error,
      "```",
      "</details>",
      "",
    );
  }
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join("\n"));
}
