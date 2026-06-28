import express from 'express';
import cors from 'cors';
import path from 'path';
import uploadRouter from './routes/upload.js';
import queryRouter from './routes/query.js';
import analyticsRouter from './routes/analytics.js';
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

// Standard status health-check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Parser-Free Backend Service is healthy' });
});

// Initialize vector store on startup
const startServer = async () => {
  try {
    await vectorStoreService.load();
    app.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(`  Parser-Free QA Backend listening on port ${PORT}`);
      console.log(`  Health check: http://localhost:${PORT}/health`);
      console.log(`====================================================`);
    });
  } catch (error) {
    console.error('Fatal error starting Express server:', error);
    process.exit(1);
  }
};

startServer();
