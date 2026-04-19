/**
 * Assertion engine for API test results
 * Supports: status, body, headers, jsonPath, responseTime, cookies
 */
const { JSONPath } = require('jsonpath-plus');
const chalk = require('chalk');

class AssertionError extends Error {
  constructor(message, assertion, actual, expected) {
    super(message);
    this.name = 'AssertionError';
    this.assertion = assertion;
    this.actual = actual;
    this.expected = expected;
  }
}

class AssertionEngine {
  constructor(response, responseTime) {
    this.response = response;
    this.responseTime = responseTime;
    this.body = this.parseBody(response.data);
    this.errors = [];
  }

  parseBody(data) {
    if (typeof data === 'string') {
      try {
        return JSON.parse(data);
      } catch {
        return data;
      }
    }
    return data;
  }

  /**
   * Run all assertions for a test case
   */
  run(assertions) {
    if (!assertions || assertions.length === 0) return { passed: true };

    for (const assertion of assertions) {
      try {
        this.runAssertion(assertion);
      } catch (err) {
        this.errors.push(err);
      }
    }

    return {
      passed: this.errors.length === 0,
      errors: this.errors,
      errorCount: this.errors.length,
    };
  }

  runAssertion(assertion) {
    // Support shorthand syntax: `status: 200` or `jsonPath: $.name equals "John"`
    if (typeof assertion === 'string') {
      return this.runStringAssertion(assertion);
    }

    // Object syntax: { status: 200 } or { jsonPath: '$.name', equals: 'John' }
    if (assertion.status !== undefined) {
      this.assertStatus(assertion.status);
    }
    if (assertion.jsonPath !== undefined) {
      this.assertJsonPath(assertion.jsonPath, assertion.equals, assertion.contains, assertion.exists, assertion.matches);
    }
    if (assertion.header !== undefined) {
      this.assertHeader(assertion.header, assertion.equals, assertion.contains, assertion.exists);
    }
    if (assertion.body !== undefined) {
      this.assertBody(assertion.equals, assertion.contains, assertion.matches);
    }
    if (assertion.responseTime !== undefined) {
      this.assertResponseTime(assertion.responseTime, assertion.lessThan);
    }
    if (assertion.cookie !== undefined) {
      this.assertCookie(assertion.cookie, assertion.equals, assertion.exists);
    }
  }

