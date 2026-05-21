/**
 * WebShot Pro - Service Worker
 * Handles config fetch, alarm scheduling, and message routing
 */

const CONFIG_ENDPOINT = 'https://nayem.net/webshot/config.json';
const CONFIG_CACHE_KEY = 'remoteConfig';
const CONFIG_FETCH_TIME_KEY = 'configFetchedAt';
const CONFIG_FETCH_INTERVAL = 6 * 60 * 60 * 1000;
const ALARM_NAME = 'configFetchAlarm';

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[SW] Extension installed/updated');
  await fetchAndCacheConfig();
  await chrome.alarms.create(ALARM_NAME, { periodInMinutes: 360 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    console.log('[SW] Config refresh alarm fired');
    await fetchAndCacheConfig();
  }
});

async function fetchAndCacheConfig() {
  try {
    const response = await fetch(CONFIG_ENDPOINT, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      cache: 'no-store'
    });
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    
    const config = await response.json();
    if (!('killswitch' in config)) throw new Error('Invalid config');
    
    await chrome.storage.local.set({
      [CONFIG_CACHE_KEY]: config,
      [CONFIG_FETCH_TIME_KEY]: Date.now()
    });
    
    console.log('[SW] Config cached successfully');
  } catch (error) {
    console.error('[SW] Config fetch failed:', error.message);
  }
}

function getDefaultConfig() {
  return {
    killswitch: false,
    killswitch_message: 'Extension temporarily disabled',
    app_name: 'WebShot Pro',
    version_label: 'v1.0',
    creator_name: 'Nayem',
    developer_company: 'Nayem.net',
    developer_url: 'https://nayem.net',
    support_email: 'support@nayem.net',
    notification: {
      enabled: false,
      type: 'banner',
      title: '',
      body: '',
      cta_label: 'Learn More',
      cta_url: 'https://nayem.net'
    },
    feature_flags: {
      screenshot: true,
      recorder: true,
      presets: true,
      annotation: true,
      scheduler: true,
      batch_capture: true,
      cloud_sync: false
    },
    max_resolution_px: 16000,
    default_scale_factor: 4,
    watermark_text: '',
    changelog_url: 'https://nayem.net/webshot/changelog'
  };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  (async () => {
    try {
      switch (request.action) {
        case 'getConfig':
          const config = await getConfig();
          sendResponse({ success: true, config });
          break;
        case 'capture':
          await handleCapture(request, sender, sendResponse);
          break;
        case 'startRecord':
          sendResponse({ success: false, error: 'Recorder in Phase 3' });
          break;
        case 'stopRecord':
          sendResponse({ success: false, error: 'Recorder in Phase 3' });
          break;
        case 'getHistory':
          const history = await getHistory();
          sendResponse({ success: true, history });
          break;
        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('[SW] Handler error:', error);
      sendResponse({ success: false, error: error.message });
    }
  })();
  return true;
});

async function getConfig() {
  const stored = await chrome.storage.local.get([CONFIG_CACHE_KEY, CONFIG_FETCH_TIME_KEY]);
  const lastFetch = stored[CONFIG_FETCH_TIME_KEY] || 0;
  
  if (Date.now() - lastFetch > CONFIG_FETCH_INTERVAL) {
    return await fetchAndCacheConfig();
  }
  
  return stored[CONFIG_CACHE_KEY] || getDefaultConfig();
}

async function handleCapture(request, sender, sendResponse) {
  console.log('[SW] Capture request:', request);
  
  const { tabId = sender.tab.id, scaleFactor = 4, format = 'png', quality = 95 } = request;
  const config = await getConfig();
  
  if (config.killswitch) {
    sendResponse({ success: false, error: 'Extension disabled by operator' });
    return;
  }
  
  try {
    const measurements = await chrome.tabs.sendMessage(tabId, { action: 'measurePage' });
    const { totalW, totalH, vpW, vpH, devicePR } = measurements;
    
    const outputW = Math.min(totalW * scaleFactor, config.max_resolution_px);
    const outputH = Math.min(totalH * scaleFactor, config.max_resolution_px);
    const cols = Math.ceil(totalW / vpW);
    const rows = Math.ceil(totalH / vpH);
    
    console.log(`[SW] Tiling plan: ${cols}x${rows}, output ${outputW}x${outputH}`);
    
    const tiles = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const scrollX = col * vpW;
        const scrollY = row * vpH;
        
        try {
          await chrome.tabs.sendMessage(tabId, { action: 'scrollTo', scrollX, scrollY });
          await new Promise(r => setTimeout(r, 150));
          
          const dataUrl = await chrome.tabs.captureVisibleTab({ format: 'png', quality: 100 });
          tiles.push({ dataUrl, scrollX, scrollY, col, row });
          
          await new Promise(r => setTimeout(r, 250));
        } catch (e) {
          console.error(`[SW] Tile (${col},${row}) failed:`, e);
        }
      }
    }
    
    console.log(`[SW] Captured ${tiles.length} tiles, stitching...`);
    
    try {
      await chrome.offscreen.createDocument({
        url: 'offscreen/offscreen.html',
        reasons: ['CANVAS']
      });
    } catch (e) {
      console.log('[SW] Offscreen doc exists');
    }
    
    const stitchResponse = await chrome.runtime.sendMessage({
      action: 'stitchTiles',
      tiles,
      outputW,
      outputH,
      devicePR,
      scaleFactor,
      format,
      quality
    });
    
    if (!stitchResponse.success) throw new Error('Stitching failed');
    
    const blobUrl = stitchResponse.blobUrl;
    const filename = generateFilename(sender.tab.url, outputW, outputH, format);
    
    await chrome.downloads.download({ url: blobUrl, filename, saveAs: false });
    
    await addToHistory({
      url: sender.tab.url,
      timestamp: Date.now(),
      width: outputW,
      height: outputH,
      format,
      filename
    });
    
    sendResponse({ success: true, filename, outputW, outputH });
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

function generateFilename(url, width, height, format) {
  let hostname = 'screenshot';
  try {
    hostname = new URL(url).hostname.split('.')[0];
  } catch (e) {}
  
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const time = `${now.getHours()}-${now.getMinutes()}-${now.getSeconds()}`;
  const ext = format === 'jpeg' ? 'jpg' : format === 'webp' ? 'webp' : 'png';
  
  return `${hostname}_${date}_${time}_${width}x${height}.${ext}`;
}

async function addToHistory(entry) {
  const stored = await chrome.storage.local.get('captureHistory');
  let history = stored.captureHistory || [];
  history.unshift({ id: Date.now(), ...entry });
  history = history.slice(0, 50);
  await chrome.storage.local.set({ captureHistory: history });
}

async function getHistory() {
  const stored = await chrome.storage.local.get('captureHistory');
  return stored.captureHistory || [];
}

console.log('[SW] Service Worker ready');
