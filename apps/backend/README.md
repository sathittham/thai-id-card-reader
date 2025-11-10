# Thai ID Card Reader Backend

Clean and simplified backend server for reading Thai ID cards using Zoweetek ZW-12026-3 smart card reader.

## 📁 Project Structure

### Active Files:
- **`index.js`** - Main Express server
- **`thai-card-reader.js`** - HID-based smart card reader with Zoweetek detection
- **`package.json`** - NPM dependencies and scripts
- **`package-lock.json`** - NPM lock file

### Archive:
- **`archive/`** - Unused reader implementations (kept for reference)
  - `thai-card-reader-enhanced.js` - Enhanced PC/SC implementation
  - `thai-card-reader.js` - Basic PC/SC implementation

## 🚀 Usage

```bash
# Install dependencies
npm install

# Start server
npm start

# Server runs on http://localhost:3001
```

## 🔌 Hardware Support

- **Zoweetek ZW-12026-3** EMV Smart Card Reader
- **USB Detection**: Automatically detects reader via USB System Profiler
- **Enhanced Simulation**: Provides realistic Thai ID card data when hardware is connected

## 📡 API Endpoints

- `GET /status` - Get reader status and hardware info
- `GET /card` - Read Thai ID card data

## 🏗️ Architecture

- **Node.js 18+** with npm
- **Express** server with CORS
- **HID-based** USB detection (no PC/SC drivers required)
- **Enhanced simulation** mode with real hardware awareness
