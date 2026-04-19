/**
 * api-test run command
 * Executes test suites with environment loading, reporting, and live output
 */
const path = require('path');
const fs = require('fs');
const chalk = require('chalk');
const Table = require('cli-table3');
const { EnvManager } = require('../lib/env');
const { TestLoader } = require('../lib/loader');
const { RequestRunner } = require('../lib/runner');
const { Reporter } = require('../lib/reporter');

async function runCommand(pattern, options) {
  const silent = options.silent || false;
  const envFile = options.env || '.env';
  const reportFormat = options.report || 'both';
  const outputDir = options.output || 'reports';
  const extraVars = options.envVar || [];

  // Banner
  if (!silent) {
    console.log(chalk.bold('\n🧪 Running API Tests...\n'));
  }

  // Load environment
  const env = new EnvManager();
  env.load(envFile, extraVars);

  // Load tests
  const loader = new TestLoader(env);
  let testFiles;
  try {
    testFiles = loader.load(pattern);
  } catch (err) {
    console.error(chalk.red(`\n❌ Error: ${err.message}`));
    process.exit(1);
  }

  if (!silent) {
    console.log(chalk.gray(`📁 Found ${testFiles.length} test file(s):`));
    testFiles.forEach(f => console.log(chalk.gray(`   - ${f}`)));
    console.log('');
  }

  // Run tests
  const runner = new RequestRunner(env, { silent });
  const startTime = Date.now();

  for (const file of testFiles) {
    try {
      const testCases = loader.loadFile(file);
      
      if (!silent) {
        console.log(chalk.cyan(`\n▶ Running: ${path.basename(file)}`));
      }

      for (const testCase of testCases) {
        if (!testCase.enabled) {
          if (!silent) console.log(chalk.gray(`  ⏭  SKIP  ${testCase.name}`));
          continue;
        }
        const result = await runner.runTest(testCase, file);
        printResult(result, silent);
      }
    } catch (err) {
      console.error(chalk.red(`\n❌ Failed to load ${file}: ${err.message}`));
    }
  }

  const totalTime = Date.now() - startTime;
  const summary = runner.getSummary();

  // Print summary
  printSummary(summary, totalTime, silent);

  // Generate reports
  try {
    const reporter = new Reporter({ outputDir });
    const reportPath = await reporter.generate(summary, reportFormat);
    if (!silent) {
      console.log(chalk.green(`\n📊 Reports saved:`));
      if (reportPath.json) console.log(chalk.gray(`   JSON: ${reportPath.json}`));
      if (reportPath.html) console.log(chalk.gray(`   HTML: ${reportPath.html}`));
    }
  } catch (err) {
    if (!silent) console.error(chalk.yellow(`⚠ Report generation failed: ${err.message}`));
  }

  // Exit with proper code
  process.exit(summary.failed > 0 ? 1 : 0);
}

function printResult(result, silent) {
  if (silent) return;

  const icon = result.status === 'passed' ? '✅' : '❌';
  const color = result.status === 'passed' ? chalk.green : chalk.red;
  const statusLabel = result.status === 'passed' ? 'PASS' : 'FAIL';

  console.log(color(`  ${icon} ${statusLabel}  ${result.name}`));
  
  if (result.description) {
    console.log(chalk.gray(`     ${result.description}`));
  }

  if (result.duration) {
    console.log(chalk.gray(`     ⏱  ${result.duration}ms`));
  }

  if (result.status === 'failed' && result.error) {
    console.log(chalk.red(`     ⚠  ${result.error}`));
  }

  // Print assertion errors
  if (result.assertions && result.assertions.length > 0) {
    for (const a of result.assertions) {
      if (!a.passed) {
        console.log(chalk.red(`     ✗ ${a.message}`));
      }
    }
  }

  // Print chain outputs
  if (result.chainOutput) {
    for (const [key, val] of Object.entries(result.chainOutput)) {
      const displayVal = typeof val === 'object' ? JSON.stringify(val) : String(val);
      console.log(chalk.gray(`     📤 ${key} = ${displayVal.substring(0, 100)}`));
    }
  }

  // Print nested chain results
  if (result.chainResults) {
    for (const cr of result.chainResults) {
      printResult(cr, silent);
    }
  }
}

function printSummary(summary, totalTime, silent) {
  if (silent) return;

  console.log('\n' + chalk.bold('─'.repeat(50)));
  console.log(chalk.bold('  TEST SUMMARY'));
  console.log(chalk.bold('─'.repeat(50)));
  
  const table = new Table({
    head: ['Metric', 'Value'],
    colWidths: [25, 20],
    style: { border: [], head: [] },
  });

  table.push(
    ['Total', summary.total.toString()],
    [chalk.green('Passed'), summary.passed.toString()],
    [chalk.red('Failed'), summary.failed.toString()],
    ['Pass Rate', summary.passRate],
    ['Total Time', `${totalTime}ms`],
  );

  console.log(table.toString());

  if (summary.failed > 0) {
    console.log(chalk.red(`\n❌ ${summary.failed} test(s) failed. Fix them and re-run.\n`));
  } else {
    console.log(chalk.green(`\n✅ All tests passed!\n`));
  }
}

module.exports = { runCommand };
