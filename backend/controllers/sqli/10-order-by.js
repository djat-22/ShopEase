const { run, pick, send } = require('./_helpers');
module.exports = async function orderBy(req, res) {
  const sort = pick(req, 'sort') ?? 'id';
  const sql = `SELECT id, name, price, brand FROM products WHERE is_active = TRUE ORDER BY ${sort} LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'ORDER BY', endpoint: '/vulnerable/sqli/order-by', parameter: 'sort', payload: sort });
};
