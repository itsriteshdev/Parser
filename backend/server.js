import express from 'express';
import cors from 'cors';
import path from 'path';
import uploadRouter from './routes/upload.js';
import queryRouter from './routes/query.js';
import analyticsRouter from './routes/analytics.js';
import aiRouter from './routes/ai.js';
import aiService from './services/ai.service.js';
import vectorStoreService from './services/vectorstore.service.js';

const app = express();
const PORT = process.env.PORT || 8000;

// Enable CORS for frontend requests (React dev server on 5173 or other ports)
app.use(cors());

// Configure JSON and URL encoded payloads (increased limits for document uploads)
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Mount API routes
app.use('/api/upload', uploadRouter);
app.use('/api/query', queryRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/ai', aiRouter);

// Standard status health-check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Parser-Free Backend Service is healthy' });
});

// Start HTTP server (with retry on EADDRINUSE)
const maxAttempts = 5;
const tryListen = (port, attemptsLeft) => {
  const server = app.listen(port, () => {
    console.log(`====================================================`);
    console.log(`  Parser-Free QA Backend listening on port ${port}`);
    console.log(`  Health check: http://localhost:${port}/health`);
    console.log(`====================================================`);
  });

  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use.`);
      server.close?.();
      if (attemptsLeft > 1) {
        const nextPort = port + 1;
        console.log(`Attempting to listen on port ${nextPort} (${attemptsLeft - 1} attempts left)...`);
        setTimeout(() => tryListen(nextPort, attemptsLeft - 1), 300);
      } else {
        console.error(`No available ports found after ${maxAttempts} attempts. Exiting.`);
        process.exit(1);
      }
    } else {
      console.error('Server error while attempting to listen:', err);
      process.exit(1);
    }
  });
};

tryListen(Number(PORT), maxAttempts);

// Load vector store asynchronously; failure should not crash the entire server
(async () => {
  try {
    await vectorStoreService.load();
    console.log('Vector store loaded successfully.');
  } catch (err) {
    console.error('Error loading vector store (continuing without it):', err);
  }

  try {
    await aiService.startPythonService();
  } catch (err) {
    console.error('Error starting Python AI service:', err);
  }
})();

// Global error handlers to avoid uncaught exceptions crashing the process
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});