  runStringAssertion(str) {
    const trimmed = str.trim();

    // `status: 200`
    if (trimmed.startsWith('status:')) {
      const code = parseInt(trimmed.split(':')[1].trim());
      return this.assertStatus(code);
    }

    // `jsonPath: $.name equals "John"` or `jsonPath: $.name exists`
    if (trimmed.startsWith('jsonPath:')) {
      const content = trimmed.substring(9).trim();
      
      if (content.includes(' equals ')) {
        const [path, val] = content.split(' equals ').map(s => s.trim());
        const valClean = val.replace(/^["']|["']$/g, '');
        return this.assertJsonPath(path, valClean);
      }
      if (content.includes(' contains ')) {
        const [path, val] = content.split(' contains ').map(s => s.trim());
        const valClean = val.replace(/^["']|["']$/g, '');
        return this.assertJsonPath(path, null, valClean);
      }
      if (content.endsWith(' exists')) {
        const path = content.slice(0, -7).trim();
        return this.assertJsonPath(path, null, null, true);
      }
      if (content.includes(' matches ')) {
        const [path, pattern] = content.split(' matches ').map(s => s.trim());
        return this.assertJsonPath(path, null, null, null, pattern);
      }
      // Default: just check path exists
      return this.assertJsonPath(content, null, null, true);
    }

    // `header: Content-Type contains application/json`
    if (trimmed.startsWith('header:')) {
      const content = trimmed.substring(7).trim();
      if (content.includes(' contains ')) {
        const [name, val] = content.split(' contains ').map(s => s.trim());
        const valClean = val.replace(/^["']|["']$/g, '');
        return this.assertHeader(name, null, valClean);
      }
      if (content.includes(' equals ')) {
        const [name, val] = content.split(' equals ').map(s => s.trim());
        const valClean = val.replace(/^["']|["']$/g, '');
        return this.assertHeader(name, valClean);
      }
      return this.assertHeader(content, null, null, true);
    }

    // `responseTime: < 500`
    if (trimmed.startsWith('responseTime:')) {
      const content = trimmed.substring(13).trim();
      if (content.startsWith('< ')) {
        const ms = parseInt(content.slice(2).trim());
        return this.assertResponseTime(null, ms);
      }
      const ms = parseInt(content);
      return this.assertResponseTime(ms);
    }
  }

  assertStatus(expected) {
    const actual = this.response.status;
    if (actual !== expected) {
      throw new AssertionError(
        `Status code mismatch: expected ${expected}, got ${actual}`,
        { type: 'status', expected, actual }
      );
    }
    return true;
  }

  assertJsonPath(path, equals = null, contains = null, exists = false, matches = null) {
    let results;
    try {
      results = JSONPath({ path, json: this.body });
    } catch (err) {
      throw new AssertionError(
        `JSONPath error for '${path}': ${err.message}`,
        { type: 'jsonPath', path, error: err.message }
      );
    }

    if (exists) {
      if (results === null || results === undefined || results.length === 0) {
        throw new AssertionError(
          `JSONPath '${path}' does not exist or is null/undefined`,
          { type: 'jsonPath', path, expected: 'exists' }
        );
      }
      return true;
    }

    if (equals !== null) {
      const actual = results[0];
      if (String(actual) !== String(equals)) {
        throw new AssertionError(
          `JSONPath '${path}' value mismatch: expected "${equals}", got "${actual}"`,
          { type: 'jsonPath', path, expected: equals, actual }
        );
      }
      return true;
    }

    if (contains !== null) {
      const actual = results[0];
      if (String(actual).indexOf(contains) === -1) {
        throw new AssertionError(
          `JSONPath '${path}' does not contain "${contains}" (got: "${actual}")`,
          { type: 'jsonPath', path, expected: `contains "${contains}"`, actual }
        );
      }
      return true;
    }

    if (matches !== null) {
      const actual = results[0];
      const regex = new RegExp(matches);
      if (!regex.test(String(actual))) {
        throw new AssertionError(
          `JSONPath '${path}' does not match /${matches}/ (got: "${actual}")`,
          { type: 'jsonPath', path, expected: `matches /${matches}/`, actual }
        );
      }
      return true;
    }

    return true;
  }

  assertHeader(name, equals = null, contains = null, exists = false) {
    const actual = this.response.headers?.[name.toLowerCase()] || this.response.headers?.[name];
    
    if (exists) {
      if (actual === undefined) {
        throw new AssertionError(
          `Header '${name}' not found in response`,
          { type: 'header', name, expected: 'exists' }
        );
      }
      return true;
    }

    if (equals !== null) {
      if (String(actual).toLowerCase() !== String(equals).toLowerCase()) {
        throw new AssertionError(
          `Header '${name}' mismatch: expected "${equals}", got "${actual}"`,
          { type: 'header', name, expected: equals, actual }
        );
      }
      return true;
    }

    if (contains !== null) {
      if (String(actual).indexOf(contains) === -1) {
        throw new AssertionError(
          `Header '${name}' does not contain "${contains}" (got: "${actual}")`,
          { type: 'header', name, expected: `contains "${contains}"`, actual }
        );
      }
      return true;
    }

    return true;
  }

  assertBody(equals = null, contains = null, matches = null) {
    const bodyStr = typeof this.body === 'string' ? this.body : JSON.stringify(this.body);

    if (equals !== null) {
      const eq = typeof this.body === 'string' ? equals : JSON.stringify(JSON.parse(equals));
      if (bodyStr !== eq) {
        throw new AssertionError(
          `Body mismatch`,
          { type: 'body', expected: equals, actual: bodyStr.substring(0, 200) }
        );
      }
      return true;
    }

    if (contains !== null) {
      if (bodyStr.indexOf(contains) === -1) {
        throw new AssertionError(
          `Body does not contain "${contains}"`,
          { type: 'body', expected: `contains "${contains}"`, actual: bodyStr.substring(0, 200) }
        );
      }
      return true;
    }

    if (matches !== null) {
      const regex = new RegExp(matches);
      if (!regex.test(bodyStr)) {
        throw new AssertionError(
          `Body does not match /${matches}/`,
          { type: 'body', expected: `matches /${matches}/`, actual: bodyStr.substring(0, 200) }
        );
      }
      return true;
    }

    return true;
  }

  assertResponseTime(equals = null, lessThan = null) {
    if (lessThan !== null) {
      if (this.responseTime > lessThan) {
        throw new AssertionError(
          `Response time ${this.responseTime}ms exceeds limit ${lessThan}ms`,
          { type: 'responseTime', actual: this.responseTime, expected: `< ${lessThan}ms` }
        );
      }
      return true;
    }
    if (equals !== null) {
      if (Math.abs(this.responseTime - equals) > 50) {
        throw new AssertionError(
          `Response time mismatch: expected ~${equals}ms, got ${this.responseTime}ms`,
          { type: 'responseTime', actual: this.responseTime, expected: equals }
        );
      }
      return true;
    }
    return true;
  }

  assertCookie(name, equals = null, exists = false) {
    const cookies = this.response.headers?.['set-cookie'] || [];
    const cookieStr = Array.isArray(cookies) ? cookies.join('; ') : cookies;
    
    if (exists) {
      if (cookieStr.indexOf(name) === -1) {
        throw new AssertionError(
          `Cookie '${name}' not found in response`,
          { type: 'cookie', name, expected: 'exists' }
        );
      }
      return true;
    }

    if (equals !== null) {
      const match = cookieStr.match(new RegExp(`${name}=([^;]+)`));
      const actual = match ? match[1] : null;
      if (actual !== equals) {
        throw new AssertionError(
          `Cookie '${name}' mismatch: expected "${equals}", got "${actual}"`,
          { type: 'cookie', name, expected: equals, actual }
        );
      }
      return true;
    }

    return true;
  }
}

module.exports = { AssertionEngine, AssertionError };
