const express = require('express');
const cors = require('cors');
const ThaiIdCardReader = require('./thai-card-reader');

const app = express();
const port = process.env.PORT || 3001;

console.log('🚀 Thai ID Card Reader Backend Server');
console.log('� Using HID-based reader with Zoweetek detection');

// Initialize Thai ID Card Reader
const cardReader = new ThaiIdCardReader();

// Enable CORS for frontend communication
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Get card reader status
app.get('/status', (req, res) => {
  try {
    const status = cardReader.getReaderStatus();
    res.json({
      ...status,
      readerImplementation: 'HID-based Zoweetek Detection',
      serverTime: new Date().toISOString(),
      backendVersion: '2.1.0 - Cleaned'
    });
  } catch (error) {
    console.log('Error getting reader status:', error.message);
    res.status(500).json({ 
      error: 'Failed to get reader status', 
      details: error.message,
      readerImplementation: 'HID-based Zoweetek Detection'
    });
  }
});

// Read Thai ID card data
app.get('/card', async (req, res) => {
  try {
    console.log('Reading Thai ID card...');
    const cardData = await cardReader.readCard();
    console.log('Card data read successfully:', cardData);
    res.json(cardData);
  } catch (error) {
    console.log('Error reading card:', error.message);
    
    // Fallback to mock data if card reading fails
    const mockCardData = {
      status: 'mock_data',
      cardPresent: false,
      error: error.message,
      data: {
        citizenId: '1234567890123',
        nameEn: 'JOHN DOE (MOCK)',
        nameTh: 'นาย จอห์น โด (จำลอง)',
        dateOfBirth: '01/01/1990',
        address: '123 Mock Street, Bangkok 10110 (Mock Data - ' + error.message + ')'
      }
    };
    
    res.json(mockCardData);
  }
});

app.listen(port, () => {
  console.log(`Backend listening at http://localhost:${port}`);
});
