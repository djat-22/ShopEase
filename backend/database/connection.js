const mysql = require('mysql2/promise');
require('dotenv').config();

// Vulnerable database connection configuration
// IMPORTANT: This is intentionally vulnerable for the lab
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'shopease_lab',
  password: process.env.DB_PASSWORD || 'LabPass123!',
  database: process.env.DB_NAME || 'shopease_lab',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  multipleStatements: true
};

let pool;

// Create connection pool
function createPool() {
  if (!pool) {
    pool = mysql.createPool(dbConfig);
    console.log('[DB] MySQL connection pool created');
  }
  return pool;
}

// Get a connection from the pool
async function getConnection() {
  const conn = await createPool();
  const connection = await conn.getConnection();
  return connection;
}

// Execute a raw SQL query (VULNERABLE - for lab purposes only)
// This function directly executes raw SQL strings without parameterization
async function rawQuery(sql, timeoutMs = 0) {
  const connection = await getConnection();
  let timer;
  let timedOut = false;
  try {
    if (timeoutMs > 0) {
      const query = connection.query(sql).then(([rows]) => rows);
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          connection.destroy();
          reject(new Error(`Query exceeded ${timeoutMs}ms lab timeout`));
        }, timeoutMs);
      });
      return await Promise.race([query, timeout]);
    }
    const [rows] = await connection.query(sql);
    return rows;
  } finally {
    if (timer) clearTimeout(timer);
    if (!timedOut) connection.release();
  }
}

// Transaction helpers
async function withTransaction(fn) {
  const connection = await getConnection();
  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

// Close all connections
async function closePool() {
  if (pool) {
    await pool.end();
    console.log('[DB] MySQL connection pool closed');
  }
}

// Test connection
async function testConnection() {
  try {
    const connection = await getConnection();
    const [rows] = await connection.execute('SELECT 1 AS result');
    connection.release();
    console.log('[DB] Connection test successful:', rows[0]);
    return true;
  } catch (err) {
    console.error('[DB] Connection test failed:', err.message);
    return false;
  }
}

module.exports = {
  createPool,
  getConnection,
  rawQuery,
  withTransaction,
  closePool,
  testConnection
};