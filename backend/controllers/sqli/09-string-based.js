const { run, pick, send } = require('./_helpers');
module.exports = async function stringBased(req, res) {
  const brand = pick(req, 'brand') ?? '';
  const sql = `SELECT id, name, brand, price FROM products WHERE brand = '${brand}' AND is_active = TRUE LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'String-Based', endpoint: '/vulnerable/sqli/string-based', parameter: 'brand', payload: brand });
};
