const { run, pick, send } = require('./_helpers');
module.exports = async function conditional(req, res) {
  const id = pick(req, 'id') ?? '1';
  const sql = `SELECT id, email, IF(role='admin','ADMIN','USER') AS label FROM users WHERE id = ${id}`;
  const result = await run(sql);
  send(res, result, { category: 'Conditional Expression', endpoint: '/vulnerable/sqli/conditional-expression', parameter: 'id', payload: id });
};
