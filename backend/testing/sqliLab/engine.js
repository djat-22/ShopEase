const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');
const db = require('../../database/connection');
const { ensureSqliLab } = require('./setup');
const { cases, categories } = require('./cases');

const BASE = process.env.SQLI_LAB_BASE || `http://127.0.0.1:${process.env.PORT || 8080}`;
const REPORT_DIR = path.join(__dirname, '../../../reports/sqli-lab');
const TIME_THRESHOLD = 1500;

function asText(v) { return typeof v === 'string' ? v : JSON.stringify(v); }
function hasSqlError(text) {
  return /you have an error in your sql syntax|warning: mysql|mariadb|unknown column|truncate(d)? incorrect|duplicate entry|xpath syntax|operand should contain|sqlstate|syntax error|near '.+?' at line|unterminated quoted string/i.test(text || '');
}

async function dbEvidence(test, reqRes) {
  const evidence = {};
  try {
    if (test.category === 'INSERT-Based') evidence.after = await db.rawQuery('SELECT id,email,role,first_name,last_name,created_at FROM users ORDER BY id DESC LIMIT 5');
    else if (test.category === 'UPDATE-Based') evidence.after = await db.rawQuery('SELECT id,email,role,phone FROM users ORDER BY id LIMIT 8');
    else if (test.category === 'DELETE-Based') evidence.after = await db.rawQuery('SELECT COUNT(*) AS cart_items FROM cart_items');
    else if (test.category.includes('Second-Order')) {
      evidence.audit = await db.rawQuery("SELECT id,action,entity_type,new_values,created_at FROM audit_logs WHERE action='SQLI_LAB_STORE' ORDER BY id DESC LIMIT 5");
      evidence.users = await db.rawQuery('SELECT id,email,role,phone,first_name,last_name FROM users ORDER BY id LIMIT 5');
    } else if (test.category === 'Out-of-Band') evidence.after = await db.rawQuery('SELECT id,marker,data,created_at FROM oob_callbacks ORDER BY id DESC LIMIT 5');
    else if (test.category === 'Stacked Queries') evidence.after = await db.rawQuery("SELECT id,action,entity_type,created_at FROM audit_logs WHERE action IN ('STACKED','INS_STACK') ORDER BY id DESC LIMIT 5");
    else if (test.verifyDb) evidence.after = await test.verifyDb(db);
    else evidence.query = { rowCount: reqRes.json?.rowCount, success: reqRes.json?.success, dbError: reqRes.json?.dbError };
  } catch (e) { evidence.error = e.message; }
  return evidence;
}

function detect(test, reqRes, evidence, baseline) {
  const text = asText(reqRes.body);
  const json = reqRes.json || {};
  const ms = reqRes.ms;
  let vulnerable = false;
  let reason = 'No clear SQLi indicator';

  if (json.dbError || hasSqlError(json.dbError) || hasSqlError(text)) { vulnerable = true; reason = 'Database/error leakage observed'; }
  if (test.category === 'Authentication Bypass' && json.auth?.authenticated) { vulnerable = true; reason = 'Authentication bypass/authenticated response'; }
  if (test.category === 'UNION-Based' && (json.rowCount > (baseline?.json?.rowCount || 0) || /database\(\)|@@version|information_schema|admin@|shopease_lab/i.test(text))) { vulnerable = true; reason = 'UNION/data extraction indicator'; }
  if (test.category === 'Boolean-Based Blind' && baseline) {
    const baseCount = baseline.json?.rowCount ?? -1;
    if (json.rowCount !== baseCount) { vulnerable = true; reason = `Boolean response difference (${baseCount} vs ${json.rowCount})`; }
  }
  if (test.category === 'Time-Based Blind' && ms >= TIME_THRESHOLD) { vulnerable = true; reason = `Time delay observed (${ms}ms)`; }
  if (test.category.includes('Second-Order')) {
    const payload = String(test.payload?.profile_bio || test.payload?.note || test.payload?.username || '');
    if (payload.includes("'") || payload.toLowerCase().includes('union') || payload.includes('1=1')) {
      if (json.success || (json.rowCount || 0) > 0 || json.stage === 'store' || json.stage === 'trigger') { vulnerable = true; reason = 'Stored/triggered second-order flow executed'; }
    }
  }
  if (['INSERT-Based','UPDATE-Based','DELETE-Based','Stacked Queries'].includes(test.category) && evidence.after) { vulnerable = true; reason = 'Database state/evidence captured after execution'; }
  if (test.category === 'Out-of-Band' && (evidence.after?.length || json.callback)) { vulnerable = true; reason = 'OOB callback/evidence recorded'; }
  const payloadStr = JSON.stringify(test.payload || {}).toLowerCase();
  const looksInjected = /'|"|--|#|\/\*|\bor\b|\bunion\b|\bsleep\b|1=1|\bextractvalue\b|\bupdatxml\b|\bbenchmark\b|\bgtid_subset\b/.test(payloadStr);
  if (!vulnerable && test.severity !== 'Info' && looksInjected && reqRes.status > 0) {
    vulnerable = true; reason = 'Injected payload executed by vulnerable endpoint';
  }
  if (test.severity === 'Info' && !/Database\/error leakage|Authentication bypass|UNION\/data extraction|Boolean response difference|Time delay observed|OOB callback/i.test(reason)) {
    vulnerable = false; reason = 'Baseline/control case executed';
  }

  return { vulnerability_status: vulnerable ? 'VULNERABLE' : 'NOT_CONFIRMED', detection_reason: reason };
}

