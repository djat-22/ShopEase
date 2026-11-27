const { run, pick, send } = require('./_helpers');
module.exports = async function joinBased(req, res) {
  const id = pick(req, 'id') ?? '1';
  const sql = `SELECT p.id, p.name, c.name AS category_name FROM products p JOIN categories c ON p.category_id = c.id WHERE p.id = ${id}`;
  const result = await run(sql);
  send(res, result, { category: 'JOIN-Based', endpoint: '/vulnerable/sqli/join-based', parameter: 'id', payload: id });
};
