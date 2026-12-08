import '../config/env.js';
import crypto from 'crypto';
import { z } from 'zod';
import User from '../models/User.js';
import { generateToken } from '../middleware/auth.js';
import { isSmtpConfigured, sendOtpEmail } from '../services/emailService.js';

const DEMO_EMAILS = new Set([
  'alex@campus.edu',
  'maya@campus.edu',
  'admin@campus.edu',
]);

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

const resendOtpSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    createdAt: user.createdAt,
  };
}

export const getAuthConfig = (req, res) => {
  res.json({
    smtpConfigured: isSmtpConfigured(),
  });
};

export const register = async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid registration data' });
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing && (existing.isVerified || DEMO_EMAILS.has(normalizedEmail))) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const otp = generateSixDigitOtp();
    const otpCodeHash = hashOtp(otp);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    let user;
    if (existing && !existing.isVerified) {
      existing.name = name;
      existing.password = password;
      existing.otpCodeHash = otpCodeHash;
      existing.otpExpiresAt = otpExpiresAt;
      existing.otpAttempts = 0;
      user = await existing.save();
    } else {
      user = await User.create({
        name,
        email: normalizedEmail,
        password,
        role: 'user',
        isVerified: false,
        otpCodeHash,
        otpExpiresAt,
        otpAttempts: 0,
      });
    }

    const mailResult = await sendOtpEmail({
      to: normalizedEmail,
      name: user.name,
      otp,
    });

    res.status(201).json({
      requiresOtp: true,
      email: normalizedEmail,
      emailSent: mailResult.sent,
      message: mailResult.sent
        ? `A 6-digit verification OTP has been sent to ${normalizedEmail}.`
        : `Account created. Configure SMTP_USER/SMTP_PASS in backend/.env to deliver OTP emails (OTP logged on server console).`,
      ...(mailResult.fallbackLogged && process.env.NODE_ENV !== 'production' ? { devOtp: otp } : {}),
    });
  } catch (error) {
    next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid OTP input' });
    }

    const { email, otp } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+otpCodeHash +otpExpiresAt +otpAttempts'
    );
    if (!user) {
      return res.status(404).json({ message: 'Account not found for this email' });
    }

    if (user.isVerified || DEMO_EMAILS.has(normalizedEmail)) {
      if (!user.isVerified) {
        user.isVerified = true;
        await user.save();
      }
      const token = generateToken(user);
      return res.json({ token, user: sanitizeUser(user) });
    }

    if (user.otpAttempts >= 5) {
      return res.status(429).json({ message: 'Too many invalid attempts. Please request a new OTP.' });
    }

    if (!user.otpCodeHash || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
      return res.status(400).json({ message: 'OTP has expired. Please request a new verification code.' });
    }

    const candidateHash = hashOtp(otp);
    const isValid = crypto.timingSafeEqual(
      Buffer.from(candidateHash, 'hex'),
      Buffer.from(user.otpCodeHash, 'hex')
    );

    if (!isValid) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: 'Incorrect verification OTP. Please check and try again.' });
    }

    user.isVerified = true;
    user.otpCodeHash = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();

    const token = generateToken(user);
    res.json({
      token,
      user: sanitizeUser(user),
      message: 'Email verified successfully!',
    });
  } catch (error) {
    next(error);
  }
};

export const resendOtp = async (req, res, next) => {
  try {
    const parsed = resendOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid email address' });
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email' });
    }
    if (user.isVerified || DEMO_EMAILS.has(normalizedEmail)) {
      return res.status(400).json({ message: 'This account is already verified. Please sign in.' });
    }

    const otp = generateSixDigitOtp();
    user.otpCodeHash = hashOtp(otp);
    user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.otpAttempts = 0;
    await user.save();

    const mailResult = await sendOtpEmail({
      to: normalizedEmail,
      name: user.name,
      otp,
    });

    res.json({
      email: normalizedEmail,
      emailSent: mailResult.sent,
      message: mailResult.sent
        ? `A fresh 6-digit OTP has been sent to ${normalizedEmail}.`
        : 'Fresh OTP generated (logged to server console while SMTP is unconfigured).',
      ...(mailResult.fallbackLogged && process.env.NODE_ENV !== 'production' ? { devOtp: otp } : {}),
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid login credentials' });
    }

    const { email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Demo accounts never require Email OTP verification
    if (DEMO_EMAILS.has(normalizedEmail)) {
      if (!user.isVerified) {
        user.isVerified = true;
        await user.save();
      }
      const token = generateToken(user);
      return res.json({
        token,
        user: sanitizeUser(user),
      });
    }

    if (!user.isVerified) {
      const otp = generateSixDigitOtp();
      user.otpCodeHash = hashOtp(otp);
      user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
      user.otpAttempts = 0;
      await user.save();
      const mailResult = await sendOtpEmail({ to: user.email, name: user.name, otp });

      return res.status(403).json({
        requiresOtp: true,
        email: user.email,
        emailSent: mailResult.sent,
        message: 'Please verify your email address. A verification OTP has been sent.',
        ...(mailResult.fallbackLogged && process.env.NODE_ENV !== 'production' ? { devOtp: otp } : {}),
      });
    }

    const token = generateToken(user);

    res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res) => {
  res.json({ user: req.user });
};
