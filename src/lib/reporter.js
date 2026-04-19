/**
 * Test Report Generator
 * Generates HTML and JSON reports from test results
 */
const fs = require('fs');
const path = require('path');
const ejs = require('ejs');

const HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>API Test Report - <%= timestamp %></title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f7fa; color: #333; line-height: 1.6; }
    .container { max-width: 1200px; margin: 0 auto; padding: 24px; }
    
    /* Header */
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 32px; border-radius: 12px; margin-bottom: 24px; }
    .header h1 { font-size: 28px; margin-bottom: 8px; }
    .header .meta { opacity: 0.85; font-size: 14px; }
    
    /* Summary Cards */
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .card { background: white; padding: 24px; border-radius: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); text-align: center; }
    .card .value { font-size: 36px; font-weight: 700; color: #667eea; }
    .card .label { color: #888; font-size: 13px; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
    .card.passed .value { color: #22c55e; }
    .card.failed .value { color: #ef4444; }
    .card.time .value { color: #f59e0b; font-size: 24px; }
    
    /* Results */
    .section-title { font-size: 18px; font-weight: 600; margin-bottom: 16px; color: #444; }
    .test { background: white; border-radius: 10px; margin-bottom: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
    .test-header { padding: 16px 20px; display: flex; align-items: center; gap: 12px; cursor: pointer; transition: background 0.15s; }
    .test-header:hover { background: #f8fafc; }
    .test-icon { font-size: 20px; }
    .test-name { flex: 1; font-weight: 600; font-size: 15px; }
    .test-status { padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; text-transform: uppercase; }
    .test-status.passed { background: #dcfce7; color: #16a34a; }
    .test-status.failed { background: #fee2e2; color: #dc2626; }
    .test-time { color: #888; font-size: 13px; }
    .test-file { color: #aaa; font-size: 12px; }
    
    /* Test Details */
    .test-details { display: none; padding: 0 20px 20px; border-top: 1px solid #eee; }
    .test-details.open { display: block; }
    .detail-section { margin-top: 16px; }
    .detail-section h4 { font-size: 13px; color: #888; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; }
    
    /* Request/Response */
    .req-res { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    @media (max-width: 768px) { .req-res { grid-template-columns: 1fr; } }
    .box { background: #f8fafc; border-radius: 8px; padding: 14px; font-size: 13px; }
    .box-header { font-weight: 600; margin-bottom: 10px; display: flex; align-items: center; gap: 6px; }
    .box-header.method { color: #667eea; }
    .box-header.url { color: #333; font-size: 12px; word-break: break-all; }
    .kv { display: flex; gap: 8px; margin-bottom: 4px; font-size: 12px; }
    .kv-key { color: #888; min-width: 100px; }
    .kv-val { color: #333; word-break: break-all; }
    pre { background: #1e293b; color: #e2e8f0; padding: 12px; border-radius: 6px; overflow-x: auto; font-size: 12px; max-height: 300px; }
    
    /* Assertions */
    .assertions { display: flex; flex-direction: column; gap: 6px; }
    .assert { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 6px; font-size: 13px; }
    .assert.pass { background: #f0fdf4; color: #15803d; }
    .assert.fail { background: #fef2f2; color: #b91c1c; }
    .assert-msg { flex: 1; }
    
    /* Chain */
    .chain-results { margin-top: 16px; border-left: 3px solid #e2e8f0; padding-left: 16px; }
    .chain-header { font-size: 12px; color: #888; text-transform: uppercase; margin-bottom: 8px; }
    
    /* Footer */
    .footer { text-align: center; color: #aaa; font-size: 12px; margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0; }
    .footer a { color: #667eea; text-decoration: none; }

    /* Filter tabs */
    .filters { display: flex; gap: 8px; margin-bottom: 16px; }
    .filter-btn { padding: 6px 16px; border-radius: 20px; border: 1px solid #ddd; background: white; cursor: pointer; font-size: 13px; transition: all 0.15s; }
    .filter-btn:hover { border-color: #667eea; }
    .filter-btn.active { background: #667eea; color: white; border-color: #667eea; }

    /* Error banner */
    .error-banner { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 12px 16px; color: #991b1b; font-size: 13px; margin-top: 12px; }
    
    /* Expand arrow */
    .expand-arrow { transition: transform 0.2s; font-size: 12px; color: #ccc; }
    .expand-arrow.rotated { transform: rotate(90deg); }
  </style>
</head>
<body>
<div class="container">

  <!-- Header -->
  <div class="header">
    <h1>🧪 API Test Report</h1>
    <div class="meta">@mazhu/api-test | Generated <%= timestamp %></div>
  </div>

  <!-- Summary -->
  <div class="summary">
    <div class="card">
      <div class="value"><%= summary.total %></div>
      <div class="label">Total Tests</div>
    </div>
    <div class="card passed">
      <div class="value"><%= summary.passed %></div>
      <div class="label">Passed</div>
    </div>
    <div class="card failed">
      <div class="value"><%= summary.failed %></div>
      <div class="label">Failed</div>
    </div>
    <div class="card">
      <div class="value" style="color:<%= passRateColor %>"><%= summary.passRate %></div>
      <div class="label">Pass Rate</div>
    </div>
    <div class="card time">
      <div class="value"><%= summary.totalTime %>ms</div>
      <div class="label">Total Time</div>
    </div>
  </div>

  <!-- Filters -->
  <div class="filters">
    <button class="filter-btn active" onclick="filterTests('all')">All</button>
    <button class="filter-btn" onclick="filterTests('passed')">✅ Passed</button>
    <button class="filter-btn" onclick="filterTests('failed')">❌ Failed</button>
  </div>

  <!-- Results -->
  <div class="section-title">Test Results</div>
  <div id="results">
  {{RESULTS_PLACEHOLDER}}
  </div>

  <div class="footer">
    Generated by <a href="https://github.com/deepdadou/api-test">@mazhu/api-test</a> v1.0.0
  </div>
</div>

<script>
function toggleDetails(idx) {
  const el = document.getElementById('details' + idx);
  const arrow = document.getElementById('arrow' + idx);
  el.classList.toggle('open');
  arrow.classList.toggle('rotated');
}

function filterTests(status) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  document.querySelectorAll('.test').forEach(t => {
    if (status === 'all' || t.dataset.status === status) {
      t.style.display = '';
    } else {
      t.style.display = 'none';
    }
  });
}
</script>
</body>
</html>
`;

class Reporter {
  constructor(options = {}) {
    this.outputDir = options.outputDir || 'reports';
  }

  async generate(summary, formats = 'both', filename = null) {
    const results = summary.results || [];
    const timestamp = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
    const passRateNum = parseFloat(summary.passRate) || 0;
    const passRateColor = passRateNum >= 80 ? '#22c55e' : passRateNum >= 50 ? '#f59e0b' : '#ef4444';

    const data = {
      results,
      summary: {
        total: summary.total || results.length,
        passed: summary.passed || results.filter(r => r.status === 'passed').length,
        failed: summary.failed || results.filter(r => r.status === 'failed').length,
        passRate: summary.passRate || '0%',
        totalTime: summary.totalTime || results.reduce((s, r) => s + (r.duration || 0), 0),
      },
      timestamp,
      passRateColor,
    };

    // Ensure output dir exists
    fs.mkdirSync(this.outputDir, { recursive: true });

    const paths = {};

    const formatsArr = Array.isArray(formats) ? formats : formats.split(',').map(f => f.trim());

    if (formatsArr.includes('json') || formatsArr.includes('both')) {
      const jsonPath = path.join(this.outputDir, filename ? filename.replace('.html', '.json') : `results-${this.dateTag()}.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2));
      paths.json = jsonPath;
    }

    if (formatsArr.includes('html') || formatsArr.includes('both')) {
      const htmlPath = path.join(this.outputDir, filename || `report-${this.dateTag()}.html`);
      const html = this.generateHTML(data);
      fs.writeFileSync(htmlPath, html);
      paths.html = htmlPath;
    }

    return paths;
  }

  generateHTML(data) {
    // Simple EJS rendering without include support (chain_partial is embedded)
    const chainPartialHtml = (results, depth) => {
      return results.map(r => `
        <div class="test" style="margin-left:${(depth-1)*12}px;border-left:${depth}px solid #e2e8f0;padding-left:12px;margin-bottom:8px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
            <span>${r.status === 'passed' ? '✅' : '❌'}</span>
            <strong>${r.name}</strong>
            <span style="font-size:12px;color:#888">${r.status}</span>
            <span style="font-size:12px;color:#888">${r.duration ? r.duration + 'ms' : ''}</span>
          </div>
          ${r.error ? `<div style="color:#dc2626;font-size:12px">⚠ ${r.error}</div>` : ''}
          ${r.chainResults && r.chainResults.length > 0 ? chainPartialHtml(r.chainResults, depth + 1) : ''}
        </div>
      `).join('');
    };

    let html = HTML_TEMPLATE;
    // Replace include with embedded partial
    html = html.replace(/<%- include\('chain_partial'[^)]+\) %>/g, (match, params) => {
      return chainPartialHtml(data.results || [], 1);
    });

    // EJS-style template rendering
    const rendered = html
      .replace(/<%= timestamp %>/g, data.timestamp)
      .replace(/<%= passRateColor %>/g, data.passRateColor)
      .replace(/<%= summary\.total %>/g, data.summary.total)
      .replace(/<%= summary\.passed %>/g, data.summary.passed)
      .replace(/<%= summary\.failed %>/g, data.summary.failed)
      .replace(/<%= summary\.passRate %>/g, data.summary.passRate)
      .replace(/<%= summary\.totalTime %>/g, data.summary.totalTime);

    // Process loops and conditionals
    const resultsHtml = (data.results || []).map((result, idx) => {
      const assertionsHtml = (result.assertions || []).map(a =>
        `<div class="assert ${a.passed !== false ? 'pass' : 'fail'}">
          <span>${a.passed !== false ? '✅' : '❌'}</span>
          <span class="assert-msg">${this.esc(a.message || (a.type ? a.type + ' check' : 'assertion'))}</span>
          ${a.expected ? `<span style="color:#888">expected: ${this.esc(String(a.expected))}</span>` : ''}
          ${a.actual ? `<span style="color:#888">got: ${this.esc(String(a.actual))}</span>` : ''}
        </div>`
      ).join('');

      const chainOutputHtml = result.chainOutput ?
        Object.entries(result.chainOutput).map(([k, v]) =>
          `<div class="kv"><span class="kv-key">${this.esc(k)}:</span><span class="kv-val">${this.esc(typeof v === 'object' ? JSON.stringify(v) : String(v))}</span></div>`
        ).join('') : '';

      const headersReqHtml = result.request?.headers ?
        Object.entries(result.request.headers).map(([k, v]) =>
          `<div class="kv"><span class="kv-key">${this.esc(k)}:</span><span class="kv-val">${this.esc(String(v))}</span></div>`
        ).join('') : '';

      const headersResHtml = result.response?.headers ?
        Object.entries(result.response.headers).map(([k, v]) =>
          `<div class="kv"><span class="kv-key">${this.esc(k)}:</span><span class="kv-val">${this.esc(String(v))}</span></div>`
        ).join('') : '';

      const chainResultsHtml = result.chainResults && result.chainResults.length > 0
        ? `<div class="chain-results"><div class="chain-header">🔗 Chained Requests</div>${chainPartialHtml(result.chainResults, 1)}</div>`
        : '';

      const reqDataHtml = result.request?.data
        ? `<pre>${this.esc(typeof result.request.data === 'string' ? result.request.data : JSON.stringify(result.request.data, null, 2))}</pre>`
        : '';

      const resDataHtml = result.response?.data !== undefined
        ? `<pre>${this.esc(typeof result.response.data === 'string' ? result.response.data : JSON.stringify(result.response.data, null, 2))}</pre>`
        : '';

      const reqResSection = result.request && result.request.url ? `
        <div class="detail-section">
          <h4>Request / Response</h4>
          <div class="req-res">
            <div class="box">
              <div class="box-header method">${result.request.method} ${this.esc(result.request.url)}</div>
              ${headersReqHtml}
              ${reqDataHtml}
            </div>
            <div class="box">
              <div class="box-header" style="color:${result.response.status < 400 ? '#22c55e' : '#ef4444'}">
                ${result.response.status} ${this.esc(result.response.statusText || '')}
                <span style="float:right;font-weight:normal;font-size:11px">⏱ ${result.response.time}ms</span>
              </div>
              ${headersResHtml}
              ${resDataHtml}
            </div>
          </div>
        </div>
      ` : '';

      const errorBanner = result.error ? `<div class="error-banner">⚠ ${this.esc(result.error)}</div>` : '';
      const descP = result.description ? `<p style="color:#888;font-size:13px;margin-bottom:12px">${this.esc(result.description)}</p>` : '';
      const chainOutputSection = chainOutputHtml ? `
        <div class="detail-section">
          <h4>Chain Outputs</h4>
          <div class="box">${chainOutputHtml}</div>
        </div>
      ` : '';
      const assertionsSection = assertionsHtml ? `
        <div class="detail-section">
          <h4>Assertions</h4>
          <div class="assertions">${assertionsHtml}</div>
        </div>
      ` : '';

      return `
    <div class="test" data-status="${result.status}">
      <div class="test-header" onclick="toggleDetails(${idx})">
        <span class="expand-arrow" id="arrow${idx}">▶</span>
        <span class="test-icon">${result.status === 'passed' ? '✅' : '❌'}</span>
        <span class="test-name">${this.esc(result.name)}</span>
        <span class="test-status ${result.status}">${result.status}</span>
        ${result.duration ? `<span class="test-time">⏱ ${result.duration}ms</span>` : ''}
        <span class="test-file">${this.esc(result.file || '')}</span>
      </div>
      <div class="test-details" id="details${idx}">
        ${descP}
        ${errorBanner}
        ${reqResSection}
        ${assertionsSection}
        ${chainOutputSection}
        ${chainResultsHtml}
      </div>
    </div>`;
    }).join('');

    return rendered.replace('{{RESULTS_PLACEHOLDER}}', resultsHtml);
  }

  dateTag() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${String(d.getHours()).padStart(2,'0')}${String(d.getMinutes()).padStart(2,'0')}${String(d.getSeconds()).padStart(2,'0')}`;
  }

  esc(str) {
    if (str === undefined || str === null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

module.exports = { Reporter };
