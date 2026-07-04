const path = require('path');
const fs = require('fs');
const Document = require('../models/Document');
const { parseDocument } = require('../services/parseService');
const { extractTextFromImage } = require('../services/ocrService');
const {
  generateSummary, generateExplanation, extractKeyPoints,
  extractKeywords, generateQA, generateFlashcards, translateText
} = require('../services/aiService');

const STEPS = [
  'upload_complete', 'extracting_text', 'running_ocr',
  'understanding_content', 'generating_summary', 'completed'
];

const uploadDocument = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const { originalname, filename, mimetype, size, path: filePath } = req.file;
    const ext = path.extname(originalname).toLowerCase();

    const doc = await Document.create({
      user: req.user._id,
      originalName: originalname,
      fileName: filename,
      fileType: mimetype,
      fileSize: size,
      filePath,
      status: 'processing',
      processingSteps: STEPS.map(s => ({ step: s, status: 'pending' }))
    });

    // Process async
    processDocument(doc._id, filePath, ext, req.user.preferences?.defaultLanguage || 'en');

    req.user.stats.documentsUploaded += 1;
    await req.user.save();

    res.status(201).json({ message: 'Document uploaded, processing started', document: doc });
  } catch (err) {
    next(err);
  }
};

const processDocument = async (docId, filePath, ext, language) => {
  const updateStep = async (step, status) => {
    await Document.findByIdAndUpdate(docId, {
      $set: {
        'processingSteps.$[el].status': status,
        'processingSteps.$[el].completedAt': status === 'completed' ? new Date() : undefined
      }
    }, { arrayFilters: [{ 'el.step': step }] });
  };

  try {
    await updateStep('upload_complete', 'completed');

    let text = '';
    let pageCount = 1;
    let wordCount = 0;

    const imageExts = ['.jpg', '.jpeg', '.png', '.webp'];

    if (imageExts.includes(ext)) {
      await updateStep('running_ocr', 'processing');
      const result = await extractTextFromImage(filePath, language);
      text = result.text;
      wordCount = result.wordCount;
      await updateStep('running_ocr', 'completed');
      await updateStep('extracting_text', 'completed');
    } else {
      await updateStep('extracting_text', 'processing');
      const result = await parseDocument(filePath, ext);
      text = result.text;
      pageCount = result.pageCount;
      wordCount = result.wordCount;
      await updateStep('extracting_text', 'completed');
      await updateStep('running_ocr', 'completed');
    }

    await Document.findByIdAndUpdate(docId, { extractedText: text, wordCount, pageCount });

    if (text && text.length > 50) {
      await updateStep('understanding_content', 'processing');
      const [summary, keyPoints, keywords, qa, flashcards] = await Promise.allSettled([
        generateSummary(text),
        extractKeyPoints(text),
        extractKeywords(text),
        generateQA(text),
        generateFlashcards(text)
      ]);

      await updateStep('understanding_content', 'completed');
      await updateStep('generating_summary', 'processing');

      await Document.findByIdAndUpdate(docId, {
        'aiContent.summary': summary.value || '',
        'aiContent.keyPoints': keyPoints.value || [],
        'aiContent.keywords': keywords.value || [],
        'aiContent.questions': qa.value || [],
        'aiContent.flashcards': flashcards.value || []
      });

      await updateStep('generating_summary', 'completed');
    } else {
      await updateStep('understanding_content', 'completed');
      await updateStep('generating_summary', 'completed');
    }

    await Document.findByIdAndUpdate(docId, { status: 'completed' });
    await updateStep('completed', 'completed');
  } catch (err) {
    console.error('Document processing error:', err);
    await Document.findByIdAndUpdate(docId, { status: 'error' });
  }
};

const getDocuments = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, starred } = req.query;
    const filter = { user: req.user._id };
    if (status) filter.status = status;
    if (starred === 'true') filter.isStarred = true;

    const docs = await Document.find(filter)
      .select('-extractedText -aiContent')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('audioFiles', 'fileName voice duration');

    const total = await Document.countDocuments(filter);
    res.json({ documents: docs, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

const getDocument = async (req, res, next) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id })
      .populate('audioFiles');
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    doc.viewCount += 1;
    doc.lastViewedAt = new Date();
    await doc.save();

    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
};

const getDocumentStatus = async (req, res, next) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id })
      .select('status processingSteps wordCount pageCount');
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    res.json({ status: doc.status, steps: doc.processingSteps, wordCount: doc.wordCount, pageCount: doc.pageCount });
  } catch (err) {
    next(err);
  }
};

const updateDocument = async (req, res, next) => {
  try {
    const { originalName, isStarred, tags, notes } = req.body;
    const updates = {};
    if (originalName !== undefined) updates.originalName = originalName;
    if (isStarred !== undefined) updates.isStarred = isStarred;
    if (tags !== undefined) updates.tags = tags;
    if (notes !== undefined) updates.notes = notes;

    const doc = await Document.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      updates,
      { new: true }
    );
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    res.json({ message: 'Document updated', document: doc });
  } catch (err) {
    next(err);
  }
};

const deleteDocument = async (req, res, next) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    if (fs.existsSync(doc.filePath)) fs.unlinkSync(doc.filePath);
    await doc.deleteOne();

    res.json({ message: 'Document deleted' });
  } catch (err) {
    next(err);
  }
};

const translateDocument = async (req, res, next) => {
  try {
    const { targetLanguage } = req.body;
    if (!targetLanguage) return res.status(400).json({ error: 'Target language required' });

    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    if (!doc.extractedText) return res.status(400).json({ error: 'No text to translate' });

    const translated = await translateText(doc.extractedText, targetLanguage);
    res.json({ translatedText: translated, language: targetLanguage });
  } catch (err) {
    next(err);
  }
};

const getExplanation = async (req, res, next) => {
  try {
    const { mode = 'simple' } = req.body;
    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    if (!doc.extractedText) return res.status(400).json({ error: 'No text available' });

    const explanation = await generateExplanation(doc.extractedText, mode);
    await Document.findByIdAndUpdate(doc._id, { 'aiContent.explanation': explanation });
    res.json({ explanation, mode });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadDocument, getDocuments, getDocument, getDocumentStatus,
  updateDocument, deleteDocument, translateDocument, getExplanation
};
