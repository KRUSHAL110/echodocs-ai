const mongoose = require('mongoose');

const audioFileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
  fileName: { type: String, required: true },
  filePath: { type: String, required: true },
  fileSize: { type: Number, default: 0 },
  duration: { type: Number, default: 0 },
  voice: { type: String, default: 'alloy' },
  speed: { type: Number, default: 1.0 },
  language: { type: String, default: 'en' },
  readingMode: { type: String, default: 'full' },
  textType: {
    type: String,
    enum: ['original', 'summary', 'explanation', 'keypoints'],
    default: 'original'
  },
  playCount: { type: Number, default: 0 },
  downloadCount: { type: Number, default: 0 },
  lastPlayedAt: Date
}, { timestamps: true });

module.exports = mongoose.model('AudioFile', audioFileSchema);
