const express = require('express');
const controller = require('./public-banner.controller');

const router = express.Router();
router.get('/', controller.listHomeBanners);

module.exports = router;
