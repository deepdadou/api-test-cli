/**
 * api-test report command
 * Generates HTML report from existing JSON test results
 */
const fs = require('fs');
const path = require('path');
const chalk = require('chalk');
const { Reporter } = require('../lib/reporter');

async function reportCommand(resultFile, options) {
  const outputFile = options.output || 'reports/report.html';

  // Load JSON result
  if (!fs.existsSync(resultFile)) {
    console.error(chalk.red(`\n❌ Result file not found: ${resultFile}`));
    console.error(chalk.gray(`\nRun 'api-test run' first to generate results, then use this command.\n`));
    process.exit(1);
  }

  let data;
  try {
    data = JSON.parse(fs.readFileSync(resultFile, 'utf-8'));
  } catch (err) {
    console.error(chalk.red(`\n❌ Invalid JSON: ${err.message}`));
    process.exit(1);
  }

  // If data is a raw array of results, wrap it
  if (Array.isArray(data)) {
    data = { results: data, summary: computeSummary(data) };
  }

  const reporter = new Reporter({ outputDir: path.dirname(outputFile) });
  const reportPath = await reporter.generate(data, 'html', path.basename(outputFile));

  console.log(chalk.green(`\n✅ Report generated: ${reportPath.html}\n`));
}

function computeSummary(results) {
  const passed = results.filter(r => r.status === 'passed').length;
  const failed = results.filter(r => r.status === 'failed').length;
  const totalTime = results.reduce((sum, r) => sum + (r.duration || 0), 0);
  return {
    total: results.length,
    passed,
    failed,
    passRate: results.length > 0 ? ((passed / results.length) * 100).toFixed(1) + '%' : '0%',
    totalTime,
    results,
  };
}

module.exports = { reportCommand };
