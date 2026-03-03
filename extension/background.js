// Brand OS - Service Worker (Background Script)

const API_BASE = 'http://localhost:3001/api';

// Listen for messages from content script and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_BRAND_KIT') {
    getBrandKit().then(sendResponse).catch(() => sendResponse({ error: 'Failed to fetch brand kit' }));
    return true; // async response
  }

  if (message.type === 'LOGIN') {
    login(message.credential).then(sendResponse).catch(() => sendResponse({ error: 'Login failed' }));
    return true;
  }

  if (message.type === 'DEV_LOGIN') {
    devLogin().then(sendResponse).catch(() => sendResponse({ error: 'Login failed' }));
    return true;
  }

  if (message.type === 'LOGOUT') {
    chrome.storage.local.remove(['token', 'user', 'brandKit']);
    sendResponse({ success: true });
  }

  if (message.type === 'GET_AUTH') {
    chrome.storage.local.get(['token', 'user'], sendResponse);
    return true;
  }

  if (message.type === 'SCAN_RESULTS') {
    // Update badge with violation count
    const count = message.violations?.length || 0;
    const tabId = sender.tab?.id;
    if (tabId) {
      chrome.action.setBadgeText({ text: count > 0 ? String(count) : '', tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#E8725C', tabId });
    }
  }
});

async function login(credential) {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });
  const data = await res.json();
  if (data.token) {
    await chrome.storage.local.set({ token: data.token, user: data.user });
    // Fetch brand kit after login
    await fetchAndCacheBrandKit(data.token);
  }
  return data;
}

async function devLogin() {
  const res = await fetch(`${API_BASE}/auth/dev-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json();
  if (data.token) {
    await chrome.storage.local.set({ token: data.token, user: data.user });
    await fetchAndCacheBrandKit(data.token);
  }
  return data;
}

async function getBrandKit() {
  // Try cache first
  const cached = await chrome.storage.local.get(['brandKit', 'brandKitTimestamp']);
  const cacheAge = Date.now() - (cached.brandKitTimestamp || 0);

  if (cached.brandKit && cacheAge < 5 * 60 * 1000) {
    return { kit: cached.brandKit, fromCache: true };
  }

  // Fetch fresh
  const { token } = await chrome.storage.local.get('token');
  if (!token) return { error: 'Not authenticated' };

  return fetchAndCacheBrandKit(token);
}

async function fetchAndCacheBrandKit(token) {
  try {
    const res = await fetch(`${API_BASE}/brandkits`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    const kit = data.kits?.[0] || null; // Use first brand kit

    if (kit) {
      await chrome.storage.local.set({
        brandKit: kit,
        brandKitTimestamp: Date.now(),
      });
    }

    return { kit };
  } catch (err) {
    return { error: 'Network error' };
  }
}

// Periodic sync - check for updates every 5 minutes
chrome.alarms.create('syncBrandKit', { periodInMinutes: 5 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'syncBrandKit') {
    const { token } = await chrome.storage.local.get('token');
    if (token) {
      await fetchAndCacheBrandKit(token);
    }
  }
});
