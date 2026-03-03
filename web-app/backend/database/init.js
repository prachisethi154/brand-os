const initSQL = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'brand-os.db');

let db = null;

async function getDb() {
  if (db) return db;

  const SQL = await initSQL();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      picture TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS brand_kits (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS brand_colors (
      id TEXT PRIMARY KEY,
      brand_kit_id TEXT NOT NULL,
      hex TEXT NOT NULL,
      name TEXT,
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY (brand_kit_id) REFERENCES brand_kits(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS brand_fonts (
      id TEXT PRIMARY KEY,
      brand_kit_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT,
      usage TEXT,
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY (brand_kit_id) REFERENCES brand_kits(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS brand_logos (
      id TEXT PRIMARY KEY,
      brand_kit_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      original_name TEXT,
      file_path TEXT NOT NULL,
      mime_type TEXT,
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY (brand_kit_id) REFERENCES brand_kits(id) ON DELETE CASCADE
    )
  `);

  saveDb();
  return db;
}

function saveDb() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

module.exports = { getDb, saveDb };
