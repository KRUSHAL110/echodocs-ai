const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  originalName: { type: String, required: true },
  fileName: { type: String, required: true },
  fileType: { type: String, required: true },
  fileSize: { type: Number, required: true },
  filePath: { type: String, required: true },
  status: {
    type: String,
    enum: ['uploading', 'processing', 'completed', 'error'],
    default: 'uploading'
  },
  processingSteps: [{
    step: String,
    status: { type: String, enum: ['pending', 'processing', 'completed', 'error'] },
    completedAt: Date
  }],
  extractedText: { type: String, default: '' },
  wordCount: { type: Number, default: 0 },
  pageCount: { type: Number, default: 0 },
  language: { type: String, default: 'en' },
  aiContent: {
    summary: String,
    explanation: String,
    keyPoints: [String],
    keywords: [String],
    definitions: [{ term: String, definition: String }],
    questions: [{ question: String, answer: String }],
    flashcards: [{ front: String, back: String }],
    importantDates: [{ date: String, event: String }]
  },
  audioFiles: [{ type: mongoose.Schema.Types.ObjectId, ref: 'AudioFile' }],
  isStarred: { type: Boolean, default: false },
  tags: [String],
  notes: { type: String, default: '' },
  viewCount: { type: Number, default: 0 },
  lastViewedAt: Date
}, { timestamps: true });

documentSchema.index({ user: 1, createdAt: -1 });
documentSchema.index({ user: 1, isStarred: 1 });

module.exports = mongoose.model('Document', documentSchema);
