/**
 * WebShot Pro - Canvas Stitching Utility
 * Tile geometry and canvas composition
 */

class CanvasStitcher {
  constructor(options = {}) {
    this.outputW = options.outputW || 1920;
    this.outputH = options.outputH || 1080;
    this.devicePR = options.devicePR || 1;
    this.scaleFactor = options.scaleFactor || 1;
  }

  async stitchTiles(tiles) {
    const canvas = new OffscreenCanvas(this.outputW, this.outputH);
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.outputW, this.outputH);
    
    for (const tile of tiles) {
      try {
        await this.stitchTile(ctx, tile);
      } catch (error) {
        console.error(`[Stitch] Tile (${tile.col},${tile.row}) failed:`, error);
        this.drawErrorTile(ctx, tile);
      }
    }
    
    return await canvas.convertToBlob({ type: 'image/png' });
  }

  async stitchTile(ctx, tile) {
    const blob = await fetch(tile.dataUrl).then(r => r.blob());
    const blobUrl = URL.createObjectURL(blob);
    
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image load failed'));
      image.src = blobUrl;
    });
    
    const destX = tile.scrollX * this.scaleFactor;
    const destY = tile.scrollY * this.scaleFactor;
    const destW = img.width * (this.scaleFactor / this.devicePR);
    const destH = img.height * (this.scaleFactor / this.devicePR);
    
    const clampedX = Math.max(0, Math.min(destX, this.outputW));
    const clampedY = Math.max(0, Math.min(destY, this.outputH));
    const clampedW = Math.min(destW, this.outputW - clampedX);
    const clampedH = Math.min(destH, this.outputH - clampedY);
    
    if (clampedW > 0 && clampedH > 0) {
      ctx.drawImage(img, 0, 0, img.width, img.height, clampedX, clampedY, clampedW, clampedH);
    }
    
    URL.revokeObjectURL(blobUrl);
  }

  drawErrorTile(ctx, tile) {
    const destX = tile.scrollX * this.scaleFactor;
    const destY = tile.scrollY * this.scaleFactor;
    
    ctx.fillStyle = 'rgba(255, 100, 100, 0.3)';
    ctx.fillRect(destX, destY, 1920 * this.scaleFactor, 1080 * this.scaleFactor);
    
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(destX, destY, 1920 * this.scaleFactor, 1080 * this.scaleFactor);
  }

  static planTiles(totalW, totalH, vpW, vpH) {
    const cols = Math.ceil(totalW / vpW);
    const rows = Math.ceil(totalH / vpH);
    const tiles = [];
    
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        tiles.push({ scrollX: col * vpW, scrollY: row * vpH, col, row });
      }
    }
    
    return { tiles, cols, rows };
  }
}
