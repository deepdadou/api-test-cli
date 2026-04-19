/**
 * Test file loader - supports YAML and JSON formats
 * Loads test suites from files with variable interpolation
 */
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const glob = require('glob');

class TestLoader {
  constructor(envManager) {
    this.env = envManager;
  }

  /**
   * Load test files matching a glob pattern
   */
  load(pattern) {
    const files = glob.sync(pattern);
    if (files.length === 0) {
      throw new Error(`No test files found matching: ${pattern}`);
    }
    return files;
  }

  /**
   * Load a single test file (YAML or JSON)
   */
  loadFile(filePath) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Test file not found: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const ext = path.extname(filePath).toLowerCase();

    let data;
    if (ext === '.yml' || ext === '.yaml') {
      data = yaml.load(content);
    } else if (ext === '.json') {
      data = JSON.parse(content);
    } else {
      throw new Error(`Unsupported file format: ${ext}. Use .yml, .yaml, or .json`);
    }

    return this.parseTestData(data);
  }

  /**
   * Parse loaded data into test cases
   * Supports both single test and test suites
   */
  parseTestData(data) {
    // Single test case
    if (data.request) {
      return [this.normalizeTestCase(data)];
    }

    // Test suite (collection)
    if (data.tests && Array.isArray(data.tests)) {
      return data.tests.map(tc => this.normalizeTestCase(tc));
    }

    // Test suite with name (collection)
    if (data.name && (data.tests || data.cases)) {
      const cases = data.tests || data.cases;
      return cases.map(tc => this.normalizeTestCase({ ...tc, suite: data.name }));
    }

    // Array of tests
    if (Array.isArray(data)) {
      return data.map(tc => this.normalizeTestCase(tc));
    }

    throw new Error('Invalid test file format');
  }

  /**
   * Normalize a test case to a consistent internal format
   */
  normalizeTestCase(tc) {
    return {
      name: tc.name || tc.test || 'Unnamed Test',
      description: tc.description || '',
      suite: tc.suite || null,
      request: this.normalizeRequest(tc.request || tc.httpRequest || {}),
      assertions: this.normalizeAssertions(tc.assertions || tc.assert || []),
      chain: (tc.chain || []).map(ch => this.normalizeTestCase(ch)),
      output: tc.output || tc.save || null,
      beforeEach: tc.beforeEach || null,
      enabled: tc.enabled !== false,
      tags: tc.tags || [],
      _raw: tc,
    };
  }

  /**
   * Normalize HTTP request format
   * Supports: { method, url, ... } or shorthand { get, post, ... }
   */
  normalizeRequest(req) {
    // Short-form: { get: '/url' } or { post: { url: '/url', body: {} } }
    if (!req.method && !req.url) {
      const methods = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
      for (const m of methods) {
        if (req[m]) {
          const val = req[m];
          return {
            method: m.toUpperCase(),
            url: typeof val === 'string' ? val : val.url,
            headers: typeof val === 'object' ? val.headers : {},
            body: typeof val === 'object' ? val.body || val.data : undefined,
            params: typeof val === 'object' ? val.params : undefined,
          };
        }
      }
    }

    return {
      method: (req.method || 'GET').toUpperCase(),
      url: req.url || req.uri || '',
      headers: req.headers || {},
      body: req.body || req.data || undefined,
      params: req.params || req.query || undefined,
      timeout: req.timeout || 30000,
      form: req.form || undefined,
    };
  }

  /**
   * Normalize assertions to consistent format
   */
  normalizeAssertions(assertions) {
    if (!assertions || assertions.length === 0) return [];
    
    return assertions.map(a => {
      // String format: 'status: 200'
      if (typeof a === 'string') {
        return a;
      }
      // Already normalized object
      if (typeof a === 'object') {
        return a;
      }
      return a;
    });
  }
}

module.exports = { TestLoader };
