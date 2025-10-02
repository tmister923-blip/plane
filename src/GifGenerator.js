const { createCanvas } = require('@napi-rs/canvas');
const GIFEncoder = require('gifencoder');
const fs = require('fs');
const path = require('path');

class GifGenerator {
  constructor() {
    this.width = 400;
    this.height = 300;
  }

  async generateGameGif(multiplier, crashed = false, frameCount = 1) {
    const canvas = createCanvas(this.width, this.height);
    const ctx = canvas.getContext('2d');
    
    const encoder = new GIFEncoder(this.width, this.height);
    const fileName = `crash_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.gif`;
    const filePath = path.join(__dirname, '..', 'temp', fileName);
    
    // Ensure temp directory exists
    const tempDir = path.dirname(filePath);
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    
    const stream = fs.createWriteStream(filePath);
    encoder.createReadStream().pipe(stream);
    
    encoder.start();
    encoder.setRepeat(0); // Loop forever
    encoder.setDelay(100); // 100ms between frames
    encoder.setQuality(10);

    // Generate frames
    for (let frame = 0; frame < frameCount; frame++) {
      this.drawFrame(ctx, multiplier, crashed, frame, frameCount);
      encoder.addFrame(ctx);
    }

    encoder.finish();
    
    // Wait for file to be written
    await new Promise((resolve) => {
      stream.on('finish', resolve);
    });

    return filePath;
  }

  drawFrame(ctx, multiplier, crashed, frameIndex, totalFrames) {
    // Clear canvas
    ctx.fillStyle = crashed ? '#2C1810' : '#0F1419';
    ctx.fillRect(0, 0, this.width, this.height);

    // Draw background grid
    this.drawGrid(ctx, crashed);

    // Calculate plane position based on multiplier
    const baseY = this.height - 80;
    const planeY = crashed ? baseY + 20 : Math.max(50, baseY - (multiplier - 1) * 30);
    const planeX = 50 + (frameIndex / totalFrames) * 20; // Slight horizontal movement

    // Draw trajectory line
    this.drawTrajectory(ctx, multiplier, crashed, planeY);

    // Draw plane or explosion
    if (crashed) {
      this.drawExplosion(ctx, planeX, planeY + 20, frameIndex, totalFrames);
    } else {
      this.drawPlane(ctx, planeX, planeY, frameIndex, totalFrames);
    }

    // Draw multiplier text
    this.drawMultiplier(ctx, multiplier, crashed);

    // Draw status text
    this.drawStatus(ctx, crashed, multiplier);
  }

  drawGrid(ctx, crashed) {
    ctx.strokeStyle = crashed ? '#3D2A1A' : '#1E2328';
    ctx.lineWidth = 1;

    // Vertical lines
    for (let x = 0; x < this.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }

    // Horizontal lines
    for (let y = 0; y < this.height; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
  }

  drawTrajectory(ctx, multiplier, crashed, planeY) {
    ctx.strokeStyle = crashed ? '#FF4444' : '#00D4AA';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(50, this.height - 80);
    
    // Draw curve up to current position
    const steps = 50;
    for (let i = 0; i <= steps; i++) {
      const progress = i / steps;
      const x = 50 + progress * 150;
      const mult = 1 + progress * (multiplier - 1);
      const y = this.height - 80 - (mult - 1) * 30;
      
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    
    ctx.stroke();
  }

  drawPlane(ctx, x, y, frameIndex, totalFrames) {
    // Simple plane drawing
    ctx.fillStyle = '#FFFFFF';
    
    // Body
    ctx.fillRect(x - 15, y - 3, 30, 6);
    
    // Wings
    ctx.fillRect(x - 20, y + 3, 15, 3);
    ctx.fillRect(x + 5, y + 3, 15, 3);
    
    // Tail
    ctx.fillRect(x - 18, y - 8, 8, 5);
    
    // Engine glow (animated)
    const glowAlpha = 0.5 + 0.3 * Math.sin(frameIndex * 0.5);
    ctx.fillStyle = `rgba(0, 212, 170, ${glowAlpha})`;
    ctx.fillRect(x - 20, y - 2, 8, 4);
    
    // Contrail effect
    ctx.fillStyle = `rgba(255, 255, 255, 0.3)`;
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(x - 25 - i * 5, y - 1, 4, 2);
    }
  }

  drawExplosion(ctx, x, y, frameIndex, totalFrames) {
    const explosionSize = 20 + frameIndex * 2;
    
    // Orange/red explosion
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, explosionSize);
    gradient.addColorStop(0, '#FF6B35');
    gradient.addColorStop(0.5, '#FF4444');
    gradient.addColorStop(1, '#AA0000');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, explosionSize, 0, Math.PI * 2);
    ctx.fill();
    
    // Explosion particles
    ctx.fillStyle = '#FFAA00';
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + frameIndex * 0.1;
      const distance = explosionSize + Math.random() * 10;
      const px = x + Math.cos(angle) * distance;
      const py = y + Math.sin(angle) * distance;
      
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMultiplier(ctx, multiplier, crashed) {
    ctx.font = 'bold 36px Arial';
    ctx.textAlign = 'center';
    
    if (crashed) {
      ctx.fillStyle = '#FF4444';
      ctx.fillText(`${multiplier.toFixed(2)}x`, this.width / 2, 50);
      ctx.font = 'bold 24px Arial';
      ctx.fillStyle = '#FF6666';
      ctx.fillText('CRASHED!', this.width / 2, 80);
    } else {
      // Gradient text for multiplier
      const gradient = ctx.createLinearGradient(0, 0, 0, 50);
      gradient.addColorStop(0, '#00D4AA');
      gradient.addColorStop(1, '#00A888');
      
      ctx.fillStyle = gradient;
      ctx.fillText(`${multiplier.toFixed(2)}x`, this.width / 2, 50);
    }
  }

  drawStatus(ctx, crashed, multiplier) {
    ctx.font = '16px Arial';
    ctx.textAlign = 'left';
    ctx.fillStyle = crashed ? '#FF6666' : '#AAAAAA';
    
    if (crashed) {
      ctx.fillText('Game Over', 10, this.height - 20);
    } else {
      ctx.fillText('Flying...', 10, this.height - 20);
      ctx.textAlign = 'right';
      ctx.fillText('Press Cash Out!', this.width - 10, this.height - 20);
    }
  }

  // Clean up old temporary files
  static cleanupTempFiles() {
    const tempDir = path.join(__dirname, '..', 'temp');
    if (!fs.existsSync(tempDir)) return;

    const files = fs.readdirSync(tempDir);
    const now = Date.now();
    const maxAge = 10 * 60 * 1000; // 10 minutes

    files.forEach(file => {
      const filePath = path.join(tempDir, file);
      const stats = fs.statSync(filePath);
      
      if (now - stats.mtime.getTime() > maxAge) {
        try {
          fs.unlinkSync(filePath);
          console.log(`🗑️ Cleaned up old temp file: ${file}`);
        } catch (error) {
          console.error(`❌ Error deleting temp file ${file}:`, error);
        }
      }
    });
  }
}

// Cleanup temp files every 5 minutes
setInterval(() => {
  GifGenerator.cleanupTempFiles();
}, 5 * 60 * 1000);

module.exports = GifGenerator;