const Document = require('../models/Document');
const { chatWithDocument } = require('../services/aiService');

// In-memory chat history per session (production: store in DB)
const chatHistories = new Map();

const chat = async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    if (!doc.extractedText) return res.status(400).json({ error: 'Document has no text content' });

    const historyKey = `${req.user._id}:${doc._id}`;
    const history = chatHistories.get(historyKey) || [];

    const reply = await chatWithDocument(doc.extractedText, message.trim(), history);

    history.push(
      { role: 'user', content: message.trim() },
      { role: 'assistant', content: reply }
    );
    // Keep last 20 messages
    if (history.length > 20) history.splice(0, 2);
    chatHistories.set(historyKey, history);

    res.json({
      reply,
      history: history.map(h => ({ role: h.role, content: h.content }))
    });
  } catch (err) {
    next(err);
  }
};

const clearHistory = async (req, res) => {
  const historyKey = `${req.user._id}:${req.params.id}`;
  chatHistories.delete(historyKey);
  res.json({ message: 'Chat history cleared' });
};

const getHistory = async (req, res) => {
  const historyKey = `${req.user._id}:${req.params.id}`;
  const history = chatHistories.get(historyKey) || [];
  res.json({ history });
};

module.exports = { chat, clearHistory, getHistory };
