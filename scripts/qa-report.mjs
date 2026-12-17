#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const REPORTS_DIR = path.join(ROOT, "qa", "reports");
const HISTORY_CSV = path.join(REPORTS_DIR, "history.csv");
const PLAYWRIGHT_JSON = path.join(ROOT, "test-results", "playwright-results.json");
const VITEST_JSON = path.join(ROOT, "test-results", "vitest-results.json");

function getGitSha() {
  try {
    return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

function summarizePlaywright(filePath) {
  if (!fs.existsSync(filePath)) {
    return { passed: 0, failed: 0, skipped: 0, suites: [] };
  }
  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const suites = [];

  function walkSuite(suite, parentTitle = "") {
    const title = parentTitle ? `${parentTitle} > ${suite.title}` : suite.title;
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const lastResult = test.results?.[test.results.length - 1];
        const status = lastResult?.status ?? test.status ?? "unknown";
        if (status === "passed" || status === "expected") passed += 1;
        else if (status === "skipped") skipped += 1;
        else failed += 1;

        suites.push({
          file: suite.file ?? spec.file ?? "",
          title: `${title} > ${spec.title}`,
          project: test.projectName ?? "default",
          status,
          durationMs: lastResult?.duration ?? 0,
        });
      }
    }
    for (const child of suite.suites ?? []) {
      walkSuite(child, title);
    }
  }

  for (const s of data.suites ?? []) {
    walkSuite(s);
  }
  return { passed, failed, skipped, suites };
}

function summarizeVitest(filePath) {
  if (!fs.existsSync(filePath)) {
    return { passed: 0, failed: 0, skipped: 0, files: [] };
  }
  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const passed = data.numPassedTests ?? 0;
  const failed = data.numFailedTests ?? 0;
  const skipped = (data.numPendingTests ?? 0) + (data.numTodoTests ?? 0);
  const files = (data.testResults ?? []).map((tr) => ({
    name: path.relative(ROOT, tr.name),
    status: tr.status,
    numPassing: tr.assertionResults?.filter((a) => a.status === "passed").length ?? 0,
    numFailing: tr.assertionResults?.filter((a) => a.status === "failed").length ?? 0,
    numSkipped: tr.assertionResults?.filter((a) => a.status === "pending" || a.status === "skipped").length ?? 0,
  }));
  return { passed, failed, skipped, files };
}

function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const dateStr = new Date().toISOString().slice(0, 10);
  const sha = getGitSha();
  const envName = process.env.QA_ENV ?? "local-prod";

  const vitest = summarizeVitest(VITEST_JSON);
  const playwright = summarizePlaywright(PLAYWRIGHT_JSON);

  const totalPassed = vitest.passed + playwright.passed;
  const totalFailed = vitest.failed + playwright.failed;
  const totalSkipped = vitest.skipped + playwright.skipped;

  const summary = {
    generatedAt: new Date().toISOString(),
    date: dateStr,
    sha,
    env: envName,
    totals: {
      passed: totalPassed,
      failed: totalFailed,
      skipped: totalSkipped,
    },
    vitest,
    playwright,
  };

  const jsonOut = path.join(REPORTS_DIR, `${dateStr}-qa-run.json`);
  fs.writeFileSync(jsonOut, JSON.stringify(summary, null, 2) + "\n", "utf8");

  if (!fs.existsSync(HISTORY_CSV)) {
    fs.writeFileSync(HISTORY_CSV, "date,sha,env,passed,failed,skipped\n", "utf8");
  }
  const existingLines = fs.readFileSync(HISTORY_CSV, "utf8").trim().split(/\r?\n/);
  const row = `${dateStr},${sha},${envName},${totalPassed},${totalFailed},${totalSkipped}`;
  if (existingLines[existingLines.length - 1] !== row) {
    fs.appendFileSync(HISTORY_CSV, row + "\n", "utf8");
  }

  console.log(`QA summary generated: ${path.relative(ROOT, jsonOut)}`);
  console.log(`Totals -> passed=${totalPassed}, failed=${totalFailed}, skipped=${totalSkipped}`);
}

main();
