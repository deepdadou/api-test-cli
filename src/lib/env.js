/**
 * Environment variables loader and interpolator
 * Supports {{variable}} syntax in test files
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

class EnvManager {
  constructor() {
    this.vars = {};
    this.context = {}; // Stores chain request results
  }

  /**
   * Load .env file and extra vars
   */
  load(envFile, extraVars = []) {
    // Load .env file
    if (fs.existsSync(envFile)) {
      const result = dotenv.parse(fs.readFileSync(envFile, 'utf-8'));
      this.vars = { ...this.vars, ...result };
    }

    // Parse extra --env-var KEY=value arguments
    if (extraVars && extraVars.length > 0) {
      for (const item of extraVars) {
        const [key, ...valueParts] = item.split('=');
        if (key && valueParts.length > 0) {
          this.vars[key.trim()] = valueParts.join('=').trim();
        }
      }
    }

    // Auto-detect common env vars
    this.autoDetect();
  }

  /**
   * Auto-detect environment variables
   */
  autoDetect() {
    // NODE_ENV
    if (!this.vars.NODE_ENV) {
      this.vars.NODE_ENV = process.env.NODE_ENV || 'development';
    }

    // baseUrl
    if (!this.vars.baseUrl) {
      if (this.vars.NODE_ENV === 'production') {
        this.vars.baseUrl = 'https://api.example.com';
      } else {
        this.vars.baseUrl = 'http://localhost:3000';
      }
    }

    // token / apiKey
    if (!this.vars.token && process.env.API_TOKEN) {
      this.vars.token = process.env.API_TOKEN;
    }
    if (!this.vars.apiKey && process.env.API_KEY) {
      this.vars.apiKey = process.env.API_KEY;
    }
  }

  /**
   * Store chain request result (for chained requests)
   */
  setContext(key, value) {
    this.context[key] = value;
  }

  getContext(key) {
    return this.context[key];
  }

  /**
   * Replace {{variable}} in string with actual values
   */
  interpolate(str, extra = {}) {
    if (typeof str !== 'string') return str;

    return str.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
      const trimmed = path.trim();
      
      // Context priority (chain results)
      if (extra[trimmed] !== undefined) {
        return extra[trimmed];
      }
      if (this.context[trimmed] !== undefined) {
        return this.context[trimmed];
      }
      // Environment variables
      if (this.vars[trimmed] !== undefined) {
        return this.vars[trimmed];
      }
      // System env
      if (process.env[trimmed] !== undefined) {
        return process.env[trimmed];
      }
      // Return original if not found
      return match;
    });
  }

  /**
   * Interpolate all values in an object/array
   */
  interpolateAll(obj, extra = {}) {
    if (typeof obj === 'string') {
      return this.interpolate(obj, extra);
    }
    if (Array.isArray(obj)) {
      return obj.map(item => this.interpolateAll(item, extra));
    }
    if (obj !== null && typeof obj === 'object') {
      const result = {};
      for (const [key, value] of Object.entries(obj)) {
        result[this.interpolate(key, extra)] = this.interpolateAll(value, extra);
      }
      return result;
    }
    return obj;
  }

  get(key) {
    return this.vars[key] || this.context[key] || process.env[key];
  }

  getAll() {
    return { ...this.vars, ...this.context };
  }
}

module.exports = { EnvManager };
