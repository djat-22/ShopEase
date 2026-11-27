// Coupons Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// COUPON VALIDATION - VULNERABLE: String-based SQLi
async function couponValidateVulnerable(req, res) {
  const { code } = req.body || req.query || {};

  if (!code) {
    return res.status(400).json({ error: 'Coupon code required' });
  }

  // VULNERABLE: Direct string interpolation - string-based SQLi
  // Attackers can bypass validation or extract data via ' OR '1'='1
  const sql = `SELECT id, code, name, type, value, minimum_amount, maximum_discount, used_count, usage_limit
               FROM coupons
               WHERE code = '${code}' AND is_active = TRUE`;

  try {
    const rows = await db.rawQuery(sql);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Invalid coupon code' });
    }

    const coupon = rows[0];

    // Check usage limit
    if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
      return res.status(400).json({ error: 'Coupon usage limit exceeded' });
    }

    res.json({
      success: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        name: coupon.name,
        type: coupon.type,
        value: coupon.value,
        minimum_amount: coupon.minimum_amount,
        maximum_discount: coupon.maximum_discount
      }
    });

  } catch (err) {
    console.error('[Coupons] Validate error:', err.message);
    res.status(500).json({ error: 'Failed to validate coupon' });
  }
}

module.exports = {
  couponValidateVulnerable,
};