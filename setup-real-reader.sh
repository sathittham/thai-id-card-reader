#!/bin/bash

# Thai ID Card Reader Setup Script for macOS
# This script helps set up the proper environment for real smart card reading

echo "🇹🇭 Thai ID Card Reader - Real Hardware Setup Guide"
echo "=================================================="
echo ""

# Check current Node.js version
echo "📋 Checking current environment..."
node_version=$(node --version)
echo "Current Node.js version: $node_version"

# Check if PC/SC is available on system
if command -v pcsc-lite >/dev/null 2>&1; then
    echo "✅ PC/SC Lite is installed on system"
else
    echo "❌ PC/SC Lite not found on system"
    echo "   Install with: brew install pcsc-lite"
fi

# Check for smart card readers
if command -v pcsc_scan >/dev/null 2>&1; then
    echo ""
    echo "🔍 Scanning for smart card readers..."
    timeout 3 pcsc_scan 2>/dev/null || echo "   (No readers found or timeout)"
else
    echo "ℹ️  Install pcsc-tools to scan readers: brew install pcsc-tools"
fi

echo ""
echo "🛠️  Setup Instructions:"
echo "======================"

# Node.js version check
major_version=$(echo $node_version | cut -d'.' -f1 | sed 's/v//')
if [ "$major_version" -gt "20" ]; then
    echo "⚠️  WARNING: Node.js $node_version may have compatibility issues with native modules"
    echo "   Recommended: Use Node.js LTS (v18 or v20)"
    echo "   Install with: nvm install 18 && nvm use 18"
    echo "   Or: nvm install 20 && nvm use 20"
    echo ""
fi

echo "📦 Step 1: Install system dependencies"
echo "   brew install pcsc-lite"
echo "   brew install pcsc-tools  # Optional, for debugging"
echo ""

echo "🔌 Step 2: Connect your Zoweetek ZW-12026-3 smart card reader"
echo "   - Connect reader to USB port"
echo "   - Insert Thai ID card into reader"
echo ""

echo "🏗️  Step 3: Rebuild native modules"
echo "   cd apps/backend"
if command -v pnpm >/dev/null 2>&1; then
    echo "   pnpm rebuild @pokusew/pcsclite"
else
    echo "   npm rebuild @pokusew/pcsclite"
fi
echo ""

echo "🧪 Step 4: Test the setup"
echo "   - Start the backend server"
echo "   - Check /status endpoint for reader detection"
echo "   - Try reading a card with /card endpoint"
echo ""

echo "🔧 Troubleshooting:"
echo "=================="
echo "• If rebuild fails: Try switching to Node.js LTS version"
echo "• If no readers detected: Check USB connection and drivers"
echo "• If card not read: Ensure card is properly inserted"
echo "• For M1/M2 Macs: May need to install Rosetta 2"
echo ""

echo "📖 Testing Commands:"
echo "=================="
echo "# Check readers:"
echo "pcsc_scan"
echo ""
echo "# Test backend:"
echo "curl http://localhost:3001/status"
echo "curl http://localhost:3001/card"
echo ""

echo "✨ Alternative: Use Docker for consistent environment"
echo "=================================================="
echo "Create a Dockerfile with Ubuntu base and proper PC/SC setup"
echo ""

echo "Ready to proceed? (y/n)"
