#!/bin/bash
# Brand OS - Quick Start Script
# Run this from the brand-os/ root directory

echo ""
echo "  🎨 Brand OS - Starting..."
echo ""

# Install backend
echo "  → Installing backend dependencies..."
cd web-app/backend
npm install --silent
cp -n .env.example .env 2>/dev/null || true

# Seed test data
echo "  → Seeding JK Urbanscapes brand kit..."
node seed.js

# Start backend in background
echo "  → Starting backend on port 3001..."
node server.js &
BACKEND_PID=$!

# Install frontend
echo "  → Installing frontend dependencies..."
cd ../frontend
npm install --silent

# Start frontend
echo "  → Starting frontend..."
echo ""
echo "  ✅ Open http://localhost:5173 in your browser"
echo "  ✅ Click 'Continue as Dev User' to log in"
echo ""
echo "  Press Ctrl+C to stop both servers"
echo ""

npx vite

# Cleanup
kill $BACKEND_PID 2>/dev/null
