const path = require('path');
const fs = require('fs');
const Document = require('../models/Document');
const AudioFile = require('../models/AudioFile');
const { generateAudio, deleteAudioFile, VOICES } = require('../services/ttsService');

const generateAudioFile = async (req, res, next) => {
  try {
    const { voice = 'alloy', speed = 1.0, textType = 'original', readingMode = 'full' } = req.body;

    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    let textToConvert = doc.extractedText;
    if (textType === 'summary') textToConvert = doc.aiContent?.summary || doc.extractedText;
    if (textType === 'explanation') textToConvert = doc.aiContent?.explanation || doc.extractedText;
    if (textType === 'keypoints') textToConvert = (doc.aiContent?.keyPoints || []).join('. ');

    if (!textToConvert || textToConvert.length < 5) {
      return res.status(400).json({ error: 'No text available for audio generation' });
    }

    const result = await generateAudio(textToConvert, { voice, speed });

    const audioFile = await AudioFile.create({
      user: req.user._id,
      document: doc._id,
      fileName: result.fileName,
      filePath: result.filePath,
      fileSize: result.fileSize,
      voice,
      speed,
      textType,
      readingMode
    });

    await Document.findByIdAndUpdate(doc._id, { $push: { audioFiles: audioFile._id } });

    req.user.stats.audioGenerated += 1;
    await req.user.save();

    res.json({
      message: 'Audio generated successfully',
      audioFile: {
        ...audioFile.toObject(),
        url: result.url
      }
    });
  } catch (err) {
    next(err);
  }
};

const getAudioFiles = async (req, res, next) => {
  try {
    const audioFiles = await AudioFile.find({
      document: req.params.id,
      user: req.user._id
    }).sort({ createdAt: -1 });

    const withUrls = audioFiles.map(af => ({
      ...af.toObject(),
      url: `/audio/${af.fileName}`
    }));

    res.json({ audioFiles: withUrls });
  } catch (err) {
    next(err);
  }
};

const deleteAudio = async (req, res, next) => {
  try {
    const audioFile = await AudioFile.findOne({ _id: req.params.audioId, user: req.user._id });
    if (!audioFile) return res.status(404).json({ error: 'Audio file not found' });

    deleteAudioFile(audioFile.filePath);
    await Document.findByIdAndUpdate(audioFile.document, { $pull: { audioFiles: audioFile._id } });
    await audioFile.deleteOne();

    res.json({ message: 'Audio file deleted' });
  } catch (err) {
    next(err);
  }
};

const trackPlay = async (req, res, next) => {
  try {
    await AudioFile.findByIdAndUpdate(req.params.audioId, {
      $inc: { playCount: 1 },
      lastPlayedAt: new Date()
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

const getVoices = (req, res) => {
  res.json({ voices: VOICES });
};

module.exports = { generateAudioFile, getAudioFiles, deleteAudio, trackPlay, getVoices };
