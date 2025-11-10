// TypeScript Express server for Thai ID Card Reader
import express, { Request, Response } from 'express';
import cors from 'cors';
import ThaiIdCardReaderReal, { ReaderStatus, CardReadResponse } from './thai-card-reader-real';

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize the card reader with real PC/SC support
const cardReader = new ThaiIdCardReaderReal();

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json());

// Enhanced status endpoint with hardware information
app.get('/api/reader/status', (req: Request, res: Response) => {
  try {
    const status: ReaderStatus = cardReader.getReaderStatus();
    console.log('📊 Reader status requested:', status.message);
    res.json(status);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error getting reader status:', errorMessage);
    res.status(500).json({ 
      error: 'Failed to get reader status',
      details: errorMessage 
    });
  }
});

// Enhanced card reading endpoint
app.get('/api/card/read', async (req: Request, res: Response) => {
  try {
    console.log('📱 Card read requested...');
    const cardData: CardReadResponse = await cardReader.readCard();
    console.log('✅ Card data retrieved successfully');
    res.json(cardData);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error reading card:', errorMessage);
    res.status(500).json({ 
      error: 'Failed to read card',
      details: errorMessage 
    });
  }
});

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'Thai ID Card Reader Backend' 
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Thai ID Card Reader Backend running on http://localhost:${PORT}`);
  console.log('📋 Available endpoints:');
  console.log(`   • GET /api/health - Health check`);
  console.log(`   • GET /api/reader/status - Reader status and hardware info`);
  console.log(`   • GET /api/card/read - Read Thai ID card`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🔄 Graceful shutdown initiated...');
  cardReader.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🔄 Graceful shutdown initiated...');
  cardReader.close();
  process.exit(0);
});
