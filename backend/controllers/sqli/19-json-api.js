const { run, pick, send } = require('./_helpers');
module.exports = async function jsonApi(req, res) {
  const filter = typeof req.body?.filter === 'string' ? req.body.filter : JSON.stringify(req.body?.filter ?? req.query.filter ?? {});
  const sql = `SELECT id, name, price, brand FROM products WHERE is_active = TRUE AND brand = '${filter}' LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'JSON/API-Based', endpoint: '/vulnerable/sqli/json-api', parameter: 'filter', payload: filter });
};