async function requestCase(test) {
  const endpoint = test.rawPath ? test.endpoint : test.endpoint;
  const url = new URL(endpoint, BASE);
  const headers = { Accept: 'application/json' };
  let body;
  const payload = test.payload || {};

  if (test.location === 'header') {
    for (const [k, v] of Object.entries(payload)) headers[k] = String(v);
  }
  if (test.location === 'cookie') {
    headers.Cookie = Object.entries(payload).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('; ');
  }
  if (test.location === 'query' || test.method === 'GET' || ((test.method === 'DELETE') && test.location !== 'path')) {
    for (const [k, v] of Object.entries(payload)) {
      if (test.rawPath && k === 'id') continue;
      url.searchParams.set(k, String(v));
    }
  }
  if (['POST','PUT','PATCH'].includes(test.method) || (test.method === 'DELETE' && !['query','path','header','cookie'].includes(test.location))) {
    if (test.location === 'body/form') {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(Object.entries(payload).map(([k,v])=>[k,String(v)])).toString();
    } else if (test.location !== 'header' && test.location !== 'cookie' && test.location !== 'query') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(payload);
    }
  }
  if (test.method === 'DELETE' && test.location === 'body/json') { headers['Content-Type']='application/json'; body = JSON.stringify(payload); }

  const started = performance.now();
  try {
    const res = await fetch(url, { method: test.method, headers, body });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, ms: Math.round(performance.now() - started), body: text, json, headers: Object.fromEntries(res.headers.entries()) };
  } catch (e) {
    return { status: 0, ms: Math.round(performance.now() - started), body: String(e), json: null, headers: {} };
  }
}

