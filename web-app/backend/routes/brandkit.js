const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware/auth');
const { getDb, saveDb } = require('../database/init');
const { parseBrandPdf } = require('../utils/pdf-parser');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type not supported'));
    }
  }
});

// Get all brand kits for user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const db = await getDb();
    const kits = db.exec(`SELECT * FROM brand_kits WHERE user_id = ? ORDER BY updated_at DESC`, [req.user.id]);

    if (kits.length === 0 || kits[0].values.length === 0) {
      return res.json({ kits: [] });
    }

    const result = await Promise.all(kits[0].values.map(async (row) => {
      const kitId = row[0];
      const colors = db.exec(`SELECT * FROM brand_colors WHERE brand_kit_id = ? ORDER BY sort_order`, [kitId]);
      const fonts = db.exec(`SELECT * FROM brand_fonts WHERE brand_kit_id = ? ORDER BY sort_order`, [kitId]);
      const logos = db.exec(`SELECT * FROM brand_logos WHERE brand_kit_id = ? ORDER BY sort_order`, [kitId]);

      return {
        id: row[0],
        userId: row[1],
        name: row[2],
        createdAt: row[3],
        updatedAt: row[4],
        colors: (colors[0]?.values || []).map(c => ({ id: c[0], hex: c[2], name: c[3] })),
        fonts: (fonts[0]?.values || []).map(f => ({ id: f[0], name: f[2], category: f[3], usage: f[4] })),
        logos: (logos[0]?.values || []).map(l => ({ id: l[0], filename: l[2], originalName: l[3], filePath: l[4], mimeType: l[5] })),
      };
    }));

    res.json({ kits: result });
  } catch (error) {
    console.error('Get kits error:', error);
    res.status(500).json({ error: 'Failed to get brand kits' });
  }
});

// Get single brand kit
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const db = await getDb();
    const kit = db.exec(`SELECT * FROM brand_kits WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id]);

    if (kit.length === 0 || kit[0].values.length === 0) {
      return res.status(404).json({ error: 'Brand kit not found' });
    }

    const row = kit[0].values[0];
    const kitId = row[0];
    const colors = db.exec(`SELECT * FROM brand_colors WHERE brand_kit_id = ? ORDER BY sort_order`, [kitId]);
    const fonts = db.exec(`SELECT * FROM brand_fonts WHERE brand_kit_id = ? ORDER BY sort_order`, [kitId]);
    const logos = db.exec(`SELECT * FROM brand_logos WHERE brand_kit_id = ? ORDER BY sort_order`, [kitId]);

    res.json({
      kit: {
        id: row[0],
        userId: row[1],
        name: row[2],
        createdAt: row[3],
        updatedAt: row[4],
        colors: (colors[0]?.values || []).map(c => ({ id: c[0], hex: c[2], name: c[3] })),
        fonts: (fonts[0]?.values || []).map(f => ({ id: f[0], name: f[2], category: f[3], usage: f[4] })),
        logos: (logos[0]?.values || []).map(l => ({ id: l[0], filename: l[2], originalName: l[3], filePath: l[4], mimeType: l[5] })),
      }
    });
  } catch (error) {
    console.error('Get kit error:', error);
    res.status(500).json({ error: 'Failed to get brand kit' });
  }
});

// Upload and parse brand PDF
router.post('/upload-pdf', authenticateToken, upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No PDF file uploaded' });
    }

    const parsed = await parseBrandPdf(req.file.path);

    const db = await getDb();
    const kitId = uuidv4();
    const kitName = req.body.name || 'My Brand Kit';

    db.run(`INSERT INTO brand_kits (id, user_id, name) VALUES (?, ?, ?)`, [kitId, req.user.id, kitName]);

    // Insert extracted colors
    for (let i = 0; i < parsed.colors.length; i++) {
      const color = parsed.colors[i];
      db.run(`INSERT INTO brand_colors (id, brand_kit_id, hex, name, sort_order) VALUES (?, ?, ?, ?, ?)`,
        [uuidv4(), kitId, color.hex, color.name, i]);
    }

    // Insert extracted fonts
    for (let i = 0; i < parsed.fonts.length; i++) {
      const font = parsed.fonts[i];
      db.run(`INSERT INTO brand_fonts (id, brand_kit_id, name, category, usage, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
        [uuidv4(), kitId, font.name, font.category, font.usage, i]);
    }

    saveDb();

    res.json({
      kit: {
        id: kitId,
        name: kitName,
        colors: parsed.colors,
        fonts: parsed.fonts,
        images: parsed.images,
        pageCount: parsed.pageCount,
        textPreview: parsed.text
      }
    });
  } catch (error) {
    console.error('PDF upload error:', error);
    res.status(500).json({ error: 'Failed to parse PDF' });
  }
});

