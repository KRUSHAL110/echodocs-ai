const fs   = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const audioDir = path.join(__dirname, '../audio');
if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });

const VOICES = {
  alloy:   'Alloy (Neutral)',
  echo:    'Echo (Male)',
  fable:   'Fable (British)',
  onyx:    'Onyx (Deep Male)',
  nova:    'Nova (Female)',
  shimmer: 'Shimmer (Soft Female)'
};

// ---- Language map for gtts ----
const LANG_MAP = {
  en:'en', hi:'hi', gu:'gu', es:'es',
  fr:'fr', de:'de', ja:'ja', zh:'zh', ar:'ar'
};

const isOpenAIConfigured = () => {
  const key = process.env.OPENAI_API_KEY || '';
  return key.startsWith('sk-') && !key.includes('your-openai');
};

// ============================================================
// Main entry — uses OpenAI if configured, else free Google TTS
// ============================================================
const generateAudio = async (text, options = {}) => {
  if (!text || text.trim().length < 2) {
    throw new Error('No text to convert');
  }

  if (isOpenAIConfigured()) {
    return generateOpenAI(text, options);
  }

  console.log('ℹ️  OpenAI key not set — using free Google TTS');
  return generateFreeGTTS(text, options);
};

// ============================================================
// OpenAI TTS (premium, paid)
// ============================================================
const generateOpenAI = async (text, options = {}) => {
  const OpenAI = require('openai');
  const { voice = 'alloy', speed = 1.0, model = 'tts-1' } = options;
  const openai  = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const chunks  = chunkText(text, 4000);
  const tmpFiles = [];

  for (const chunk of chunks) {
    const mp3   = await openai.audio.speech.create({
      model, voice, input: chunk,
      speed: Math.min(Math.max(speed, 0.25), 4.0)
    });
    const tmp = path.join(audioDir, `${uuidv4()}_chunk.mp3`);
    fs.writeFileSync(tmp, Buffer.from(await mp3.arrayBuffer()));
    tmpFiles.push(tmp);
  }

  const fileName = `${uuidv4()}.mp3`;
  const filePath = path.join(audioDir, fileName);

  if (tmpFiles.length === 1) {
    fs.renameSync(tmpFiles[0], filePath);
  } else {
    const combined = Buffer.concat(tmpFiles.map(f => { const b = fs.readFileSync(f); fs.unlinkSync(f); return b; }));
    fs.writeFileSync(filePath, combined);
  }

  return { fileName, filePath, fileSize: fs.statSync(filePath).size, url: `/audio/${fileName}`, provider: 'openai' };
};

// ============================================================
// Free Google TTS via node-gtts (no API key needed)
// ============================================================
const generateFreeGTTS = async (text, options = {}) => {
  const gttsLang = LANG_MAP[options.language] || 'en';
  const fileName = `${uuidv4()}.mp3`;
  const filePath = path.join(audioDir, fileName);

  // gtts has ~100 char limit per request internally — node-gtts handles chunking
  // but for very long texts we chunk manually to be safe
  const parts = chunkText(text, 1500);

  if (parts.length === 1) {
    await gttsGenerate(parts[0], gttsLang, filePath);
  } else {
    // Generate each part, concatenate buffers
    const tmpFiles = [];
    for (const part of parts) {
      const tmp = path.join(audioDir, `${uuidv4()}_p.mp3`);
      await gttsGenerate(part, gttsLang, tmp);
      tmpFiles.push(tmp);
    }
    const combined = Buffer.concat(tmpFiles.map(f => { const b = fs.readFileSync(f); fs.unlinkSync(f); return b; }));
    fs.writeFileSync(filePath, combined);
  }

  const size = fs.existsSync(filePath) ? fs.statSync(filePath).size : 0;
  return { fileName, filePath, fileSize: size, url: `/audio/${fileName}`, provider: 'gtts' };
};

// Promisify gtts.save
const gttsGenerate = (text, lang, outPath) => new Promise((resolve, reject) => {
  try {
    const gTTS = require('node-gtts')(lang);
    gTTS.save(outPath, text, (err) => {
      if (err) reject(new Error('Google TTS failed: ' + err.message));
      else resolve();
    });
  } catch (e) {
    reject(e);
  }
});

// ---- chunk text at sentence boundaries ----
const chunkText = (text, maxChars) => {
  if (text.length <= maxChars) return [text];
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const chunks = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + s).length > maxChars && cur) { chunks.push(cur.trim()); cur = s; }
    else cur += s;
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks.length ? chunks : [text.slice(0, maxChars)];
};

const deleteAudioFile = (filePath) => {
  try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch {}
};

module.exports = { generateAudio, deleteAudioFile, VOICES, isOpenAIConfigured };
