// Seed script: creates a test user + JK Urbanscapes brand kit
require('dotenv').config();
const { getDb, saveDb } = require('./database/init');
const { v4: uuidv4 } = require('uuid');

async function seed() {
  const db = await getDb();

  // Create dev user
  const userId = uuidv4();
  const email = 'dev@brandos.local';

  // Check if already exists
  const existing = db.exec(`SELECT id FROM users WHERE email = ?`, [email]);
  let uid;
  if (existing.length > 0 && existing[0].values.length > 0) {
    uid = existing[0].values[0][0];
    console.log('Dev user already exists:', uid);
  } else {
    uid = userId;
    db.run(`INSERT INTO users (id, email, name, picture) VALUES (?, ?, ?, ?)`,
      [uid, email, 'Dev User', null]);
    console.log('Created dev user:', uid);
  }

  // Create JK Urbanscapes brand kit
  const kitId = uuidv4();
  db.run(`INSERT INTO brand_kits (id, user_id, name) VALUES (?, ?, ?)`,
    [kitId, uid, 'JK Urbanscapes']);
  console.log('Created brand kit:', kitId);

  // Colors from the brand book
  const colors = [
    { hex: '#F3F3F3', name: 'Concrete' },
    { hex: '#031A79', name: 'Navy Blue' },
    { hex: '#000000', name: 'Black' },
    { hex: '#FFFFFF', name: 'White' },
  ];

  for (let i = 0; i < colors.length; i++) {
    db.run(`INSERT INTO brand_colors (id, brand_kit_id, hex, name, sort_order) VALUES (?, ?, ?, ?, ?)`,
      [uuidv4(), kitId, colors[i].hex, colors[i].name, i]);
  }
  console.log(`Added ${colors.length} brand colors`);

  // Fonts (from the brand guidelines style)
  const fonts = [
    { name: 'Inter', category: 'sans-serif', usage: 'Headings & Body' },
  ];

  for (let i = 0; i < fonts.length; i++) {
    db.run(`INSERT INTO brand_fonts (id, brand_kit_id, name, category, usage, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
      [uuidv4(), kitId, fonts[i].name, fonts[i].category, fonts[i].usage, i]);
  }
  console.log(`Added ${fonts.length} brand fonts`);

  saveDb();
  console.log('\nSeed complete! JK Urbanscapes brand kit ready.');
  console.log('Login as dev@brandos.local to see it.');
}

seed().catch(console.error);