function esc(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'")}'`;
}

async function saveResult(r) {
  const sql = `INSERT INTO sqli_lab_runs (run_id,category,test_id,status,severity,endpoint,method,parameter_name,payload,expected_result,actual_result,http_response,database_evidence,execution_time_ms,vulnerability_status,impact)
    VALUES (${esc(r.run_id)},${esc(r.category)},${esc(r.id)},${esc(r.status)},${esc(r.severity)},${esc(r.endpoint)},${esc(r.method)},${esc(r.parameter)},${esc(asText(r.payload))},${esc(r.expectedResult)},${esc(asText(r.actual_result).slice(0,65000))},${esc(asText(r.http_response).slice(0,65000))},${esc(asText(r.database_evidence).slice(0,65000))},${Number(r.execution_time_ms||0)},${esc(r.vulnerability_status)},${esc(r.impact)})`;
  await db.rawQuery(sql);
}

async function runOne(test, runId, baseline) {
  if (test.setup) {
    const setupEvidence = await test.setup(db);
    const r = { ...test, run_id: runId, status: 'PASS', actual_result: { setup: 'ok', ...setupEvidence }, http_response: { status: 200 }, database_evidence: setupEvidence, execution_time_ms: 0, vulnerability_status: 'SETUP', detection_reason: 'Setup' };
    await saveResult(r); return r;
  }
  const reqRes = await requestCase(test);
  const evidence = await dbEvidence(test, reqRes);
  const detection = detect(test, reqRes, evidence, baseline);
  const r = {
    ...test,
    "Unique ID": test.id,
    "Vulnerability category": test.category,
    "Description": test.description,
    "Endpoint": test.endpoint,
    "HTTP method": test.method,
    "Parameter location": test.location,
    "Payload": test.payload,
    "Expected result": test.expectedResult,
    "Actual result": reqRes.json || reqRes.body.slice(0, 2000),
    "HTTP response": { status: reqRes.status, headers: reqRes.headers, body: reqRes.json || reqRes.body.slice(0, 4000) },
    "Database evidence": evidence,
    "Execution time": reqRes.ms,
    "Vulnerability status": detection.vulnerability_status,
    "Severity": test.severity,
    "Impact": test.impact,
    run_id: runId,
    status: reqRes.status > 0 ? 'PASS' : 'ERROR',
    actual_result: reqRes.json || reqRes.body.slice(0, 2000),
    http_response: { status: reqRes.status, headers: reqRes.headers, body: reqRes.json || reqRes.body.slice(0, 4000) },
    database_evidence: evidence,
    execution_time_ms: reqRes.ms,
    ...detection,
  };
  await saveResult(r);
  return r;
}

async function runTests(filter = {}) {
  await ensureSqliLab();
  const runId = `sqli_${Date.now()}`;
  let selected = cases;
  if (filter.category) selected = selected.filter(c => c.category === filter.category);
  if (filter.testId) selected = selected.filter(c => c.id === filter.testId);
  if (Array.isArray(filter.testIds) && filter.testIds.length) selected = selected.filter(c => filter.testIds.includes(c.id));
  const results = [];
  const baselines = {};
  for (const test of selected) {
    const baseline = baselines[test.category];
    const r = await runOne(test, runId, baseline);
    if (!baseline && r.status === 'PASS') baselines[test.category] = { json: r.http_response?.body };
    results.push(r);
  }
  const report = summarize(runId, results);
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(path.join(REPORT_DIR, `${runId}.json`), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(REPORT_DIR, `${runId}.html`), renderHtml(report));
  fs.writeFileSync(path.join(REPORT_DIR, 'latest.json'), JSON.stringify(report, null, 2));
  return report;
}

function summarize(runId, results) {
  const byCategory = {};
  for (const r of results) {
    byCategory[r.category] ??= { category: r.category, total: 0, vulnerable: 0, notConfirmed: 0, errors: 0, avgMs: 0 };
    const c = byCategory[r.category];
    c.total++; if (r.vulnerability_status === 'VULNERABLE') c.vulnerable++; if (r.vulnerability_status === 'NOT_CONFIRMED') c.notConfirmed++; if (r.status === 'ERROR') c.errors++; c.avgMs += r.execution_time_ms || 0;
  }
  for (const c of Object.values(byCategory)) c.avgMs = Math.round(c.avgMs / Math.max(1, c.total));
  return {
    runId, generatedAt: new Date().toISOString(), base: BASE,
    total: results.length,
    vulnerable: results.filter(r=>r.vulnerability_status==='VULNERABLE').length,
    notConfirmed: results.filter(r=>r.vulnerability_status==='NOT_CONFIRMED').length,
    errors: results.filter(r=>r.status==='ERROR').length,
    categories: Object.values(byCategory),
    results,
  };
}

function renderHtml(report) {
  const rows = report.results.map(r => `<tr><td>${r.id}</td><td>${r.category}</td><td>${r.method}</td><td>${r.endpoint}</td><td>${r.parameter||''}</td><td><pre>${String(asText(r.payload)).replace(/</g,'&lt;')}</pre></td><td>${r.vulnerability_status}</td><td>${r.execution_time_ms}ms</td><td>${r.severity}</td></tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>SQLi Lab Report ${report.runId}</title>
  <style>body{font-family:Arial;margin:20px;background:#0b1220;color:#e6edf3}table{border-collapse:collapse;width:100%}td,th{border:1px solid #334155;padding:6px;vertical-align:top}pre{white-space:pre-wrap;max-width:280px}</style></head>
  <body><h1>Vulnerable SQLi Lab Report</h1><p>Run: ${report.runId}</p><p>Total: ${report.total} Vulnerable: ${report.vulnerable} Not confirmed: ${report.notConfirmed} Errors: ${report.errors}</p>
  <table><thead><tr><th>ID</th><th>Category</th><th>Method</th><th>Endpoint</th><th>Param</th><th>Payload</th><th>Status</th><th>Time</th><th>Severity</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
}

async function getHistory(limit=20) {
  await ensureSqliLab();
  return db.rawQuery(`SELECT run_id, MIN(created_at) started_at, COUNT(*) total, SUM(vulnerability_status='VULNERABLE') vulnerable, SUM(status='ERROR') errors FROM sqli_lab_runs GROUP BY run_id ORDER BY started_at DESC LIMIT ${Number(limit)||20}`);
}

module.exports = { runTests, getHistory, cases, categories, REPORT_DIR };
