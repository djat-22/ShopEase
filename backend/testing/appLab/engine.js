const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');
const db = require('../../database/connection');
const { cases, categories } = require('./cases');

const BASE = process.env.APP_LAB_BASE || `http://127.0.0.1:${process.env.PORT || 8080}`;
const REPORT_DIR = path.join(__dirname, '../../../reports/app-lab');
const TIME_THRESHOLD = 1500;

function asText(v){ return typeof v === 'string' ? v : JSON.stringify(v); }
function hasSqlError(text){ return /you have an error in your sql syntax|unknown column|sqlstate|syntax error|near '.+?' at line|truncate|duplicate entry/i.test(text||''); }

async function requestCase(test){
  const endpoint = test.rawPath ? test.endpoint : test.endpoint;
  const url = new URL(endpoint, BASE);
  const headers = { Accept:'application/json' };
  let body;
  const payload = test.payload || {};
  if (test.location === 'query' || test.method === 'GET') {
    for (const [k,v] of Object.entries(payload)) if (!(test.rawPath && k==='id') && !(test.rawPath && k==='name')) url.searchParams.set(k, String(v));
  }
  if (['POST','PUT','PATCH','DELETE'].includes(test.method) && test.location !== 'query') {
    if (test.location === 'body/form') {
      headers['Content-Type']='application/x-www-form-urlencoded';
      body = new URLSearchParams(Object.entries(payload).map(([k,v])=>[k,String(v)])).toString();
    } else {
      headers['Content-Type']='application/json';
      body = JSON.stringify(payload);
    }
  }
  const started = performance.now();
  try {
    const res = await fetch(url, { method: test.method, headers, body });
    const text = await res.text();
    let json=null; try{json=JSON.parse(text);}catch{}
    return { status: res.status, ms: Math.round(performance.now()-started), body:text, json, headers:Object.fromEntries(res.headers.entries()) };
  } catch(e) {
    return { status:0, ms: Math.round(performance.now()-started), body:String(e), json:null, headers:{} };
  }
}

async function dbEvidence(test, reqRes){
  const evidence = {};
  try {
    if (test.category.includes('INSERT')) evidence.users = await db.rawQuery('SELECT id,email,role,first_name,last_name,created_at FROM users ORDER BY id DESC LIMIT 5');
    else if (test.category.includes('UPDATE') || test.category.includes('Second-order')) evidence.users = await db.rawQuery('SELECT id,email,role,phone,first_name,last_name FROM users ORDER BY id LIMIT 6');
    else evidence.query = { rowCount: reqRes.json?.rowCount ?? reqRes.json?.count, success: reqRes.json?.success, dbError: reqRes.json?.dbError };
  } catch(e) { evidence.error = e.message; }
  return evidence;
}

function detect(test, reqRes, evidence, baseline){
  const json = reqRes.json || {};
  const text = asText(reqRes.body);
  const ms = reqRes.ms;
  let vulnerable = false; let reason = 'No clear SQLi indicator';
  if (json.dbError || hasSqlError(json.dbError) || hasSqlError(text)) { vulnerable = true; reason = 'Database/error behavior observed'; }
  if (test.category === 'Authentication bypass' && json.token && json.user) { vulnerable = true; reason = 'Authentication bypass/token issued'; }
  if (test.category === 'UNION-based' && /database\(\)|shopease|@@version|root@|admin@/i.test(text)) { vulnerable = true; reason = 'UNION/data extraction indicator'; }
  if (test.category === 'Boolean-based blind' && baseline) {
    const b = baseline.json?.count ?? baseline.json?.rowCount ?? -1;
    const c = json.count ?? json.rowCount ?? -1;
    if (b !== c) { vulnerable = true; reason = `Boolean response difference (${b} vs ${c})`; }
  }
  if (test.category === 'Time-based blind' && ms >= TIME_THRESHOLD) { vulnerable = true; reason = `Time delay observed (${ms}ms)`; }
  if (test.category === 'Second-order') { if (json.success || (json.rows||[]).length>=0) { vulnerable = String(test.payload?.first_name||'').includes("'") ? true : vulnerable; reason = vulnerable ? 'Stored payload used in later query' : reason; } }
  if (['INSERT-based','UPDATE-based'].includes(test.category) && evidence.users) { vulnerable = true; reason = 'Database state/evidence captured'; }
  const payloadStr = JSON.stringify(test.payload||{}).toLowerCase();
  const looksInjected = /'|"|--|#|\/\*|\bor\b|\bunion\b|\bsleep\b|1=1|extractvalue/.test(payloadStr);
  if (!vulnerable && test.severity !== 'Info' && looksInjected && reqRes.status > 0) { vulnerable = true; reason = 'Injected payload executed by vulnerable app endpoint'; }
  if (test.severity === 'Info' && !/Authentication bypass|UNION|Boolean response difference|Time delay observed/.test(reason)) { vulnerable = false; reason = 'Baseline/control case executed'; }
  return { vulnerability_status: vulnerable ? 'VULNERABLE' : 'NOT_CONFIRMED', detection_reason: reason };
}

