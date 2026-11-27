// Executable SQLi test runner.
// Runs real HTTP requests against the running ShopEase lab and saves evidence.

const fs = require('fs');
const path = require('path');
const { cases, labCredentials, categories } = require('./cases');

const BASE_URL = process.env.LAB_BASE_URL || 'http://127.0.0.1:8080';
const REPORT_DIR = path.join(__dirname, '../../tests/sqli/reports');
const REPORT_FILE = path.join(REPORT_DIR, 'latest.json');
const DEFAULT_TIMEOUT_MS = 10000;

function interpolate(value, vars) {
  if (Array.isArray(value)) return value.map(item => interpolate(item, vars));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, interpolate(item, vars)])
    );
  }
  if (typeof value !== 'string') return value;
  return value.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
    const name = key.trim();
    return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
  });
}

function buildRequest(testCase, vars = {}) {
  const endpoint = interpolate(testCase.endpoint || '/', vars);
  const headers = { 'Content-Type': 'application/json' };
  let body;

  if (testCase.location === 'body') {
    body = JSON.stringify(interpolate(JSON.parse(JSON.stringify(testCase.payload)), vars));
  }

  if (testCase.location === 'cookie') {
    headers.Cookie = `${testCase.parameter}=${interpolate(String(testCase.payload), vars)}`;
  }

  if (testCase.location === 'header') {
    headers[testCase.parameter] = interpolate(String(testCase.payload), vars);
  }

  let url = `${BASE_URL}${endpoint}`;
  if (testCase.location === 'query' && testCase.parameter) {
    const separator = endpoint.includes('?') ? '&' : '?';
    url += `${separator}${encodeURIComponent(testCase.parameter)}=${encodeURIComponent(interpolate(String(testCase.payload ?? ''), vars))}`;
  }

  return {
    url,
    options: {
      method: testCase.method || 'GET',
      headers,
      body,
      signal: AbortSignal.timeout(testCase.timeoutMs || DEFAULT_TIMEOUT_MS)
    }
  };
}

async function executeRequest(testCase, vars = {}) {
  const { url, options } = buildRequest(testCase, vars);
  const started = performance.now();
  try {
    const response = await fetch(url, options);
    const text = await response.text();
    const ms = Math.round(performance.now() - started);
    let json = null;
    try { json = JSON.parse(text); } catch { /* evidence may be non-JSON */ }
    return { status: response.status, text, json, ms, url };
  } catch (err) {
    const ms = Math.round(performance.now() - started);
    return {
      status: 0,
      text: String(err && err.message ? err.message : err),
      json: null,
      ms,
      url,
      requestError: true
    };
  }
}

function evaluate(expect, result) {
  const failures = [];
  const allowed = Array.isArray(expect.status) ? expect.status : [expect.status];
  if (expect.status !== undefined && !allowed.includes(result.status)) {
    failures.push(`status ${result.status} not in [${allowed.join(',')}]`);
  }

  for (const needle of expect.contains || []) {
    if (!result.text.includes(needle)) failures.push(`missing "${needle}"`);
  }
  for (const needle of expect.notContains || []) {
    if (result.text.includes(needle)) failures.push(`unexpected "${needle}"`);
  }
  if (expect.minMs !== undefined && result.ms < expect.minMs) {
    failures.push(`elapsed ${result.ms}ms below minimum ${expect.minMs}ms`);
  }
  if (expect.maxMs !== undefined && result.ms > expect.maxMs) {
    failures.push(`elapsed ${result.ms}ms above maximum ${expect.maxMs}ms`);
  }

  return { passed: failures.length === 0, failures };
}

async function prepare() {
  const payload = {
    email: labCredentials.email,
    password: labCredentials.password,
    first_name: 'SQLi',
    last_name: 'Runner'
  };
  const result = await executeRequest({
    method: 'POST', endpoint: '/api/auth/register', location: 'body', payload
  });
  return {
    prepared: [201, 409].includes(result.status),
    status: result.status,
    detail: result.status === 409 ? 'lab user already present' : result.text.slice(0, 200)
  };
}

