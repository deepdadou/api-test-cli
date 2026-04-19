/**
 * HTTP Request Runner - executes API calls with full support for
 * chaining, environment variables, and detailed logging
 */
const axios = require('axios');
const { AssertionEngine } = require('./assertions');
const chalk = require('chalk');

class RequestRunner {
  constructor(envManager, options = {}) {
    this.env = envManager;
    this.options = options;
    this.results = [];
    this.chainContext = {};
  }

  /**
   * Run a single test case
   */
  async runTest(testCase, testFile) {
    const startTime = Date.now();
    const testName = testCase.name || testCase.test || 'Unnamed Test';
    
    const result = {
      name: testName,
      description: testCase.description || '',
      file: testFile,
      status: 'passed',
      assertions: [],
      request: {},
      response: {},
      chain: testCase.chain || [],
      beforeEach: testCase.beforeEach || null,
      error: null,
      startTime,
      endTime: null,
      duration: null,
      output: testCase.output || null, // for chained requests to capture values
    };

    try {
      // Run beforeEach hook if defined
      if (testCase.beforeEach) {
        await this.runBeforeEach(testCase.beforeEach);
      }

      // Interpolate request with chain context
      const interpolated = this.env.interpolateAll(testCase.request, this.chainContext);

      // Make the HTTP request
      const response = await this.executeRequest(interpolated);
      const endTime = Date.now();
      const responseTime = endTime - startTime;

      result.request = {
        method: interpolated.method || 'GET',
        url: interpolated.url,
        headers: interpolated.headers || {},
        data: interpolated.data,
        params: interpolated.params,
      };
      result.response = {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        data: response.data,
        time: responseTime,
      };
      result.endTime = endTime;
      result.duration = responseTime;

      // Extract chain outputs
      if (testCase.output) {
        for (const [varName, jsonPath] of Object.entries(testCase.output)) {
          try {
            const { JSONPath } = require('jsonpath-plus');
            const val = JSONPath({ path: jsonPath, json: response.data });
            this.chainContext[varName] = val[0];
            this.env.setContext(varName, val[0]);
            result.chainOutput = result.chainOutput || {};
            result.chainOutput[varName] = val[0];
          } catch (e) {
            // Ignore extraction errors
          }
        }
      }

      // Run assertions
      if (testCase.assertions && testCase.assertions.length > 0) {
        const engine = new AssertionEngine(response, responseTime);
        const assertResult = engine.run(testCase.assertions);
        
        if (!assertResult.passed) {
          result.status = 'failed';
          result.assertions = assertResult.errors.map(err => ({
            passed: false,
            message: err.message,
            type: err.assertion?.type || 'unknown',
            expected: err.expected,
            actual: err.actual,
          }));
        } else {
          result.assertions = assertResult.errors.length === 0 
            ? [{ passed: true, message: 'All assertions passed' }]
            : [];
        }
      }

      // Run chained tests
      if (testCase.chain && testCase.chain.length > 0) {
        result.chainResults = [];
        for (const chainedTest of testCase.chain) {
          const chainResult = await this.runTest(chainedTest, testFile);
          result.chainResults.push(chainResult);
          if (chainResult.status === 'failed') {
            result.status = 'failed';
          }
        }
      }

    } catch (err) {
      const endTime = Date.now();
      result.endTime = endTime;
      result.duration = endTime - startTime;
      result.status = 'failed';
      result.error = err.message;

      // Check if it's an assertion-like error (network-level assertions)
      if (err.response) {
        result.response = {
          status: err.response.status,
          statusText: err.response.statusText,
          headers: err.response.headers,
          data: err.response.data,
          time: endTime - startTime,
        };

        // If test expected a specific status and got a different one
        if (testCase.assertions) {
          const statusAssert = testCase.assertions.find(a => 
            (typeof a === 'string' && a.startsWith('status:')) || 
            (a && a.status !== undefined)
          );
          if (statusAssert) {
            result.assertions = [{
              passed: false,
              message: `Status code mismatch: expected status assertion, got ${err.response.status} ${err.response.statusText}`,
              type: 'status',
              actual: err.response.status,
            }];
          }
        }
      }
    }

    this.results.push(result);
    return result;
  }

  async executeRequest(req) {
    const config = {
      method: req.method || 'GET',
      url: req.url,
      headers: req.headers || {},
      timeout: req.timeout || 30000,
      validateStatus: () => true, // Don't throw on non-2xx
    };

    if (req.params) {
      config.params = req.params;
    }

    // Support request body
    if (req.body || req.data) {
      config.data = req.body || req.data;
      if (!config.headers['Content-Type']) {
        config.headers['Content-Type'] = 'application/json';
      }
    }

    // Support form data
    if (req.form) {
      const FormData = require('form-data');
      const formData = new FormData();
      for (const [key, value] of Object.entries(req.form)) {
        formData.append(key, value);
      }
      config.data = formData;
      config.headers['Content-Type'] = 'multipart/form-data';
    }

    // Support query string
    if (req.query) {
      config.params = { ...config.params, ...req.query };
    }

    return axios(config);
  }

  async runBeforeEach(hook) {
    // Support simple wait/delay
    if (hook.delay) {
      await new Promise(resolve => setTimeout(resolve, hook.delay));
    }
  }

  /**
   * Run multiple test files
   */
  async runFiles(testFiles) {
    const allResults = [];
    
    for (const file of testFiles) {
      const { loader } = require('./loader');
      const testCases = loader.loadFile(file);
      
      for (const testCase of testCases) {
        const result = await this.runTest(testCase, file);
        allResults.push(result);
      }
    }

    return allResults;
  }

  getResults() {
    return this.results;
  }

  getSummary() {
    const passed = this.results.filter(r => r.status === 'passed').length;
    const failed = this.results.filter(r => r.status === 'failed').length;
    const total = this.results.length;
    const totalTime = this.results.reduce((sum, r) => sum + (r.duration || 0), 0);

    return {
      total,
      passed,
      failed,
      passRate: total > 0 ? ((passed / total) * 100).toFixed(1) + '%' : '0%',
      totalTime,
      results: this.results,
    };
  }
}

module.exports = { RequestRunner };