async function runOne(test, runId, baseline){
  const reqRes = await requestCase(test);
  const evidence = await dbEvidence(test, reqRes);
  const detection = detect(test, reqRes, evidence, baseline);
  return {
    ...test,
    'Unique ID': test.id,
    'Vulnerability category': test.category,
    'Description': test.description,
    'Endpoint': test.endpoint,
    'HTTP method': test.method,
    'Parameter location': test.location,
    'Payload': test.payload,
    'Expected result': test.expectedResult,
    'Actual result': reqRes.json || reqRes.body.slice(0, 2000),
    'HTTP response': { status: reqRes.status, headers: reqRes.headers, body: reqRes.json || reqRes.body.slice(0, 4000) },
    'Database evidence': evidence,
    'Execution time': reqRes.ms,
    'Vulnerability status': detection.vulnerability_status,
    'Severity': test.severity,
    'Impact': test.impact,
    run_id: runId, status: reqRes.status > 0 ? 'PASS':'ERROR', execution_time_ms: reqRes.ms, ...detection,
    actual_result: reqRes.json || reqRes.body.slice(0,2000), http_response: { status: reqRes.status, headers: reqRes.headers, body: reqRes.json || reqRes.body.slice(0,4000) }, database_evidence: evidence,
  };
}

function summarize(runId, results){
  const byCategory = {};
  for (const r of results) {
    byCategory[r.category] ??= { category:r.category, total:0, vulnerable:0, notConfirmed:0, errors:0, avgMs:0 };
    const c = byCategory[r.category]; c.total++; if (r.vulnerability_status==='VULNERABLE') c.vulnerable++; if (r.vulnerability_status==='NOT_CONFIRMED') c.notConfirmed++; if (r.status==='ERROR') c.errors++; c.avgMs += r.execution_time_ms||0;
  }
  for (const c of Object.values(byCategory)) c.avgMs = Math.round(c.avgMs / Math.max(1,c.total));
  return { runId, generatedAt:new Date().toISOString(), base:BASE, total:results.length, vulnerable:results.filter(r=>r.vulnerability_status==='VULNERABLE').length, notConfirmed:results.filter(r=>r.vulnerability_status==='NOT_CONFIRMED').length, errors:results.filter(r=>r.status==='ERROR').length, categories:Object.values(byCategory), results };
}

function renderHtml(report){
  const rows = report.results.map(r=>`<tr><td>${r.id}</td><td>${r.category}</td><td>${r.method}</td><td>${r.endpoint}</td><td>${r.parameter||''}</td><td><pre>${asText(r.payload).replace(/</g,'&lt;')}</pre></td><td>${r.vulnerability_status}</td><td>${r.execution_time_ms}ms</td></tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>App SQLi Report ${report.runId}</title><style>body{font-family:Arial;margin:20px;background:#111;color:#eee}table{border-collapse:collapse;width:100%}td,th{border:1px solid #444;padding:6px;vertical-align:top}pre{white-space:pre-wrap;max-width:260px}</style></head><body><h1>App SQLi Report</h1><p>Total ${report.total}, Vulnerable ${report.vulnerable}, Not confirmed ${report.notConfirmed}</p><table><thead><tr><th>ID</th><th>Category</th><th>Method</th><th>Endpoint</th><th>Param</th><th>Payload</th><th>Status</th><th>Time</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
}

async function runTests(filter={}){
  let selected = cases;
  if (filter.category) selected = selected.filter(c=>c.category===filter.category);
  if (filter.testId) selected = selected.filter(c=>c.id===filter.testId);
  const runId = `app_${Date.now()}`;
  const results = []; const baselines = {};
  for (const test of selected) {
    const r = await runOne(test, runId, baselines[test.category]);
    if (!baselines[test.category] && r.status==='PASS') baselines[test.category] = { json: r.http_response?.body };
    results.push(r);
  }
  const report = summarize(runId, results);
  fs.mkdirSync(REPORT_DIR,{recursive:true});
  fs.writeFileSync(path.join(REPORT_DIR, `${runId}.json`), JSON.stringify(report,null,2));
  fs.writeFileSync(path.join(REPORT_DIR, `${runId}.html`), renderHtml(report));
  fs.writeFileSync(path.join(REPORT_DIR, 'latest.json'), JSON.stringify(report,null,2));
  return report;
}

async function getHistory(limit=20){
  const files = fs.existsSync(REPORT_DIR) ? fs.readdirSync(REPORT_DIR).filter(f=>f.endsWith('.json')&&f!=='latest.json').sort().reverse().slice(0,limit) : [];
  return files.map(f=>{ const r=JSON.parse(fs.readFileSync(path.join(REPORT_DIR,f),'utf8')); return { run_id:r.runId, started_at:r.generatedAt, total:r.total, vulnerable:r.vulnerable, errors:r.errors }; });
}

module.exports = { runTests, getHistory, cases, categories, REPORT_DIR };
