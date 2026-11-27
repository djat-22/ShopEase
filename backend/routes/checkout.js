// Checkout Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// CHECKOUT - VULNERABLE: Multi-parameter SQLi
async function checkoutVulnerable(req, res) {
  const { billing_address, payment_method, coupon_code } = req.body || {};

  if (!billing_address || !payment_method) {
    return res.status(400).json({ error: 'Billing address and payment method required' });
  }

  // Guest checkout falls back to the storefront user (or user 1) when the email
  // is not a registered account. The remaining values stay raw-interpolated so
  // the CH-016 coupon injection is still exploitable.
  const headerUserId = Number(req.get('X-Shopease-User-Id'));
  const fallbackUserId = Number.isInteger(headerUserId) && headerUserId > 0 ? headerUserId : 1;

  // VULNERABLE: Direct string interpolation of multiple parameters
  // Attackers can inject SQL via coupon_code parameter
  const couponValue = coupon_code == null ? '' : coupon_code;
  const sql = `INSERT INTO orders (order_number, user_id, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, coupon_id, coupon_code, shipping_address_id, billing_address_id, payment_method, payment_status)
               VALUES ('${generateOrderNumber()}', COALESCE((SELECT id FROM users WHERE email = '${billing_address.email}'), ${fallbackUserId}), 'pending',
                       ${billing_address.total}, ${billing_address.discount}, ${billing_address.shipping}, ${billing_address.tax},
                       (${billing_address.total} - ${billing_address.discount} + ${billing_address.shipping} + ${billing_address.tax}),
                       (SELECT id FROM coupons WHERE code = '${couponValue}'),
                       '${couponValue}',
                       COALESCE((SELECT id FROM addresses WHERE first_name = '${billing_address.first_name}' AND last_name = '${billing_address.last_name}' AND address_line1 = '${billing_address.address_line1}' LIMIT 1), 1),
                       COALESCE((SELECT id FROM addresses WHERE first_name = '${billing_address.first_name}' AND last_name = '${billing_address.last_name}' AND address_line1 = '${billing_address.address_line1}' LIMIT 1), 1),
                       '${payment_method}', 'pending')`;

  try {
    await db.rawQuery(sql);
    res.json({ success: true, message: 'Checkout successful' });
  } catch (err) {
    console.error('[Checkout] Vulnerable error:', err.message);
    res.status(500).json({ error: 'Checkout failed' });
  }
}

function generateOrderNumber() {
  return 'ORD-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
}

module.exports = {
  checkoutVulnerable
};
