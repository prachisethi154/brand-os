require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { getDb } = require('./database/init');

const authRoutes = require('./routes/auth');
const brandkitRoutes = require('./routes/brandkit');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/brandkits', brandkitRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Brand OS API' });
});

// Initialize DB and start server
async function start() {
  await getDb();
  app.listen(PORT, () => {
    console.log(`\n  🎨 Brand OS API running on http://localhost:${PORT}\n`);
  });
}

start().catch(console.error);
