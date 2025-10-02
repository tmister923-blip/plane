const { createCanvas } = require('@napi-rs/canvas');
const GIFEncoder = require('gifencoder');
const fs = require('fs');
const path = require('path');

class GifGenerator {
  constructor() {
    this.width = 600;
    this.height = 400;
  }

  async generateGameGif(multiplier, crashed = false, frameCount = 1) {
    const canvas = createCanvas(this.width, this.height);
    const ctx = canvas.getContext('2d');
    
    const encoder = new GIFEncoder(this.width, this.height);
    const fileName = `crash_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.gif`;
    
    // Use /tmp directory for Render.com compatibility
    const tempDir = process.env.NODE_ENV === 'production' ? '/tmp' : path.join(__dirname, '..', 'temp');
    const filePath = path.join(tempDir, fileName);
    
    // Ensure temp directory exists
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
    // Clear canvas with dark gradient background
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, '#1a1d29');
    gradient.addColorStop(1, '#0a0c14');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    // Draw subtle grid
    this.drawGrid(ctx, crashed);

    // Calculate plane position - more dramatic curve
    const progress = Math.min((multiplier - 1) / 10, 1); // Progress from 0 to 1
    const curveHeight = this.height * 0.6; // How much vertical space to use
    
    // Exponential curve calculation
    const planeX = 50 + progress * (this.width - 150);
    const baseY = this.height - 60;
    const planeY = crashed ? baseY : baseY - (Math.pow(progress, 0.8) * curveHeight);

    // Draw gradient trajectory trail
    this.drawTrajectory(ctx, multiplier, crashed, planeX, planeY);

    // Draw plane or explosion
    if (crashed) {
      this.drawExplosion(ctx, planeX, planeY, frameIndex, totalFrames);
    } else {
      this.drawPlane(ctx, planeX, planeY, frameIndex, totalFrames);
    }

    // Draw large multiplier text
    this.drawMultiplier(ctx, multiplier, crashed);

    // Draw status elements
    this.drawStatus(ctx, crashed, multiplier);
  }

  drawGrid(ctx, crashed) {
    ctx.strokeStyle = crashed ? '#2a1f1f' : '#2a2f3a';
    ctx.lineWidth = 0.5;
    ctx.globalAlpha = 0.3;

    // Subtle vertical lines
    for (let x = 0; x < this.width; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }

    // Subtle horizontal lines
    for (let y = 0; y < this.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
    
    ctx.globalAlpha = 1.0;
  }

  drawTrajectory(ctx, multiplier, crashed, planeX, planeY) {
    // Create gradient trail
    const gradient = ctx.createLinearGradient(50, this.height - 60, planeX, planeY);
    gradient.addColorStop(0, crashed ? '#ff4444aa' : '#ffaa0066');
    gradient.addColorStop(0.5, crashed ? '#ff6666cc' : '#ffcc00aa');
    gradient.addColorStop(1, crashed ? '#ff8888ff' : '#ffdd00ff');
    
    // Draw thick glowing trail
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.shadowColor = crashed ? '#ff4444' : '#ffdd00';
    ctx.shadowBlur = 10;
    
    ctx.beginPath();
    ctx.moveTo(50, this.height - 60);
    
    // Draw smooth curve to current position
    const steps = 30;
    for (let i = 1; i <= steps; i++) {
      const progress = i / steps;
      const currentMult = 1 + progress * (multiplier - 1);
      const x = 50 + progress * (planeX - 50);
      const curveProgress = Math.min((currentMult - 1) / 10, 1);
      const y = this.height - 60 - (Math.pow(curveProgress, 0.8) * this.height * 0.6);
      
      ctx.lineTo(x, y);
    }
    
    ctx.stroke();
    ctx.shadowBlur = 0; // Reset shadow
  }

  drawPlane(ctx, x, y, frameIndex, totalFrames) {
    ctx.save();
    
    // Calculate plane angle based on trajectory
    const angle = Math.atan2(-20, 40) * 0.3; // Slight upward angle
    
    ctx.translate(x, y);
    ctx.rotate(angle);
    
    // Main plane body (modern sleek design)
    const gradient = ctx.createLinearGradient(-25, -8, 25, 8);
    gradient.addColorStop(0, '#ffd700');
    gradient.addColorStop(0.3, '#ffed4e');
    gradient.addColorStop(0.7, '#fff176');
    gradient.addColorStop(1, '#ffeb3b');
    
    ctx.fillStyle = gradient;
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = 8;
    
    // Modern plane shape
    ctx.beginPath();
    ctx.moveTo(-25, 0);
    ctx.lineTo(20, -3);
    ctx.lineTo(25, 0);
    ctx.lineTo(20, 3);
    ctx.closePath();
    ctx.fill();
    
    // Wings
    ctx.fillStyle = '#ffeb3b';
    ctx.beginPath();
    ctx.moveTo(-10, -3);
    ctx.lineTo(-5, -12);
    ctx.lineTo(5, -8);
    ctx.lineTo(0, -3);
    ctx.closePath();
    ctx.fill();
    
    ctx.beginPath();
    ctx.moveTo(-10, 3);
    ctx.lineTo(-5, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
    
    // Engine glow (pulsing)
    const glowAlpha = 0.8 + 0.2 * Math.sin(frameIndex * 0.8);
    ctx.fillStyle = `rgba(255, 100, 0, ${glowAlpha})`;
    ctx.beginPath();
    ctx.arc(-25, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.shadowBlur = 0;
    ctx.restore();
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
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    if (crashed) {
      // Large crashed multiplier
      ctx.font = 'bold 72px Arial';
      ctx.fillStyle = '#ff4444';
      ctx.shadowColor = '#ff4444';
      ctx.shadowBlur = 20;
      ctx.fillText(`${multiplier.toFixed(2)}x`, this.width / 2, this.height / 2 - 30);
      
      ctx.font = 'bold 32px Arial';
      ctx.fillStyle = '#ff6666';
      ctx.shadowBlur = 10;
      ctx.fillText('CRASHED!', this.width / 2, this.height / 2 + 30);
    } else {
      // Large active multiplier with glow effect
      ctx.font = 'bold 84px Arial';
      
      // Glow effect
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 20;
      
      // Main text with gradient
      const gradient = ctx.createLinearGradient(0, this.height/2 - 50, 0, this.height/2 + 50);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.5, '#f0f0f0');
      gradient.addColorStop(1, '#dddddd');
      
      ctx.fillStyle = gradient;
      ctx.fillText(`${multiplier.toFixed(2)}x`, this.width / 2, this.height / 2);
    }
    
    ctx.shadowBlur = 0; // Reset shadow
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
    const tempDir = process.env.NODE_ENV === 'production' ? '/tmp' : path.join(__dirname, '..', 'temp');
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
