const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const parseDocument = async (filePath, fileType) => {
  const ext = path.extname(filePath).toLowerCase();

  try {
    if (ext === '.pdf') return await parsePDF(filePath);
    if (ext === '.docx') return await parseDocx(filePath);
    if (ext === '.pptx') return await parsePptx(filePath);
    if (ext === '.txt') return await parseTxt(filePath);
    return { text: '', pageCount: 0, wordCount: 0 };
  } catch (err) {
    console.error('Parse error:', err.message);
    return { text: '', pageCount: 0, wordCount: 0, error: err.message };
  }
};

const parsePDF = async (filePath) => {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  const text = data.text.trim();
  return {
    text,
    pageCount: data.numpages,
    wordCount: text.split(/\s+/).filter(Boolean).length
  };
};

const parseDocx = async (filePath) => {
  const result = await mammoth.extractRawText({ path: filePath });
  const text = result.value.trim();
  return {
    text,
    pageCount: 1,
    wordCount: text.split(/\s+/).filter(Boolean).length
  };
};

const parsePptx = async (filePath) => {
  try {
    const officeparser = require('officeparser');
    const text = await new Promise((resolve, reject) => {
      officeparser.parseOffice(filePath, (data, err) => {
        if (err) reject(err);
        else resolve(data);
      });
    });
    const cleaned = (text || '').trim();
    return {
      text: cleaned,
      pageCount: 1,
      wordCount: cleaned.split(/\s+/).filter(Boolean).length
    };
  } catch {
    return { text: '', pageCount: 0, wordCount: 0 };
  }
};

const parseTxt = async (filePath) => {
  const text = fs.readFileSync(filePath, 'utf8').trim();
  return {
    text,
    pageCount: 1,
    wordCount: text.split(/\s+/).filter(Boolean).length
  };
};

module.exports = { parseDocument };
