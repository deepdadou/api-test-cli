/**
 * Main entry point - CLI command router
 */
const { Command } = require('commander');
const chalk = require('chalk');
const { runCommand } = require('./commands/run');
const { initCommand } = require('./commands/init');
const { mockCommand } = require('./commands/mock');
const { reportCommand } = require('./commands/report');

const program = new Command();

program
  .name('api-test')
  .description('🛠️  Postman-like CLI API testing tool for developers and CI/CD')
  .version('1.0.0');

program
  .command('run')
  .description('Run API test suite (YAML/JSON files)')
  .argument('[pattern]', 'Glob pattern for test files', 'tests/**/*.yml')
  .option('-e, --env <file>', 'Environment file (.env)', '.env')
  .option('-r, --report <format>', 'Report format: html | json | both', 'both')
  .option('-o, --output <dir>', 'Report output directory', 'reports')
  .option('-s, --silent', 'Silent mode (no console output)', false)
  .option('--env-var <vars...>', 'Extra environment variables (KEY=value)')
  .action(runCommand);

program
  .command('init')
  .description('Initialize a new API test project')
  .argument('[name]', 'Project name', 'my-api-tests')
  .action(initCommand);

program
  .command('mock')
  .description('Start a mock API server')
  .option('-p, --port <port>', 'Server port', '3001')
  .option('-c, --config <file>', 'Mock config file', 'mocks/api-mock.yml')
  .option('--verbose', 'Verbose logging')
  .action(mockCommand);

program
  .command('report')
  .description('Generate test report from existing JSON results')
  .argument('[resultFile]', 'JSON result file', 'reports/results.json')
  .option('-o, --output <file>', 'Output HTML file', 'reports/report.html')
  .action(reportCommand);

// Colorful banner
function showBanner() {
  console.log(chalk.cyan(`
  ███████╗ ██████╗ ██████╗ ███████╗██╗   ██╗
  ██╔════╝██╔═══██╗██╔══██╗██╔════╝██║   ██║
  █████╗  ██║   ██║██████╔╝█████╗  ██║   ██║
  ██╔══╝  ██║   ██║██╔══██╗██╔══╝  ╚██╗ ██╔╝
  ██║     ╚██████╔╝██║  ██║███████╗ ╚████╔╝ 
  ╚═╝      ╚═════╝ ╚═╝  ╚═╝╚══════╝  ╚═══╝  
  `));
  console.log(chalk.gray('  CLI API Testing Tool v1.0.0 | @mazhu/api-test\n'));
}

// Handle unhandled errors
process.on('uncaughtException', (err) => {
  console.error(chalk.red(`\n❌ Unhandled error: ${err.message}`));
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  console.error(chalk.red(`\n❌ Unhandled rejection: ${err.message}`));
  process.exit(1);
});

program.addHelpText('beforeAll', showBanner());

program.parse();
