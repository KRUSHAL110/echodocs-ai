const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { generateAudioFile, getAudioFiles, deleteAudio, trackPlay, getVoices } = require('../controllers/audioController');

router.use(protect);

router.get('/voices', getVoices);
router.post('/:id/generate', generateAudioFile);
router.get('/:id/files', getAudioFiles);
router.delete('/:id/files/:audioId', deleteAudio);
router.post('/track/:audioId', trackPlay);

module.exports = router;
