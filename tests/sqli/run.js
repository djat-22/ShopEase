#!/usr/bin/env node
// CLI for the ShopEase SQLi test runner.
// Usage:
//   node tests/sqli/run.js all
//   node tests/sqli/run.js category union
//   node tests/sqli/run.js case TC-001
//   node tests/sqli/run.js rerun-failed
//   node tests/sqli/run.js list
//   node tests/sqli/run.js reports

const runner = require('../../backend/testing/runner');

async function main() {
  const [command = 'all', ...args] = process.argv.slice(2);
  let report;

  switch (command) {
    case 'all':
      report = await runner.runAll();
      break;
    case 'category':
      if (!args[0]) throw new Error('category name required');
      report = await runner.runCategory(args[0]);
      break;
    case 'case':
      if (!args[0]) throw new Error('test ID required');
      report = await runner.runByIds([args[0]]);
      break;
    case 'rerun-failed':
      report = await runner.rerunFailed();
      break;
    case 'list':
      console.log(JSON.stringify(runner.listCases({ category: args[0] }), null, 2));
      return;
    case 'reports':
      console.log(JSON.stringify(runner.listReports(), null, 2));
      return;
    case 'report':
      console.log(JSON.stringify(runner.getReport(args[0]), null, 2));
      return;
    default:
      throw new Error(`Unknown command: ${command}`);
  }

  if (!report.results) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(`Report: ${report.id} (${report.filename})`);
  console.log(`Total ${report.total} | PASS ${report.passed} | FAIL ${report.failed}`);
  console.log('By category:', JSON.stringify(report.byCategory));
  for (const row of report.results.filter(item => item.status === 'FAIL')) {
    console.log(`FAIL ${row.testId} ${row.name} -> ${row.failures.join('; ')}`);
  }
}

main().catch(err => {
  console.error(`[runner] ${err.message}`);
  process.exitCode = 1;
});
