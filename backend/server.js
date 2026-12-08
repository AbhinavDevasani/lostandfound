import './config/env.js';
import express from 'express';
import http from 'http';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

import { connectDB } from './config/db.js';
import { isCloudinaryConfigured } from './config/cloudinary.js';
import { getJwtSecret } from './middleware/auth.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { setSocketIO } from './utils/socket.js';
import { isGeminiConfigured } from './services/geminiClient.js';

import authRoutes from './routes/authRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import verificationRoutes from './routes/verificationRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import recoveryRoutes from './routes/recoveryRoutes.js';
import chatbotRoutes from './routes/chatbotRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const configuredOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = Array.from(
  new Set([...configuredOrigins, 'http://localhost:5173', 'http://127.0.0.1:5173'])
);

const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: true,
  },
});

setSocketIO(io);

io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) {
    return next();
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    socket.user = decoded;
  } catch {
    // Allow unauthenticated sockets on public rooms if needed, or ignore invalid token
  }
  next();
});

io.on('connection', (socket) => {
  if (socket.user?.id) {
    socket.join(`user:${socket.user.id}`);
    if (socket.user.role === 'admin') {
      socket.join('admins');
    }
  }

  socket.on('disconnect', () => {});
});

// Middleware
app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
    optionsSuccessStatus: 204,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded images statically (used when Cloudinary is not configured or for local fallback)
app.use('/uploads', express.static(UPLOADS_DIR));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Lost & Found Detective API',
    geminiConfigured: isGeminiConfigured(),
    cloudinaryConfigured: isCloudinaryConfigured(),
    mongoConfigured: Boolean(process.env.MONGO_URI?.trim()),
    timestamp: new Date().toISOString(),
  });
});

// REST Routes
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/verification', verificationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/recovery', recoveryRoutes);
app.use('/api/chatbot', chatbotRoutes);

// 404 handler for /api
app.use('/api/*', (req, res) => {
  res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  if (err.name === 'MulterError') {
    return res.status(400).json({ message: `Image upload error: ${err.message}` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource ID format' });
  }
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
  });
});

const PORT = process.env.PORT || 5000;

export async function startServer({ autoSeedIfEmpty = false } = {}) {
  await connectDB();

  if (autoSeedIfEmpty) {
    const { seedIfDatabaseEmpty } = await import('./scripts/seedData.js');
    await seedIfDatabaseEmpty();
  }

  return new Promise((resolve) => {
    server.listen(PORT, () => {
      console.log(`[Server] Lost & Found Detective running on http://localhost:${PORT}`);
      console.log(`[AI] Gemini API Configured: ${isGeminiConfigured()}`);
      console.log(`[Storage] Cloudinary Configured: ${isCloudinaryConfigured()}`);
      resolve(server);
    });
  });
}

// Start server when run directly
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer({ autoSeedIfEmpty: true }).catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export { app, server, io };
