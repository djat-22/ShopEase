const express = require('express');
const controllers = require('../../controllers/sqli');

const router = express.Router();

router.get('/categories', (req, res) => {
  res.json({
    success: true,
    categories: controllers.map(c => ({
      id: c.id, slug: c.slug, name: c.name, methods: c.methods, parameter: c.param, location: c.location,
      endpoint: `/vulnerable/sqli/${c.slug}`
    }))
  });
});

for (const c of controllers) {
  const base = `/${c.slug}`;
  router.get(base, c.handler);
  router.post(base, c.handler);
  router.put(base, c.handler);
  router.patch(base, c.handler);
  router.delete(base, c.handler);
  // Path parameter support
  router.get(`${base}/:id`, c.handler);
  router.post(`${base}/:id`, c.handler);
  router.put(`${base}/:id`, c.handler);
  router.patch(`${base}/:id`, c.handler);
  router.delete(`${base}/:id`, c.handler);
}

module.exports = router;
