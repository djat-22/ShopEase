const { run, pick, send } = require('./_helpers');
module.exports = async function deleteBased(req, res) {
  const id = pick(req, 'id') ?? '0';
  const sql = `DELETE FROM cart_items WHERE id = ${id}`;
  const result = await run(sql);
  send(res, result, { category: 'DELETE-Based', endpoint: '/vulnerable/sqli/delete-based', parameter: 'id', payload: id, data: { affectedRows: result.rows?.affectedRows } });
};
