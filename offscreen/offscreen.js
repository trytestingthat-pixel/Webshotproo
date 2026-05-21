/**
 * WebShot Pro - Offscreen Document
 * Canvas stitching without blocking service worker
 */

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  (async () => {
    try {
      if (request.action === 'stitchTiles') {
        const result = await handleStitchTiles(request);
        sendResponse(result);
      } else {
        sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('[Offscreen] Error:', error);
      sendResponse({ success: false, error: error.message });
    }
  })();
  return true;
});

async function handleStitchTiles(request) {
  const { tiles, outputW, outputH, devicePR, scaleFactor, format = 'png', quality = 95 } = request;
  
  console.log(`[Offscreen] Stitching ${tiles.length} tiles...`);
  
  const canvas = new OffscreenCanvas(outputW, outputH);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outputW, outputH);
  
  for (const tile of tiles) {
    try {
      await stitchTile(ctx, tile, outputW, outputH, devicePR, scaleFactor);
    } catch (error) {
      console.error(`[Offscreen] Tile failed:`, error);
    }
  }
  
  let mimeType = 'image/png';
  let options = {};
  
  if (format === 'jpeg') {
    mimeType = 'image/jpeg';
    options.quality = quality / 100;
  } else if (format === 'webp') {
    mimeType = 'image/webp';
    options.quality = quality / 100;
  }
  
  const blob = await canvas.convertToBlob({ type: mimeType, ...options });
  const blobUrl = URL.createObjectURL(blob);
  
  console.log(`[Offscreen] Complete. Size: ${(blob.size / 1024).toFixed(2)} KB`);
  
  return { success: true, blobUrl, size: blob.size, format };
}

async function stitchTile(ctx, tile, outputW, outputH, devicePR, scaleFactor) {
  const blob = await fetch(tile.dataUrl).then(r => r.blob());
  const blobUrl = URL.createObjectURL(blob);
  
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image load failed'));
    image.src = blobUrl;
  });
  
  const destX = tile.scrollX * scaleFactor;
  const destY = tile.scrollY * scaleFactor;
  const destW = img.width * (scaleFactor / devicePR);
  const destH = img.height * (scaleFactor / devicePR);
  
  const clampedX = Math.max(0, Math.min(destX, outputW));
  const clampedY = Math.max(0, Math.min(destY, outputH));
  const clampedW = Math.min(destW, outputW - clampedX);
  const clampedH = Math.min(destH, outputH - clampedY);
  
  if (clampedW > 0 && clampedH > 0) {
    ctx.drawImage(img, 0, 0, img.width, img.height, clampedX, clampedY, clampedW, clampedH);
  }
  
  URL.revokeObjectURL(blobUrl);
}

console.log('[Offscreen] Ready');