// Upload logo image
router.post('/:id/logos', authenticateToken, upload.single('logo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const db = await getDb();
    const kit = db.exec(`SELECT * FROM brand_kits WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id]);
    if (kit.length === 0 || kit[0].values.length === 0) {
      return res.status(404).json({ error: 'Brand kit not found' });
    }

    const logoId = uuidv4();
    db.run(`INSERT INTO brand_logos (id, brand_kit_id, filename, original_name, file_path, mime_type) VALUES (?, ?, ?, ?, ?, ?)`,
      [logoId, req.params.id, req.file.filename, req.file.originalname, `/uploads/${req.file.filename}`, req.file.mimetype]);
    saveDb();

    res.json({
      logo: { id: logoId, filename: req.file.filename, originalName: req.file.originalname, filePath: `/uploads/${req.file.filename}`, mimeType: req.file.mimetype }
    });
  } catch (error) {
    console.error('Logo upload error:', error);
    res.status(500).json({ error: 'Failed to upload logo' });
  }
});

// Add color to brand kit
router.post('/:id/colors', authenticateToken, async (req, res) => {
  try {
    const { hex, name } = req.body;
    if (!hex) return res.status(400).json({ error: 'Hex color required' });

    const db = await getDb();
    const colorId = uuidv4();
    db.run(`INSERT INTO brand_colors (id, brand_kit_id, hex, name) VALUES (?, ?, ?, ?)`,
      [colorId, req.params.id, hex.toUpperCase(), name || null]);
    saveDb();

    res.json({ color: { id: colorId, hex: hex.toUpperCase(), name } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add color' });
  }
});

// Add font to brand kit
router.post('/:id/fonts', authenticateToken, async (req, res) => {
  try {
    const { name, category, usage } = req.body;
    if (!name) return res.status(400).json({ error: 'Font name required' });

    const db = await getDb();
    const fontId = uuidv4();
    db.run(`INSERT INTO brand_fonts (id, brand_kit_id, name, category, usage) VALUES (?, ?, ?, ?, ?)`,
      [fontId, req.params.id, name, category || 'sans-serif', usage || null]);
    saveDb();

    res.json({ font: { id: fontId, name, category, usage } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add font' });
  }
});

// Delete color
router.delete('/:id/colors/:colorId', authenticateToken, async (req, res) => {
  try {
    const db = await getDb();
    db.run(`DELETE FROM brand_colors WHERE id = ? AND brand_kit_id = ?`, [req.params.colorId, req.params.id]);
    saveDb();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete color' });
  }
});

// Delete font
router.delete('/:id/fonts/:fontId', authenticateToken, async (req, res) => {
  try {
    const db = await getDb();
    db.run(`DELETE FROM brand_fonts WHERE id = ? AND brand_kit_id = ?`, [req.params.fontId, req.params.id]);
    saveDb();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete font' });
  }
});

// Delete logo
router.delete('/:id/logos/:logoId', authenticateToken, async (req, res) => {
  try {
    const db = await getDb();
    const logo = db.exec(`SELECT file_path FROM brand_logos WHERE id = ? AND brand_kit_id = ?`, [req.params.logoId, req.params.id]);
    if (logo[0]?.values[0]) {
      const filePath = path.join(__dirname, '..', logo[0].values[0][0]);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    db.run(`DELETE FROM brand_logos WHERE id = ? AND brand_kit_id = ?`, [req.params.logoId, req.params.id]);
    saveDb();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete logo' });
  }
});

// Update brand kit name
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    const { name } = req.body;
    const db = await getDb();
    db.run(`UPDATE brand_kits SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`,
      [name, req.params.id, req.user.id]);
    saveDb();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update brand kit' });
  }
});

// Delete brand kit
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const db = await getDb();
    db.run(`DELETE FROM brand_colors WHERE brand_kit_id = ?`, [req.params.id]);
    db.run(`DELETE FROM brand_fonts WHERE brand_kit_id = ?`, [req.params.id]);
    // Delete logo files
    const logos = db.exec(`SELECT file_path FROM brand_logos WHERE brand_kit_id = ?`, [req.params.id]);
    if (logos[0]?.values) {
      for (const row of logos[0].values) {
        const filePath = path.join(__dirname, '..', row[0]);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
    }
    db.run(`DELETE FROM brand_logos WHERE brand_kit_id = ?`, [req.params.id]);
    db.run(`DELETE FROM brand_kits WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id]);
    saveDb();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete brand kit' });
  }
});

module.exports = router;
