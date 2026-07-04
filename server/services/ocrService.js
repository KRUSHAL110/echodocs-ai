const Tesseract = require('tesseract.js');
const path = require('path');

const extractTextFromImage = async (filePath, language = 'eng') => {
  try {
    const langMap = {
      en: 'eng', hi: 'hin', gu: 'guj', es: 'spa',
      fr: 'fra', de: 'deu', ja: 'jpn', zh: 'chi_sim', ar: 'ara'
    };
    const tesseractLang = langMap[language] || 'eng';

    const { data: { text, confidence } } = await Tesseract.recognize(filePath, tesseractLang, {
      logger: () => {}
    });

    const cleaned = text.trim();
    return {
      text: cleaned,
      confidence: Math.round(confidence),
      wordCount: cleaned.split(/\s+/).filter(Boolean).length
    };
  } catch (err) {
    console.error('OCR error:', err.message);
    return { text: '', confidence: 0, wordCount: 0, error: err.message };
  }
};

module.exports = { extractTextFromImage };
