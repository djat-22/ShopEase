// Users Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// PROFILE VIEW - VULNERABLE: Second-order SQLi
async function profileViewVulnerable(req, res) {
  const { user_id } = req.query;

  if (!user_id) {
    return res.status(400).json({ error: 'User ID required' });
  }

  // VULNERABLE: User ID directly interpolated
  // Previously stored SQLi in first_name/last_name can execute here
  const sql = `SELECT id, email, first_name, last_name, phone, role, created_at
               FROM users
               WHERE id = ${user_id}`;

  try {
    const rows = await db.rawQuery(sql);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ success: true, profile: rows[0] });

  } catch (err) {
    console.error('[Users] Profile view error:', err.message);
    res.status(500).json({ error: 'Failed to load profile' });
  }
}

// PROFILE UPDATE - VULNERABLE: Second-order SQLi
async function profileUpdateVulnerable(req, res) {
  const { user_id, first_name, last_name, phone } = req.body || {};

  if (!user_id) {
    return res.status(400).json({ error: 'User ID required' });
  }

  // VULNERABLE: Direct string interpolation - second-order SQLi
  // Attackers can inject SQL that will execute when profile is viewed
  const sql = `UPDATE users
               SET first_name = '${first_name}', last_name = '${last_name}', phone = '${phone}', updated_at = NOW()
               WHERE id = ${user_id}`;

  try {
    await db.rawQuery(sql);
    res.json({ success: true, message: 'Profile updated successfully' });

  } catch (err) {
    console.error('[Users] Profile update error:', err.message);
    res.status(500).json({ error: 'Failed to update profile' });
  }
}

module.exports = {
  profileViewVulnerable,
  profileUpdateVulnerable,
};