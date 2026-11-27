const { run, pick, send } = require('./_helpers');
module.exports = async function stacked(req, res) {
  const id = pick(req, 'id') ?? '1';
  const sql = `SELECT id, name, price FROM products WHERE id = ${id}`;
  const result = await run(sql);
  send(res, result, { category: 'Stacked Queries', endpoint: '/vulnerable/sqli/stacked-queries', parameter: 'id', payload: id });
};
