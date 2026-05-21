/**
 * WebShot Pro - Content Script
 * Injected for DOM measurement, scrolling, lazy image preload
 */

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  try {
    switch (request.action) {
      case 'measurePage':
        sendResponse(measurePage());
        break;
      case 'scrollTo':
        scrollToPosition(request.scrollX, request.scrollY);
        sendResponse({ success: true });
        break;
      case 'preloadLazyImages':
        preloadLazyImages();
        sendResponse({ success: true });
        break;
      case 'fixStickyHeaders':
        fixStickyHeaders();
        sendResponse({ success: true });
        break;
      case 'restoreScroll':
        window.scrollTo(0, 0);
        sendResponse({ success: true });
        break;
      default:
        sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    console.error('[Capture] Error:', error);
    sendResponse({ success: false, error: error.message });
  }
});

function measurePage() {
  const totalW = Math.max(
    document.body.scrollWidth,
    document.documentElement.scrollWidth
  );
  const totalH = Math.max(
    document.body.scrollHeight,
    document.documentElement.scrollHeight
  );
  const vpW = window.innerWidth;
  const vpH = window.innerHeight;
  const devicePR = window.devicePixelRatio || 1;
  
  console.log(`[Capture] Page: ${totalW}x${totalH}, VP: ${vpW}x${vpH}, DPR: ${devicePR}`);
  
  return { totalW, totalH, vpW, vpH, devicePR, success: true };
}

function scrollToPosition(scrollX, scrollY) {
  window.scrollTo(scrollX, scrollY);
  console.log(`[Capture] Scrolled to (${scrollX}, ${scrollY})`);
}

async function preloadLazyImages() {
  console.log('[Capture] Preloading lazy images...');
  
  const totalH = Math.max(
    document.body.scrollHeight,
    document.documentElement.scrollHeight
  );
  
  for (let y = 0; y <= totalH; y += 200) {
    window.scrollTo(0, y);
    window.dispatchEvent(new Event('scroll', { bubbles: true }));
    await new Promise(r => setTimeout(r, 50));
  }
  
  window.scrollTo(0, 0);
  await new Promise(r => setTimeout(r, 500));
  
  console.log('[Capture] Lazy preload done');
}

function fixStickyHeaders() {
  const fixed = document.querySelectorAll('[style*="position: fixed"], [style*="position:fixed"]');
  const sticky = document.querySelectorAll('[style*="position: sticky"], [style*="position:sticky"]');
  
  fixed.forEach(el => {
    if (!el.__originalPosition) {
      el.__originalPosition = el.style.position;
      el.style.position = 'absolute';
    }
  });
  
  sticky.forEach(el => {
    if (!el.__originalPosition) {
      el.__originalPosition = el.style.position;
      el.style.position = 'absolute';
    }
  });
  
  console.log(`[Capture] Fixed ${fixed.length + sticky.length} elements`);
}

console.log('[Capture] Content script loaded');
