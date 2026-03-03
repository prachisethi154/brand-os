// Brand OS - Popup Script

document.addEventListener('DOMContentLoaded', async () => {
  const loginView = document.getElementById('loginView');
  const mainView = document.getElementById('mainView');
  const devLoginBtn = document.getElementById('devLoginBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const userEmail = document.getElementById('userEmail');
  const kitContainer = document.getElementById('kitContainer');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  // Check auth state
  const auth = await chrome.runtime.sendMessage({ type: 'GET_AUTH' });

  if (auth?.token && auth?.user) {
    showMainView(auth.user);
  } else {
    showLoginView();
  }

  // Dev login
  devLoginBtn.addEventListener('click', async () => {
    devLoginBtn.textContent = 'Signing in...';
    devLoginBtn.disabled = true;

    const result = await chrome.runtime.sendMessage({ type: 'DEV_LOGIN' });

    if (result?.token) {
      showMainView(result.user);
    } else {
      devLoginBtn.textContent = 'Continue as Dev User';
      devLoginBtn.disabled = false;
    }
  });

  // Logout
  logoutBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'LOGOUT' });
    showLoginView();
  });

  function showLoginView() {
    loginView.style.display = 'block';
    mainView.style.display = 'none';
  }

  async function showMainView(user) {
    loginView.style.display = 'none';
    mainView.style.display = 'block';
    userEmail.textContent = user?.email || 'Dev User';

    // Check if on a supported site
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const url = tab?.url || '';
      const isSupported = url.includes('canva.com') || url.includes('docs.google.com');

      if (isSupported) {
        statusDot.classList.remove('inactive');
        statusText.textContent = 'Scanning this page';
      } else {
        statusDot.classList.add('inactive');
        statusText.textContent = 'Not a supported site';
      }
    } catch {
      statusDot.classList.add('inactive');
      statusText.textContent = 'Active on supported sites';
    }

    // Load brand kit
    const kitResult = await chrome.runtime.sendMessage({ type: 'GET_BRAND_KIT' });

    if (kitResult?.kit) {
      const kit = kitResult.kit;
      kitContainer.innerHTML = `
        <div class="kit-section">
          <div class="kit-label">Active Brand Kit</div>
          <div class="kit-name">${kit.name}</div>
          <div class="kit-stats">${kit.colors?.length || 0} colors · ${kit.fonts?.length || 0} fonts · ${kit.logos?.length || 0} logos</div>
          ${kit.colors?.length > 0 ? `
            <div class="kit-colors">
              ${kit.colors.slice(0, 8).map(c => `<div class="kit-color-dot" style="background:${c.hex}" title="${c.name || c.hex}"></div>`).join('')}
            </div>
          ` : ''}
        </div>
      `;
    } else {
      kitContainer.innerHTML = `
        <div class="no-kit">
          <p>No brand kit found. Create one in the Brand OS dashboard.</p>
          <button class="btn btn-secondary" id="openDashboard">Open Dashboard</button>
        </div>
      `;
      document.getElementById('openDashboard')?.addEventListener('click', () => {
        chrome.tabs.create({ url: 'http://localhost:5173' });
      });
    }
  }
});