async function runCase(testCase) {
  const vars = { now: Date.now() };
  const setupEvidence = [];

  for (const step of testCase.setup || []) {
    const setupResult = await executeRequest({ method: step.method || 'POST', ...step }, vars);
    setupEvidence.push({ url: setupResult.url, status: setupResult.status, ms: setupResult.ms });
    if (step.extract && setupResult.json) {
      const value = setupResult.json[step.extract.field];
      if (value !== undefined) vars[step.extract.name] = value;
    }
  }

  const result = await executeRequest(testCase, vars);
  const verdict = evaluate(testCase.expect, result);

  return {
    testId: testCase.id,
    category: testCase.category,
    challengeId: testCase.challengeId || null,
    name: testCase.name,
    mode: testCase.mode,
    endpoint: testCase.endpoint,
    method: testCase.method,
    parameter: testCase.parameter || null,
    payload: testCase.location === 'body' ? testCase.payload : String(testCase.payload ?? ''),
    expected: testCase.expect,
    actual: {
      status: result.status,
      elapsedMs: result.ms,
      response: result.text.slice(0, 800)
    },
    setup: setupEvidence,
    evidence: `${result.status} in ${result.ms}ms :: ${result.text.slice(0, 240)}`,
    status: verdict.passed ? 'PASS' : 'FAIL',
    failures: verdict.failures,
    severity: testCase.severity
  };
}

function summarize(results) {
  const byCategory = {};
  for (const row of results) {
    byCategory[row.category] ||= { total: 0, passed: 0, failed: 0 };
    byCategory[row.category].total += 1;
    byCategory[row.category][row.status === 'PASS' ? 'passed' : 'failed'] += 1;
  }
  return byCategory;
}

function saveReport(results, meta = {}) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const startedAt = meta.startedAt || new Date().toISOString();
  const report = {
    id: `run-${Date.now()}`,
    startedAt,
    finishedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    total: results.length,
    passed: results.filter(row => row.status === 'PASS').length,
    failed: results.filter(row => row.status === 'FAIL').length,
    byCategory: summarize(results),
    results
  };
  const filename = `report-${Date.now()}.json`;
  fs.writeFileSync(path.join(REPORT_DIR, filename), JSON.stringify(report, null, 2));
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));
  return { ...report, filename };
}

async function runMany(selectedCases) {
  const startedAt = new Date().toISOString();
  const prep = await prepare();
  const results = [];
  for (const testCase of selectedCases) {
    results.push(await runCase(testCase));
  }
  return saveReport(results, { startedAt, preparation: prep });
}

async function runAll() {
  return runMany(cases);
}

async function runCategory(category) {
  return runMany(cases.filter(item => item.category === category));
}

async function runByIds(ids) {
  const wanted = new Set(ids.map(String));
  return runMany(cases.filter(item => wanted.has(String(item.id))));
}

async function rerunFailed() {
  let previous;
  try {
    previous = JSON.parse(fs.readFileSync(REPORT_FILE, 'utf8'));
  } catch {
    return { error: 'No previous report found' };
  }
  const failedIds = (previous.results || [])
    .filter(row => row.status === 'FAIL')
    .map(row => row.testId);
  if (failedIds.length === 0) return { message: 'No failed tests to rerun', results: [] };
  return runByIds(failedIds);
}

function listCases(filters = {}) {
  let list = cases;
  if (filters.category) list = list.filter(item => item.category === filters.category);
  if (filters.mode) list = list.filter(item => item.mode === filters.mode);
  if (filters.challengeId) list = list.filter(item => item.challengeId === filters.challengeId);
  return {
    total: list.length,
    categories,
    cases: list.map(item => ({
      id: item.id,
      category: item.category,
      challengeId: item.challengeId,
      name: item.name,
      mode: item.mode,
      endpoint: item.endpoint,
      method: item.method,
      parameter: item.parameter,
      payload: item.location === 'body' ? item.payload : item.payload,
      expected: item.expect,
      severity: item.severity
    }))
  };
}

function listReports() {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  return fs.readdirSync(REPORT_DIR)
    .filter(name => name.endsWith('.json'))
    .map(name => {
      const file = path.join(REPORT_DIR, name);
      const stats = fs.statSync(file);
      return { name, size: stats.size, modifiedAt: stats.mtime.toISOString() };
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

function getReport(name) {
  const file = name
    ? path.join(REPORT_DIR, path.basename(name))
    : REPORT_FILE;
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

module.exports = {
  BASE_URL,
  categories,
  listCases,
  runCase,
  runByIds,
  runCategory,
  runAll,
  rerunFailed,
  listReports,
  getReport
};
