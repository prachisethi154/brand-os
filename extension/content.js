// Brand OS - Content Script
// Scans the DOM for brand violations on Canva, Google Docs, Google Slides

(function () {
  'use strict';

  let brandKit = null;
  let violations = [];
  let panelVisible = false;
  let floatingBtn = null;
  let panelEl = null;
  let scanInterval = null;

  const DELTA_E_THRESHOLD = 5;
  const SCAN_DEBOUNCE_MS = 3000;
  const SUPPORTED_HOSTS = ['canva.com', 'docs.google.com'];

  // ─── Color Math ────────────────────────────────────────────────────

  function hexToRgb(hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return m ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) } : null;
  }

  function rgbToLab(rgb) {
    let r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
    r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
    g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
    b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;
    let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
    let y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.00000;
    let z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    x = x > 0.008856 ? Math.pow(x, 1 / 3) : (7.787 * x) + 16 / 116;
    y = y > 0.008856 ? Math.pow(y, 1 / 3) : (7.787 * y) + 16 / 116;
    z = z > 0.008856 ? Math.pow(z, 1 / 3) : (7.787 * z) + 16 / 116;
    return { l: (116 * y) - 16, a: 500 * (x - y), b: 200 * (y - z) };
  }

  function deltaE(hex1, hex2) {
    const rgb1 = hexToRgb(hex1), rgb2 = hexToRgb(hex2);
    if (!rgb1 || !rgb2) return Infinity;
    const lab1 = rgbToLab(rgb1), lab2 = rgbToLab(rgb2);
    return Math.sqrt((lab1.l - lab2.l) ** 2 + (lab1.a - lab2.a) ** 2 + (lab1.b - lab2.b) ** 2);
  }

  function parseColor(str) {
    if (!str || str === 'transparent' || str === 'inherit' || str === 'initial' || str === 'currentcolor') return null;
    // Hex
    const hexMatch = str.match(/#([0-9a-f]{3,8})\b/i);
    if (hexMatch) {
      let hex = hexMatch[1];
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      if (hex.length === 8) hex = hex.substring(0, 6); // strip alpha
      return '#' + hex.toUpperCase();
    }
    // RGB/RGBA
    const rgbMatch = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]), g = parseInt(rgbMatch[2]), b = parseInt(rgbMatch[3]);
      return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join('').toUpperCase();
    }
    return null;
  }

  function isNeutral(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return true;
    const { r, g, b } = rgb;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    // Skip near-black, near-white, and grays
    return sat < 0.1 || (r > 240 && g > 240 && b > 240) || (r < 15 && g < 15 && b < 15);
  }

  function findClosest(hex, brandColors) {
    let closest = null, minD = Infinity;
    for (const bc of brandColors) {
      const d = deltaE(hex, bc.hex);
      if (d < minD) { minD = d; closest = bc; }
    }
    return { closest, delta: minD, isMatch: minD <= DELTA_E_THRESHOLD };
  }

  // ─── DOM Scanning ──────────────────────────────────────────────────

  function scanColors() {
    if (!brandKit?.colors?.length) return [];
    const colorViolations = [];
    const seen = new Set();
    const colorProps = ['color', 'backgroundColor', 'borderColor', 'fill'];

    const elements = document.querySelectorAll('*');
    for (const el of elements) {
      // Skip our own UI
      if (el.closest('#brand-os-root')) continue;

      const styles = window.getComputedStyle(el);
      for (const prop of colorProps) {
        const raw = styles[prop];
        const hex = parseColor(raw);
        if (!hex || isNeutral(hex) || seen.has(hex)) continue;
        seen.add(hex);

        const { closest, delta, isMatch } = findClosest(hex, brandKit.colors);
        if (!isMatch && closest) {
          colorViolations.push({
            type: 'color',
            detected: hex,
            expected: closest.hex,
            expectedName: closest.name,
            delta: Math.round(delta),
            property: prop,
            element: el.tagName.toLowerCase(),
          });
        }
      }

      // Check inline styles too
      const inlineStyle = el.getAttribute('style');
      if (inlineStyle) {
        const inlineColors = inlineStyle.match(/#[0-9a-fA-F]{3,6}\b/g) || [];
        for (const rawHex of inlineColors) {
          let hex = rawHex.toUpperCase();
          if (hex.length === 4) hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
          if (seen.has(hex) || isNeutral(hex)) continue;
          seen.add(hex);

          const { closest, delta, isMatch } = findClosest(hex, brandKit.colors);
          if (!isMatch && closest) {
            colorViolations.push({
              type: 'color',
              detected: hex,
              expected: closest.hex,
              expectedName: closest.name,
              delta: Math.round(delta),
              property: 'inline',
              element: el.tagName.toLowerCase(),
            });
          }
        }
      }

      // SVG fill/stroke attributes
      const fill = el.getAttribute('fill');
      const stroke = el.getAttribute('stroke');
      for (const attrVal of [fill, stroke]) {
        if (!attrVal) continue;
        const hex = parseColor(attrVal);
        if (!hex || isNeutral(hex) || seen.has(hex)) continue;
        seen.add(hex);

        const { closest, delta, isMatch } = findClosest(hex, brandKit.colors);
        if (!isMatch && closest) {
          colorViolations.push({
            type: 'color',
            detected: hex,
            expected: closest.hex,
            expectedName: closest.name,
            delta: Math.round(delta),
            property: 'svg-attribute',
            element: el.tagName.toLowerCase(),
          });
        }
      }
    }

    return colorViolations;
  }

  function scanFonts() {
    if (!brandKit?.fonts?.length) return [];
    const fontViolations = [];
    const seen = new Set();
    const brandFontNames = brandKit.fonts.map(f => f.name.toLowerCase());

    const elements = document.querySelectorAll('*');
    for (const el of elements) {
      if (el.closest('#brand-os-root')) continue;

      const styles = window.getComputedStyle(el);
      const fontFamily = styles.fontFamily;
      if (!fontFamily) continue;

      // Parse font family list
      const fonts = fontFamily.split(',').map(f => f.trim().replace(/["']/g, ''));
      const primaryFont = fonts[0];
      if (!primaryFont || seen.has(primaryFont.toLowerCase())) continue;

      // Skip generic families and common system fonts
      const genericFonts = ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'arial', 'helvetica', 'times new roman', 'times', 'courier', 'courier new', '-apple-system', 'blinkmacsystemfont', 'segoe ui'];
      if (genericFonts.includes(primaryFont.toLowerCase())) continue;

      seen.add(primaryFont.toLowerCase());

      const isApproved = brandFontNames.some(bf =>
        primaryFont.toLowerCase().includes(bf) || bf.includes(primaryFont.toLowerCase())
      );

      if (!isApproved) {
        const suggestedFont = brandKit.fonts[0]; // Suggest primary brand font
        fontViolations.push({
          type: 'font',
          detected: primaryFont,
          expected: suggestedFont.name,
          expectedCategory: suggestedFont.category,
          element: el.tagName.toLowerCase(),
        });
      }
    }

    return fontViolations;
  }

  function scanAll() {
    if (!brandKit) return;

    const colorViolations = scanColors();
    const fontViolations = scanFonts();

    violations = [...colorViolations, ...fontViolations];

    // Update floating button
    updateFloatingButton();

    // Notify background script
    chrome.runtime.sendMessage({ type: 'SCAN_RESULTS', violations });

    // Update panel if visible
    if (panelVisible) renderPanel();
  }

  // ─── UI: Floating Button ──────────────────────────────────────────

  function createRoot() {
    let root = document.getElementById('brand-os-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'brand-os-root';
      document.body.appendChild(root);
    }
    return root;
  }

  function updateFloatingButton() {
    const root = createRoot();
    if (!floatingBtn) {
      floatingBtn = document.createElement('div');
      floatingBtn.id = 'brand-os-fab';
      floatingBtn.addEventListener('click', togglePanel);
      root.appendChild(floatingBtn);
    }

    const count = violations.length;
    floatingBtn.innerHTML = `
      <div class="brand-os-fab-inner ${count > 0 ? 'has-violations' : ''}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="1.5"/>
          <rect x="14" y="3" width="7" height="7" rx="1.5"/>
          <rect x="3" y="14" width="7" height="7" rx="1.5"/>
          <circle cx="17.5" cy="17.5" r="3.5"/>
        </svg>
        ${count > 0 ? `<span class="brand-os-badge">${count}</span>` : ''}
      </div>
    `;
  }

  // ─── UI: Violation Panel ───────────────────────────────────────────

  function togglePanel() {
    panelVisible = !panelVisible;
    if (panelVisible) {
      renderPanel();
    } else if (panelEl) {
      panelEl.classList.remove('brand-os-panel-open');
      setTimeout(() => { panelEl?.remove(); panelEl = null; }, 300);
    }
  }

  function renderPanel() {
    const root = createRoot();

    if (!panelEl) {
      panelEl = document.createElement('div');
      panelEl.id = 'brand-os-panel';
      root.appendChild(panelEl);
      requestAnimationFrame(() => panelEl.classList.add('brand-os-panel-open'));
    }

    const colorViolations = violations.filter(v => v.type === 'color');
    const fontViolations = violations.filter(v => v.type === 'font');

    panelEl.innerHTML = `
      <div class="brand-os-panel-header">
        <div class="brand-os-panel-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1.5"/>
            <rect x="14" y="3" width="7" height="7" rx="1.5"/>
            <rect x="3" y="14" width="7" height="7" rx="1.5"/>
            <circle cx="17.5" cy="17.5" r="3.5"/>
          </svg>
          <span>Brand OS</span>
        </div>
        <button class="brand-os-close-btn" id="brand-os-close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <div class="brand-os-panel-body">
        ${violations.length === 0 ? `
          <div class="brand-os-empty">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2" stroke-linecap="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22,4 12,14.01 9,11.01"/>
            </svg>
            <p>No brand violations found</p>
            <span>All clear! Your design is on-brand.</span>
          </div>
        ` : `
          <div class="brand-os-summary">
            ${violations.length} issue${violations.length > 1 ? 's' : ''} found
          </div>

          ${colorViolations.length > 0 ? `
            <div class="brand-os-section">
              <div class="brand-os-section-title">Colors</div>
              ${colorViolations.map((v, i) => `
                <div class="brand-os-violation" data-type="color" data-index="${i}">
                  <div class="brand-os-violation-colors">
                    <div class="brand-os-color-swatch" style="background:${v.detected}"></div>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="2" stroke-linecap="round">
                      <polyline points="9,18 15,12 9,6"/>
                    </svg>
                    <div class="brand-os-color-swatch" style="background:${v.expected}"></div>
                  </div>
                  <div class="brand-os-violation-info">
                    <span class="brand-os-detected">${v.detected}</span>
                    <span class="brand-os-arrow">→</span>
                    <span class="brand-os-expected">${v.expected}</span>
                    ${v.expectedName ? `<span class="brand-os-name">${v.expectedName}</span>` : ''}
                  </div>
                  <button class="brand-os-fix-btn" data-action="copy-color" data-value="${v.expected}">
                    Copy fix
                  </button>
                </div>
              `).join('')}
            </div>
          ` : ''}

          ${fontViolations.length > 0 ? `
            <div class="brand-os-section">
              <div class="brand-os-section-title">Typography</div>
              ${fontViolations.map((v, i) => `
                <div class="brand-os-violation" data-type="font" data-index="${i}">
                  <div class="brand-os-violation-info">
                    <span class="brand-os-detected">${v.detected}</span>
                    <span class="brand-os-arrow">→</span>
                    <span class="brand-os-expected">${v.expected}</span>
                  </div>
                  <button class="brand-os-fix-btn" data-action="copy-font" data-value="${v.expected}">
                    Copy name
                  </button>
                </div>
              `).join('')}
            </div>
          ` : ''}
        `}
      </div>

      <div class="brand-os-panel-footer">
        <button class="brand-os-rescan-btn" id="brand-os-rescan">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <polyline points="23,4 23,10 17,10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
          </svg>
          Rescan page
        </button>
      </div>
    `;

    // Bind events
    panelEl.querySelector('#brand-os-close')?.addEventListener('click', togglePanel);
    panelEl.querySelector('#brand-os-rescan')?.addEventListener('click', () => {
      scanAll();
    });

    panelEl.querySelectorAll('.brand-os-fix-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const action = btn.dataset.action;
        const value = btn.dataset.value;

        if (action === 'copy-color' || action === 'copy-font') {
          navigator.clipboard.writeText(value).then(() => {
            btn.textContent = 'Copied!';
            btn.classList.add('copied');
            setTimeout(() => {
              btn.textContent = action === 'copy-color' ? 'Copy fix' : 'Copy name';
              btn.classList.remove('copied');
            }, 1500);
          });
        }
      });
    });
  }

  // ─── Init ──────────────────────────────────────────────────────────

  function isSupported() {
    const host = window.location.hostname;
    return SUPPORTED_HOSTS.some(h => host.includes(h));
  }

  async function init() {
    if (!isSupported()) return;

    // Fetch brand kit from background
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_BRAND_KIT' });
      if (response?.kit) {
        brandKit = response.kit;
      } else {
        // No brand kit - show minimal UI
        createRoot();
        updateFloatingButton();
        return;
      }
    } catch (err) {
      console.log('Brand OS: Could not load brand kit', err);
      return;
    }

    // Initial scan after a short delay to let page render
    setTimeout(scanAll, 2000);

    // Re-scan periodically (every 10 seconds for dynamic pages)
    scanInterval = setInterval(scanAll, 10000);

    // Also scan on significant DOM changes
    const observer = new MutationObserver(() => {
      clearTimeout(observer._debounce);
      observer._debounce = setTimeout(scanAll, SCAN_DEBOUNCE_MS);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class'],
    });
  }

  // Wait for DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
