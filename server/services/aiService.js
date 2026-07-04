const OpenAI = require('openai');

const getClient = () => {
  if (!process.env.OPENAI_API_KEY) return null;
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
};

const truncate = (text, maxChars = 12000) =>
  text.length > maxChars ? text.slice(0, maxChars) + '...' : text;

const generateSummary = async (text) => {
  const openai = getClient();
  if (!openai) return 'AI service not configured. Please add your OpenAI API key.';
  const res = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'You are an expert document summarizer. Create a concise, informative summary.' },
      { role: 'user', content: `Summarize this document in 3-5 paragraphs:\n\n${truncate(text)}` }
    ],
    max_tokens: 600
  });
  return res.choices[0].message.content;
};

const generateExplanation = async (text, mode = 'simple') => {
  const openai = getClient();
  if (!openai) return 'AI service not configured.';
  const prompts = {
    simple: 'Explain this document like I am 10 years old. Use simple words and examples.',
    teacher: 'Explain this document like a teacher would to students. Be educational and clear.',
    podcast: 'Rewrite this as an engaging podcast script with a host discussing the content.',
    storytelling: 'Retell the key information as an engaging story.',
    professional: 'Provide a professional narration of this document.',
    interview: 'Present this as an interview Q&A format exploring the key topics.',
    motivational: 'Present this content in a motivational, inspiring way.'
  };
  const res = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: prompts[mode] || prompts.simple },
      { role: 'user', content: truncate(text) }
    ],
    max_tokens: 800
  });
  return res.choices[0].message.content;
};

const extractKeyPoints = async (text) => {
  const openai = getClient();
  if (!openai) return ['AI service not configured.'];
  const res = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'Extract 5-10 key points from the document. Return as a JSON array of strings.' },
      { role: 'user', content: truncate(text) }
    ],
    response_format: { type: 'json_object' },
    max_tokens: 500
  });
  try {
    const parsed = JSON.parse(res.choices[0].message.content);
    return parsed.points || parsed.keyPoints || parsed.key_points || Object.values(parsed)[0] || [];
  } catch {
    return [res.choices[0].message.content];
  }
};

const extractKeywords = async (text) => {
  const openai = getClient();
  if (!openai) return [];
  const res = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'Extract 10-15 important keywords from this document. Return JSON: {"keywords": [...]}' },
      { role: 'user', content: truncate(text, 6000) }
    ],
    response_format: { type: 'json_object' },
    max_tokens: 200
  });
  try {
    return JSON.parse(res.choices[0].message.content).keywords || [];
  } catch {
    return [];
  }
};

const generateQA = async (text) => {
  const openai = getClient();
  if (!openai) return [];
  const res = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'Generate 5 Q&A pairs from this document. Return JSON: {"qa": [{"question": "...", "answer": "..."}]}' },
      { role: 'user', content: truncate(text) }
    ],
    response_format: { type: 'json_object' },
    max_tokens: 700
  });
  try {
    return JSON.parse(res.choices[0].message.content).qa || [];
  } catch {
    return [];
  }
};

const generateFlashcards = async (text) => {
  const openai = getClient();
  if (!openai) return [];
  const res = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'Create 8 flashcards from this document. Return JSON: {"flashcards": [{"front": "...", "back": "..."}]}' },
      { role: 'user', content: truncate(text) }
    ],
    response_format: { type: 'json_object' },
    max_tokens: 700
  });
  try {
    return JSON.parse(res.choices[0].message.content).flashcards || [];
  } catch {
    return [];
  }
};

const translateText = async (text, targetLanguage) => {
  const openai = getClient();
  if (!openai) return text;
  const langNames = {
    hi: 'Hindi', gu: 'Gujarati', es: 'Spanish', fr: 'French',
    de: 'German', ja: 'Japanese', zh: 'Chinese', ar: 'Arabic', en: 'English'
  };
  const langName = langNames[targetLanguage] || targetLanguage;
  const res = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: `Translate the following text to ${langName}. Preserve the meaning and tone accurately.` },
      { role: 'user', content: truncate(text, 8000) }
    ],
    max_tokens: 2000
  });
  return res.choices[0].message.content;
};

const chatWithDocument = async (text, userMessage, history = []) => {
  const openai = getClient();
  if (!openai) return 'AI service not configured. Please add your OpenAI API key.';
  const messages = [
    {
      role: 'system',
      content: `You are an AI assistant helping users understand a document. Here is the document content:\n\n${truncate(text, 8000)}\n\nAnswer questions based on this document. Be helpful, accurate, and concise.`
    },
    ...history.slice(-10),
    { role: 'user', content: userMessage }
  ];
  const res = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages,
    max_tokens: 600
  });
  return res.choices[0].message.content;
};

module.exports = {
  generateSummary,
  generateExplanation,
  extractKeyPoints,
  extractKeywords,
  generateQA,
  generateFlashcards,
  translateText,
  chatWithDocument
};
