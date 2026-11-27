const { run, send, pick } = require('./_helpers');
module.exports = async function storedProcedure(req, res) {
  const id = pick(req, 'id') ?? '1';
  const sql = `CALL sp_get_user_orders(${id})`;
  let result = await run(sql);
  if (!result.ok) {
    const fallback = `SELECT o.id, o.order_number, o.status, o.total_amount, o.created_at FROM orders o WHERE o.user_id = ${id} ORDER BY o.id DESC LIMIT 20`;
    const fb = await run(fallback);
    result = { ...fb, fallbackFrom: result.error, usedFallback: true, sql: `${sql} /* fallback: ${fallback} */` };
  }
  send(res, result, { category: 'Stored Procedure', endpoint: '/vulnerable/sqli/stored-procedure', parameter: 'id', payload: id });
};
