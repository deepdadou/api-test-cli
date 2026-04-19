/**
 * api-test mock command
 * Serves a mock API server based on YAML/JSON config
 */
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const chalk = require('chalk');

async function mockCommand(options) {
  const port = parseInt(options.port) || 3001;
  const configFile = options.config || 'mocks/api-mock.yml';
  const verbose = options.verbose || false;

  // Load mock config
  let config;
  try {
    if (!fs.existsSync(configFile)) {
      console.error(chalk.red(`\n❌ Mock config file not found: ${configFile}`));
      process.exit(1);
    }
    const content = fs.readFileSync(configFile, 'utf-8');
    const ext = path.extname(configFile).toLowerCase();
    config = (ext === '.json') ? JSON.parse(content) : yaml.load(content);
  } catch (err) {
    console.error(chalk.red(`\n❌ Failed to load mock config: ${err.message}`));
    process.exit(1);
  }

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Request logger middleware
  if (verbose) {
    app.use((req, res, next) => {
      const ts = new Date().toISOString();
      console.log(chalk.gray(`[${ts}] ${req.method} ${req.path}`));
      next();
    });
  }

  // Register all routes from config
  const routes = config.routes || [];
  let routeCount = 0;

  for (const route of routes) {
    const method = (route.method || 'GET').toLowerCase();
    const routePath = route.path.startsWith('/') ? route.path : '/' + route.path;
    const status = route.response?.status || 200;
    const delay = route.delay || 0;

    app[method](routePath, async (req, res) => {
      if (delay > 0) {
        await new Promise(r => setTimeout(r, delay));
      }

      // Apply dynamic response logic
      let body = route.response?.body;
      let headers = route.response?.headers || {};

      // Support path params extraction
      if (body && typeof body === 'object') {
        body = JSON.parse(JSON.stringify(body).replace(/:(\w+)/g, (_, key) => {
          return req.params[key] || `:${key}`;
        }));
      }

      // Support function responses (Pro feature note)
      if (typeof route.response === 'function') {
        const result = route.response(req, res, config);
        res.status(status).json(result);
        return;
      }

      // Set headers
      for (const [key, val] of Object.entries(headers)) {
        res.setHeader(key, val);
      }

      // Log the request
      console.log(chalk.cyan(`  ${req.method} ${req.path} → ${status}`));

      res.status(status).send(body);
      routeCount++;
    });
  }

  // Support request/response callback for advanced use (Pro)
  if (config.onRequest) {
    app.use((req, res, next) => {
      try {
        eval(config.onRequest)(req, res, next);
      } catch (e) {
        next();
      }
    });
  }

  // Default 404 handler
  app.use((req, res) => {
    console.log(chalk.yellow(`  ${req.method} ${req.path} → 404 (no mock defined)`));
    res.status(404).json({ error: 'Not Found', path: req.path });
  });

  // Error handler
  app.use((err, req, res, _next) => {
    console.error(chalk.red(`  Error: ${err.message}`));
    res.status(500).json({ error: err.message });
  });

  // Start server
  const server = app.listen(port, () => {
    console.log(chalk.cyan(`
  🚀 Mock API Server started!

  📍 URL:       http://localhost:${port}
  📁 Config:    ${configFile}
  📋 Routes:    ${routes.length} registered
  
  `));

    if (routes.length > 0) {
      console.log(chalk.bold('Available endpoints:'));
      for (const r of routes) {
        console.log(chalk.gray(`  ${r.method.padEnd(8)} http://localhost:${port}${r.path}`));
      }
      console.log('');
    }

    console.log(chalk.gray('Press Ctrl+C to stop the server.\n'));
  });

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log(chalk.yellow('\n\n👋 Shutting down mock server...'));
    server.close(() => {
      console.log(chalk.green('✅ Server stopped.'));
      process.exit(0);
    });
  });

  return server;
}

module.exports = { mockCommand };
