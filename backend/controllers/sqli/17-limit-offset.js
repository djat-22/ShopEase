const { run, pick, send } = require('./_helpers');
module.exports = async function limitOffset(req, res) {
  const limit = pick(req, 'limit') ?? '5';
  const offset = pick(req, 'offset') ?? '0';
  const sql = `SELECT id, name, price FROM products WHERE is_active = TRUE ORDER BY id LIMIT ${limit} OFFSET ${offset}`;
  const result = await run(sql);
  send(res, result, { category: 'LIMIT/OFFSET', endpoint: '/vulnerable/sqli/limit-offset', parameter: 'limit,offset', payload: { limit, offset } });
};
