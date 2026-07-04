const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { chat, clearHistory, getHistory } = require('../controllers/chatController');

router.use(protect);

router.post('/:id', chat);
router.get('/:id/history', getHistory);
router.delete('/:id/history', clearHistory);

module.exports = router;
