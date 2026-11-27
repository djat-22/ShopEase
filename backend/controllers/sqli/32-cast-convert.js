const { run, pick, send } = require('./_helpers');
module.exports = async function castConvert(req, res) {
  const val = pick(req, 'val') ?? '1';
  const sql = `SELECT id, name, price FROM products WHERE id = CAST(${val} AS UNSIGNED) LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'CAST/CONVERT-Based', endpoint: '/vulnerable/sqli/cast-convert', parameter: 'val', payload: val });
};
