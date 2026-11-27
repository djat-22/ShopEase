const express = require('express');
const router = express.Router();

const authBypassController = require('../controllers/auth-bypass');

router.post('/auth-bypass', authBypassController.authBypass);

module.exports = router;
