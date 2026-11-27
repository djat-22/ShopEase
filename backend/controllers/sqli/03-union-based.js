const { run, pick, send } = require('./_helpers');
module.exports = async function unionBased(req, res) {
  const q = pick(req, 'q') ?? '';
  const sql = `SELECT id, sku, name, slug, description, short_description, price, category_id, brand, is_featured, stock_quantity, created_at FROM products WHERE is_active = TRUE AND name LIKE '%${q}%'`;
  const result = await run(sql);
  send(res, result, { category: 'UNION-Based', endpoint: '/vulnerable/sqli/union-based', parameter: 'q', payload: q });
};
