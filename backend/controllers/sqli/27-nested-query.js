const { run, pick, send } = require('./_helpers');
module.exports = async function nested(req, res) {
  const id = pick(req, 'id') ?? '1';
  const sql = `SELECT * FROM (SELECT id, email, role FROM users WHERE id = ${id}) t`;
  const result = await run(sql);
  send(res, result, { category: 'Nested Query', endpoint: '/vulnerable/sqli/nested-query', parameter: 'id', payload: id });
};
