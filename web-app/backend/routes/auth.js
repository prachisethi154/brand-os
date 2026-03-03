const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDb } = require('../database/init');

const router = express.Router();

// Google OAuth login
router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;

    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { email, name, picture, sub: googleId } = payload;

    const db = await getDb();

    // Check if user exists
    let user = db.exec(`SELECT * FROM users WHERE email = ?`, [email]);

    if (user.length === 0 || user[0].values.length === 0) {
      const id = uuidv4();
      db.run(`INSERT INTO users (id, email, name, picture) VALUES (?, ?, ?, ?)`, [id, email, name, picture]);
      saveDb();
      user = db.exec(`SELECT * FROM users WHERE id = ?`, [id]);
    }

    const userData = {
      id: user[0].values[0][0],
      email: user[0].values[0][1],
      name: user[0].values[0][2],
      picture: user[0].values[0][3],
    };

    const token = jwt.sign(userData, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user: userData });
  } catch (error) {
    console.error('Google auth error:', error);
    res.status(401).json({ error: 'Authentication failed' });
  }
});

// Dev login (for testing without Google OAuth)
router.post('/dev-login', async (req, res) => {
  try {
    const db = await getDb();

    const email = 'dev@brandos.local';
    let user = db.exec(`SELECT * FROM users WHERE email = ?`, [email]);

    if (user.length === 0 || user[0].values.length === 0) {
      const id = uuidv4();
      db.run(`INSERT INTO users (id, email, name, picture) VALUES (?, ?, ?, ?)`, [id, email, 'Dev User', null]);
      saveDb();
      user = db.exec(`SELECT * FROM users WHERE id = ?`, [id]);
    }

    const userData = {
      id: user[0].values[0][0],
      email: user[0].values[0][1],
      name: user[0].values[0][2],
      picture: user[0].values[0][3],
    };

    const token = jwt.sign(userData, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user: userData });
  } catch (error) {
    console.error('Dev login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user
router.get('/me', async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'No token' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    res.json({ user: decoded });
  } catch {
    res.status(403).json({ error: 'Invalid token' });
  }
});

module.exports = router;
