const express = require('express');
const fs = require('fs');
const path = require('path');
const engine = require('../../testing/sqliLab/engine');

const router = express.Router();

router.get('/meta', (req, res) => {
  res.json({
    success: true,
    categories: engine.categories,
    totalCases: engine.cases.length,
    target: 'storefront',
    endpoints: [...new Set(engine.cases.map(c => c.endpoint))],
  });
});

router.get('/cases', (req, res) => {
  const { category } = req.query;
  const cases = category ? engine.cases.filter(c => c.category === category) : engine.cases;
  res.json({ success: true, total: cases.length, cases });
});

router.post('/run', async (req, res) => {
  try {
    const { category, testId, testIds } = req.body || {};
    const report = await engine.runTests({ category, testId, testIds });
    res.json({ success: true, report });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/history', async (req, res) => {
  try { res.json({ success: true, runs: await engine.getHistory(req.query.limit) }); }
  catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.get('/report/latest', (req, res) => {
  const p = path.join(engine.REPORT_DIR, 'latest.json');
  if (!fs.existsSync(p)) return res.status(404).json({ success: false, error: 'No report' });
  res.json({ success: true, report: JSON.parse(fs.readFileSync(p, 'utf8')) });
});

router.get('/report/:runId.:ext', (req, res) => {
  const p = path.join(engine.REPORT_DIR, `${req.params.runId}.${req.params.ext}`);
  if (!fs.existsSync(p)) return res.status(404).json({ error: 'Not found' });
  if (req.params.ext === 'html') res.type('html');
  else res.type('application/json');
  res.sendFile(p);
});

module.exports = router;
