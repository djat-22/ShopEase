const { run, pick, send } = require('./_helpers');
module.exports = async function pathParam(req, res) {
  const id = req.params?.id ?? '';
  const sql = `SELECT id, name, price, description FROM products WHERE id = ${id}`;
  const result = await run(sql);
  send(res, result, { category: 'Path Parameter', endpoint: '/vulnerable/sqli/path-parameter', parameter: 'id', payload: id });
};
