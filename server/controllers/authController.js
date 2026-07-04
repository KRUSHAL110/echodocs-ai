const User = require('../models/User');
const { generateToken } = require('../middleware/auth');

// Twilio client — only initialised when credentials are present
const getTwilio = () => {
  const sid   = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token || sid.startsWith('ACxxx')) return null;
  const twilio = require('twilio');
  return twilio(sid, token);
};

const isTwilioConfigured = () => {
  const sid = process.env.TWILIO_ACCOUNT_SID || '';
  return sid.startsWith('AC') && !sid.startsWith('ACxxx') &&
    !!process.env.TWILIO_AUTH_TOKEN &&
    !!process.env.TWILIO_PHONE_NUMBER;
};

// ---- Email Register ----
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ error: 'Name, email and password are required' });
    if (password.length < 6)
      return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already registered' });

    const user = await User.create({ name, email, password });
    const token = generateToken(user._id);
    res.status(201).json({ message: 'Account created successfully', token, user });
  } catch (err) { next(err); }
};

// ---- Email Login ----
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Email and password are required' });

    const user = await User.findOne({ email }).select('+password');
    if (!user || !user.password)
      return res.status(401).json({ error: 'Invalid email or password' });

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(401).json({ error: 'Invalid email or password' });

    const token = generateToken(user._id);
    res.json({ message: 'Login successful', token, user: user.toJSON() });
  } catch (err) { next(err); }
};

// ---- Phone: Send OTP ----
const sendOtp = async (req, res, next) => {
  try {
    const { phone, countryCode = '+91' } = req.body;
    if (!phone) return res.status(400).json({ error: 'Phone number is required' });

    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 7 || cleanPhone.length > 15)
      return res.status(400).json({ error: 'Enter a valid phone number' });

    // Rate limit: max 3 OTPs per 10 minutes per phone
    let user = await User.findOne({ phone: cleanPhone });
    if (user?.otp?.expiresAt && user.otp.attempts >= 3) {
      const minutesLeft = Math.ceil((user.otp.expiresAt - Date.now()) / 60000);
      if (minutesLeft > 0)
        return res.status(429).json({ error: `Too many OTP requests. Try again in ${minutesLeft} minute(s).` });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    if (!user) {
      user = new User({ name: 'User', phone: cleanPhone, countryCode, isVerified: false });
    }
    user.otp = { code: otp, expiresAt, attempts: 0 };
    user.countryCode = countryCode;
    await user.save();

    const fullPhone = `${countryCode}${cleanPhone}`;

    // ---- Send real SMS via Twilio ----
    if (isTwilioConfigured()) {
      try {
        const client = getTwilio();
        await client.messages.create({
          body: `Your EchoDocs AI verification code is: ${otp}\n\nThis code expires in 10 minutes. Do not share it with anyone.`,
          from: process.env.TWILIO_PHONE_NUMBER,
          to: fullPhone
        });

        return res.json({
          message: `OTP sent to ${countryCode} ****${cleanPhone.slice(-4)}`,
          expiresIn: 600
          // No demo_otp — real SMS sent
        });
      } catch (twilioErr) {
        console.error('Twilio error:', twilioErr.message);
        // Fall through to demo mode if Twilio fails
        return res.status(500).json({
          error: `SMS failed: ${twilioErr.message}. Check your Twilio number and credentials.`
        });
      }
    }

    // ---- Demo mode (no Twilio configured) ----
    console.log(`[DEMO OTP] Phone: ${fullPhone} → OTP: ${otp}`);
    res.json({
      message: 'OTP sent (demo mode)',
      demo_otp: otp,
      expiresIn: 600
    });

  } catch (err) { next(err); }
};

// ---- Phone: Verify OTP ----
const verifyOtp = async (req, res, next) => {
  try {
    const { phone, otp, name } = req.body;
    if (!phone || !otp) return res.status(400).json({ error: 'Phone and OTP are required' });

    const cleanPhone = phone.replace(/\D/g, '');
    const user = await User.findOne({ phone: cleanPhone });

    if (!user || !user.otp?.code)
      return res.status(400).json({ error: 'No OTP found. Please request a new one.' });

    if (user.otp.attempts >= 5)
      return res.status(429).json({ error: 'Too many attempts. Please request a new OTP.' });

    if (new Date() > user.otp.expiresAt)
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });

    if (user.otp.code !== otp.toString()) {
      user.otp.attempts += 1;
      await user.save();
      const left = 5 - user.otp.attempts;
      return res.status(400).json({
        error: `Invalid OTP. ${left} attempt${left !== 1 ? 's' : ''} remaining.`
      });
    }

    // ✅ OTP correct
    user.otp      = undefined;
    user.isVerified = true;
    if (name && (!user.name || user.name === 'User')) user.name = name.trim();
    await user.save();

    const token = generateToken(user._id);
    res.json({
      message: 'Phone verified successfully',
      token,
      user: user.toJSON(),
      isNewUser: !user.name || user.name === 'User'
    });
  } catch (err) { next(err); }
};

// ---- Get Me ----
const getMe = async (req, res) => {
  res.json({ user: req.user });
};

// ---- Update Profile ----
const updateProfile = async (req, res, next) => {
  try {
    const { name, preferences } = req.body;
    const updates = {};
    if (name) updates.name = name;
    if (preferences) updates.preferences = { ...req.user.preferences, ...preferences };
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ message: 'Profile updated', user });
  } catch (err) { next(err); }
};

// ---- Delete Account ----
const deleteAccount = async (req, res, next) => {
  try {
    const Document  = require('../models/Document');
    const AudioFile = require('../models/AudioFile');
    const fs = require('fs');
    const path = require('path');

    // Delete all user's documents and audio files
    const docs = await Document.find({ user: req.user._id });
    for (const doc of docs) {
      if (doc.filePath && fs.existsSync(doc.filePath)) fs.unlinkSync(doc.filePath);
    }

    const audios = await AudioFile.find({ user: req.user._id });
    for (const af of audios) {
      if (af.filePath && fs.existsSync(af.filePath)) fs.unlinkSync(af.filePath);
    }

    await Document.deleteMany({ user: req.user._id });
    await AudioFile.deleteMany({ user: req.user._id });
    await req.user.deleteOne();

    res.json({ message: 'Account deleted successfully' });
  } catch (err) { next(err); }
};

// ---- Google OAuth Callback ----
const googleCallback = async (req, res) => {
  const token = generateToken(req.user._id);
  res.redirect(`/?token=${token}&login=success`);
};

module.exports = { register, login, sendOtp, verifyOtp, getMe, updateProfile, deleteAccount, googleCallback };
