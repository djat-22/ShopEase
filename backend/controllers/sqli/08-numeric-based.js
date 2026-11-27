const { run, pick, send } = require('./_helpers');
module.exports = async function numeric(req, res) {
  const id = pick(req, 'id') ?? '1';
  const sql = `SELECT id, name, price, stock_quantity FROM products WHERE id = ${id} AND is_active = TRUE`;
  const result = await run(sql);
  send(res, result, { category: 'Numeric-Based', endpoint: '/vulnerable/sqli/numeric-based', parameter: 'id', payload: id });
};
