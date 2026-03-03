const pdfParse = require('pdf-parse');
const fs = require('fs');

// Extract hex color codes from text
function extractColors(text) {
  const hexPattern = /#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b/g;
  const rgbPattern = /rgb\s*\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/gi;
  const colors = new Map();

  // Extract hex colors
  let match;
  while ((match = hexPattern.exec(text)) !== null) {
    const hex = match[0].toUpperCase();
    // Expand 3-digit hex to 6-digit
    const fullHex = hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex;

    if (!colors.has(fullHex)) {
      // Try to find a color name near this hex code
      const contextStart = Math.max(0, match.index - 80);
      const contextEnd = Math.min(text.length, match.index + 30);
      const context = text.substring(contextStart, contextEnd);
      const name = guessColorName(context, fullHex);
      colors.set(fullHex, { hex: fullHex, name });
    }
  }

  // Extract RGB colors and convert to hex
  while ((match = rgbPattern.exec(text)) !== null) {
    const r = parseInt(match[1]);
    const g = parseInt(match[2]);
    const b = parseInt(match[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
      if (!colors.has(hex)) {
        const contextStart = Math.max(0, match.index - 80);
        const contextEnd = Math.min(text.length, match.index + 30);
        const context = text.substring(contextStart, contextEnd);
        const name = guessColorName(context, hex);
        colors.set(hex, { hex, name });
      }
    }
  }

  // Filter out common non-brand colors (pure black, white, grays used in PDF rendering)
  const filtered = Array.from(colors.values()).filter(c => {
    const hex = c.hex;
    return hex !== '#000000' && hex !== '#FFFFFF' && hex !== '#333333' && hex !== '#666666' && hex !== '#999999' && hex !== '#CCCCCC';
  });

  return filtered;
}

// Try to guess a color name from surrounding text context
function guessColorName(context, hex) {
  const colorKeywords = [
    'primary', 'secondary', 'accent', 'brand', 'main', 'dark', 'light',
    'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'coral',
    'navy', 'teal', 'gold', 'silver', 'brown', 'black', 'white', 'gray', 'grey',
    'background', 'foreground', 'text', 'heading', 'link', 'hover', 'active',
    'success', 'warning', 'error', 'info', 'danger',
    'falcon', 'sand', 'desert', 'sky', 'ocean', 'earth', 'stone'
  ];

  const lines = context.split(/[\n\r]+/);
  for (const line of lines) {
    const cleaned = line.trim().toLowerCase();
    for (const keyword of colorKeywords) {
      if (cleaned.includes(keyword)) {
        // Extract a reasonable name from the line
        const namePart = line.trim().replace(/#[0-9A-Fa-f]{3,6}/g, '').replace(/rgb\([^)]*\)/gi, '').trim();
        if (namePart.length > 0 && namePart.length < 50) {
          return namePart.replace(/[:\-–—|\/\\]+$/, '').trim();
        }
      }
    }
  }

  return null;
}

// Extract font names from text
function extractFonts(text) {
  const fonts = new Set();

  // Common font name patterns in brand guidelines
  const fontPatterns = [
    /font[- ]?family\s*[:=]\s*["']?([^"';\n,]+)/gi,
    /typeface\s*[:=]\s*["']?([^"';\n,]+)/gi,
    /(?:primary|secondary|heading|body|display)\s+(?:font|typeface)\s*[:=]?\s*["']?([A-Z][a-zA-Z\s]+)/gi,
    /(?:use|using|uses)\s+["']?([A-Z][a-zA-Z]+(?: [A-Z][a-zA-Z]+)*)\s+(?:font|typeface|for)/gi,
  ];

  // Known font families to look for
  const knownFonts = [
    'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Raleway', 'Poppins',
    'Nunito', 'Work Sans', 'DM Sans', 'Plus Jakarta Sans', 'Source Sans',
    'Helvetica', 'Helvetica Neue', 'Arial', 'Futura', 'Avenir', 'Proxima Nova',
    'Garamond', 'Georgia', 'Times New Roman', 'Merriweather', 'Playfair Display',
    'SF Pro', 'SF Pro Display', 'SF Pro Text', 'San Francisco',
    'Gotham', 'Brandon Grotesque', 'Circular', 'Gilroy', 'Manrope',
    'Noto Sans', 'Noto Serif', 'IBM Plex Sans', 'IBM Plex Serif',
    'Fira Sans', 'Fira Code', 'JetBrains Mono', 'Space Grotesk', 'Space Mono',
    'Barlow', 'Outfit', 'Sora', 'Urbanist', 'Clash Display', 'General Sans',
    'Cabinet Grotesk', 'Satoshi', 'Switzer', 'Supreme',
    'Söhne', 'Graphik', 'Neue Haas Grotesk', 'Akzidenz Grotesk',
    'TT Norms', 'Euclid', 'Whyte', 'Neue Montreal',
    'Noto Kufi Arabic', 'Dubai', 'Almarai', 'Cairo', 'Tajawal', 'Amiri',
    'Geist', 'Geist Mono'
  ];

  // Search for known fonts in text
  for (const font of knownFonts) {
    const regex = new RegExp(`\\b${font.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    if (regex.test(text)) {
      fonts.add(font);
    }
  }

  // Search using patterns
  for (const pattern of fontPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const fontName = match[1].trim();
      if (fontName.length > 1 && fontName.length < 50 && !/^\d+$/.test(fontName)) {
        fonts.add(fontName);
      }
    }
  }

  return Array.from(fonts).map(name => ({
    name,
    category: guessFontCategory(name),
    usage: null
  }));
}

function guessFontCategory(name) {
  const sansKeywords = ['sans', 'gothic', 'grotesk', 'grotesque', 'helvetica', 'arial', 'futura', 'avenir', 'proxima', 'circular', 'gilroy', 'inter', 'roboto', 'poppins', 'montserrat', 'lato', 'nunito', 'manrope', 'barlow', 'outfit', 'sora', 'urbanist', 'geist'];
  const serifKeywords = ['serif', 'garamond', 'georgia', 'times', 'merriweather', 'playfair', 'baskerville', 'bodoni', 'caslon', 'didot', 'amiri'];
  const monoKeywords = ['mono', 'code', 'console', 'courier', 'fira code', 'jetbrains'];
  const displayKeywords = ['display', 'clash', 'cabinet'];

  const lower = name.toLowerCase();
  if (monoKeywords.some(k => lower.includes(k))) return 'monospace';
  if (displayKeywords.some(k => lower.includes(k))) return 'display';
  if (serifKeywords.some(k => lower.includes(k))) return 'serif';
  if (sansKeywords.some(k => lower.includes(k))) return 'sans-serif';
  return 'sans-serif';
}

// Extract images from PDF buffer (logos)
async function extractImages(dataBuffer) {
  // pdf-parse doesn't directly extract images
  // We'll extract image references from the raw PDF data
  const images = [];

  try {
    const pdfData = dataBuffer.toString('binary');

    // Look for image XObjects in the PDF
    // This is a simplified approach - for production, use pdf-lib or pdfjs
    const imageMarkers = [];
    let pos = 0;

    while ((pos = pdfData.indexOf('/Subtype /Image', pos)) !== -1) {
      imageMarkers.push(pos);
      pos += 15;
    }

    // For now, we'll note that images were found but actual extraction
    // requires more sophisticated parsing. The user can upload logos manually.
    if (imageMarkers.length > 0) {
      return { count: imageMarkers.length, extracted: false, message: 'Images detected in PDF. Please upload logo files manually for best quality.' };
    }
  } catch (err) {
    console.error('Image extraction error:', err.message);
  }

  return { count: 0, extracted: false, message: 'No images detected. Please upload logo files manually.' };
}

// Main parse function
async function parseBrandPdf(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdfParse(dataBuffer);

  const text = data.text;
  const colors = extractColors(text);
  const fonts = extractFonts(text);
  const imageInfo = await extractImages(dataBuffer);

  return {
    text: text.substring(0, 2000), // First 2000 chars for preview
    pageCount: data.numpages,
    colors,
    fonts,
    images: imageInfo
  };
}

module.exports = { parseBrandPdf, extractColors, extractFonts };
