const db = require('../../database/connection');

async function ensureSqliLab() {
  await db.rawQuery(`CREATE TABLE IF NOT EXISTS sqli_lab_runs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    run_id VARCHAR(64) NOT NULL,
    category VARCHAR(64) NOT NULL,
    test_id VARCHAR(32) NOT NULL,
    status VARCHAR(16) NOT NULL,
    severity VARCHAR(16),
    endpoint VARCHAR(255),
    method VARCHAR(16),
    parameter_name VARCHAR(128),
    payload TEXT,
    expected_result TEXT,
    actual_result MEDIUMTEXT,
    http_response MEDIUMTEXT,
    database_evidence MEDIUMTEXT,
    execution_time_ms INT,
    vulnerability_status VARCHAR(32),
    impact TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX(run_id), INDEX(category), INDEX(test_id)
  )`);

  await db.rawQuery(`CREATE TABLE IF NOT EXISTS sqli_lab_disposable (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    kind VARCHAR(64), ref_id VARCHAR(128), note TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  try {
    await db.rawQuery(`DROP PROCEDURE IF EXISTS sp_get_user_orders`);
    await db.rawQuery(`CREATE PROCEDURE sp_get_user_orders(IN uid INT)
      BEGIN
        SELECT o.id, o.order_number, o.status, o.total_amount, o.created_at
        FROM orders o WHERE o.user_id = uid ORDER BY o.id DESC LIMIT 20;
      END`);
  } catch (e) {
    console.warn('[SQLiLab] Stored procedure setup skipped:', e.message);
  }
}

module.exports = { ensureSqliLab };
