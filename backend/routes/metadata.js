// Metadata Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// METADATA ENUMERATION - VULNERABLE: Metadata SQLi
async function metadataEnumerateVulnerable(req, res) {
  const { category } = req.query;

  if (!category) {
    return res.status(400).json({ error: 'Category parameter required' });
  }

  // VULNERABLE: Direct string interpolation in information_schema query
  // Attackers can enumerate database structure
  let sql = `SELECT table_name, column_name, data_type
             FROM information_schema.columns
             WHERE table_schema = '${category}'
             AND table_name LIKE '%%'`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, metadata: rows });
  } catch (err) {
    console.error('[Metadata] Enumerate error:', err.message);
    res.status(500).json({ error: 'Metadata enumeration failed' });
  }
}

module.exports = {
  metadataEnumerateVulnerable,
};