const router = require('express').Router();
const { getThreads, getConversation, sendMessage } = require('../controllers/messagesController');
const { requireAuth, requireCsrf } = require('./productRoutes'); // or duplicate the two middleware functions

router.get('/threads', requireAuth, getThreads);
router.get('/:userId', requireAuth, getConversation);
router.post('/', requireAuth, requireCsrf, sendMessage);

module.exports = router;
