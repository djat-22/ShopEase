const { run, pick, send } = require('./_helpers');
module.exports = async function updateBased(req, res) {
  const id = pick(req, 'id') ?? '1';
  const phone = pick(req, 'phone') ?? '000';
  const sql = `UPDATE users SET phone = '${phone}' WHERE id = ${id}`;
  const result = await run(sql);
  send(res, result, { category: 'UPDATE-Based', endpoint: '/vulnerable/sqli/update-based', parameter: 'phone', payload: phone, data: { affectedRows: result.rows?.affectedRows } });
};
