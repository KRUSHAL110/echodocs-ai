const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');
const {
  uploadDocument, getDocuments, getDocument, getDocumentStatus,
  updateDocument, deleteDocument, translateDocument, getExplanation
} = require('../controllers/documentController');

router.use(protect);

router.post('/upload', upload.single('document'), uploadDocument);
router.get('/', getDocuments);
router.get('/:id', getDocument);
router.get('/:id/status', getDocumentStatus);
router.put('/:id', updateDocument);
router.delete('/:id', deleteDocument);
router.post('/:id/translate', translateDocument);
router.post('/:id/explain', getExplanation);

module.exports = router;
