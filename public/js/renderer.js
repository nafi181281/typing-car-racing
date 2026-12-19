/* ==========================================================================
   Typing Car Racing — High-DPI 2.5D Night-Rain Track & GT Supercar Renderer
   ========================================================================== */

(function (global) {
  'use strict';

  const TCR = (global.TCR = global.TCR || {});

  // 5 Distinct GT Racing Cars (matching the Nitro Type video lineup)
  const CAR_MODELS = [
    {
      id: 'bot1',
      name: 'Thor',
      bodyTop: '#3B3FC4',
      bodyMid: '#2A2FA0',
      bodyDark: '#161B66',
      accent: '#6FA3FF',
      caliper: '#FFD54F',
      wingStyle: 'gt',
      hasFlames: false,
      laneIndex: 0
    },
    {
      id: 'bot2',
      name: 'Ironman',
      bodyTop: '#C5B3DF',
      bodyMid: '#8F78B5',
      bodyDark: '#524075',
      accent: '#E9DEFA',
      caliper: '#FF5252',
      wingStyle: 'lip',
      hasFlames: false,
      laneIndex: 1
    },
    {
      id: 'bot3',
      name: 'Hulk',
      bodyTop: '#FF6B45',
      bodyMid: '#E64322',
      bodyDark: '#8F1E09',
      accent: '#FFB74D',
      caliper: '#FFE082',
      wingStyle: 'gt',
      hasFlames: false,
      laneIndex: 2
    },
    {
      id: 'player',
      name: 'You',
      bodyTop: '#F03A3A',
      bodyMid: '#C91C22',
      bodyDark: '#730B12',
      accent: '#FFD54F',
      caliper: '#FFD54F',
      wingStyle: 'gt',
      hasFlames: true,
      laneIndex: 3
    },
    {
      id: 'bot4',
      name: 'Doom',
      bodyTop: '#DFE6EE',
      bodyMid: '#A5B2C2',
      bodyDark: '#5D6A7A',
      accent: '#FFFFFF',
      caliper: '#E53935',
      wingStyle: 'lip',
      hasFlames: false,
      laneIndex: 4
    }
  ];

  // Body style per car (matches the Nitro Type video lineup)
  const CAR_STYLE = {
    bot1: 'sedan',
    bot2: 'hatch',
    bot3: 'sports',
    player: 'sports',
    bot4: 'hatch',
    ghost: 'sports'
  };

  const GHOST_MODEL = {
    id: 'ghost',
    name: 'Best Ghost',
    bodyTop: '#64FFDA',
    bodyMid: '#00B8D4',
    bodyDark: '#006064',
    accent: '#E0F7FA',
    caliper: '#64FFDA',
    wingStyle: 'gt',
    hasFlames: false,
    isGhost: true,
    laneIndex: 2
  };

  class RaceRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 960;
      this.height = 360;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Rain & spray particle pools
      this.rain = [];
      this.puddles = [];
      this.sparks = [];
      this.asphaltPattern = null;
      this.time = 0;

      // Smooth speedometer needle state
      this.displayNeedleWpm = 0;

      this._initParticles();
      this._buildAsphaltTexture();
      this.resize();
    }

    _initParticles() {
      this.rain = [];
      for (let i = 0; i < 110; i++) {
        const depth = Math.random();
        this.rain.push({
          x: Math.random(),
          y: Math.random(),
          len: 10 + depth * 18,
          speed: 0.75 + depth * 0.95,
          opacity: 0.14 + depth * 0.24,
          width: 0.8 + depth * 0.8
        });
      }

      this.puddles = [];
      for (let i = 0; i < 18; i++) {
        this.puddles.push({
          x: Math.random(),
          y: Math.random(),
          phase: Math.random() * Math.PI * 2,
          speed: 1.8 + Math.random() * 1.4,
          maxR: 5 + Math.random() * 6
        });
      }
    }

    _buildAsphaltTexture() {
      const off = document.createElement('canvas');
      off.width = 96;
      off.height = 96;
      const octx = off.getContext('2d');
      octx.fillStyle = '#41605F';
      octx.fillRect(0, 0, 96, 96);

      // Subtle mineral grain
      for (let i = 0; i < 420; i++) {
        const x = Math.random() * 96;
        const y = Math.random() * 96;
        const bright = Math.random() > 0.5;
        octx.fillStyle = bright
          ? 'rgba(255, 255, 255, 0.045)'
          : 'rgba(18, 22, 26, 0.09)';
        octx.fillRect(x, y, 1.5, 1.5);
      }
      this.asphaltPattern = this.ctx.createPattern(off, 'repeat');
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      this.width = rect.width;
      this.height = rect.height;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    render(state, dt) {
      const ctx = this.ctx;
      const W = this.width;
      const H = this.height;
      this.time += dt;

      // Layout proportions (closely matching Nitro Type night-rain frame)
      const skyH = H * 0.255;
      const railingH = Math.max(18, H * 0.095);
      const curbH = Math.max(9, H * 0.042);
      const roadTop = skyH + railingH + curbH;
      const bottomCurbH = Math.max(5, H * 0.02);
      const roadH = H - roadTop - bottomCurbH;
      const laneH = roadH / 5;

      // Track world geometry in pixels
      const trackLenPx = state.trackLengthPx || 3200;
      const startLineWorldX = Math.max(W * 0.56, 280);
      const finishLineWorldX = startLineWorldX + trackLenPx;

      // Camera smoothly follows the player car
      const playerWorldX = startLineWorldX + state.playerProgress * trackLenPx;
      const desiredScreenX = W < 560 ? W * 0.54 : W * 0.52;
      let cameraX = playerWorldX - desiredScreenX;

      // Subtle nitro camera kick
      if (state.nitroActive) {
        cameraX -= Math.min(28, W * 0.028) * Math.sin(Math.min(1, state.nitroTimer / 0.35) * Math.PI * 0.5);
      }
      if (cameraX < 0) cameraX = 0;

      // Clamp gently past finish line so finish stays in view
      const maxCam = finishLineWorldX - W * 0.72;
      if (!state.endless && cameraX > maxCam && maxCam > 0) {
        cameraX = maxCam + (cameraX - maxCam) * 0.22;
      }

      ctx.clearRect(0, 0, W, H);

      // 1. Dusky brown night sky (#5B4A3C)
      this._drawSky(ctx, W, skyH);

      // 2. Far rolling blue hills (#2E3F73) with parallax
      this._drawHills(ctx, W, skyH, cameraX);

      // 3. Roadside dark green trees (#2F5140) & warm streetlamps
      this._drawTreesAndLamps(ctx, W, skyH, cameraX);

      // 4. White double-bar guardrail (#D5DAD6) & posts (#A9B0AC)
      this._drawRailing(ctx, W, skyH, railingH, cameraX);

      // 5. Red (#D9443A) & white (#F2F2F2) beveled top curb
      this._drawCurb(ctx, W, skyH + railingH, curbH, cameraX);

      // 6. Wet asphalt road (#4B5056), lane dashes (#E6E6E6), reflections & rain ripples
      this._drawRoad(ctx, W, roadTop, roadH, laneH, cameraX, dt, state.playerSpeed);

      // 7. Bottom shoulder curb
      this._drawCurb(ctx, W, roadTop + roadH, bottomCurbH, cameraX);

      // 8. Checkered Start & Finish Lines (#1E2A6E + #FFFFFF)
      this._drawCheckeredLine(ctx, startLineWorldX - cameraX, roadTop, roadH);
      if (!state.endless) {
        this._drawCheckeredLine(ctx, finishLineWorldX - cameraX, roadTop, roadH);
      }

      // 9. Draw all cars sorted by lane (top to bottom for natural 2.5D overlap)
      const carScale = Math.max(0.56, Math.min(1.08, laneH / 41));
      const sortedCars = [...state.cars].sort((a, b) => a.laneIndex - b.laneIndex);
      this._carRects = [];

      for (const car of sortedCars) {
        // Stagger cars slightly diagonally at the start like Nitro Type
        const staggerPx = (car.laneIndex - 2) * (10 * carScale);
        const worldX = startLineWorldX + car.progress * trackLenPx + staggerPx - (60 * carScale);
        const screenX = worldX - cameraX;
        const laneCenterY = roadTop + (car.laneIndex + 0.5) * laneH;

        if (screenX < -220 || screenX > W + 220) continue;

        this._drawCar(ctx, car, screenX, laneCenterY, carScale, state);
        // Remember car + name tag area so the speedometer can fade when a car is under it
        this._carRects.push({ x0: screenX - 150 * carScale, x1: screenX + 56 * carScale, y0: laneCenterY - 22 * carScale, y1: laneCenterY + 22 * carScale });
      }

      // 10. Nitro golden speed streaks across screen when player is boosting
      if (state.nitroActive) {
        this._drawNitroSpeedLines(ctx, W, roadTop, roadH);
      }

      // 11. Slanted night rain streaks (#8C7B6A) across entire viewport
      this._drawRain(ctx, W, skyH + railingH, dt, state.playerSpeed);

      // 12. Embedded Bottom-Left Speedometer & Start-Tree Instrument Pod
      this._drawInstrumentPod(ctx, W, H, state, dt);
    }

    _drawSky(ctx, W, skyH) {
      const grad = ctx.createLinearGradient(0, 0, 0, skyH);
      grad.addColorStop(0, '#665649');
      grad.addColorStop(1, '#7A6A5B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, skyH + 2);

      // Dark navy band along the very top of the frame
      ctx.fillStyle = '#1F2C63';
      ctx.fillRect(0, 0, W, Math.max(4, skyH * 0.07));
    }

    _drawBumps(ctx, W, baseY, cameraX, parallax, spacing, color, rMin, rMax, seedShift) {
      const offset = cameraX * parallax;
      const startIdx = Math.floor(offset / spacing) - 2;
      const count = Math.ceil(W / spacing) + 5;
      ctx.fillStyle = color;
      for (let i = startIdx; i < startIdx + count; i++) {
        const seed = Math.abs(Math.sin((i + seedShift) * 12.9898) * 43758.5453) % 1;
        const x = i * spacing - offset;
        const r = rMin + seed * (rMax - rMin);
        ctx.beginPath();
        ctx.ellipse(x, baseY, r * 1.5, r, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    _drawHills(ctx, W, skyH, cameraX) {
      // Far rounded blue hills
      this._drawBumps(ctx, W, skyH, cameraX, 0.10, 96, '#2A4585', skyH * 0.34, skyH * 0.58, 3);
      // Near dark teal-green tree line
      this._drawBumps(ctx, W, skyH, cameraX, 0.30, 52, '#1E4A43', skyH * 0.16, skyH * 0.32, 11);
      this._drawBumps(ctx, W, skyH, cameraX, 0.30, 70, '#1B3F4A', skyH * 0.12, skyH * 0.24, 29);

      // Soft mist at the base of the tree line
      const mist = ctx.createLinearGradient(0, skyH * 0.6, 0, skyH);
      mist.addColorStop(0, 'rgba(110, 96, 82, 0)');
      mist.addColorStop(1, 'rgba(110, 96, 82, 0.22)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, skyH * 0.6, W, skyH * 0.4);
    }

    _drawTreesAndLamps(ctx, W, skyH, cameraX) {
      // Orange roadside sign boards behind the fence
      const signOffset = cameraX * 0.8;
      const signSpacing = 1100;
      const sStart = Math.floor(signOffset / signSpacing) - 1;
      const sCount = Math.ceil(W / signSpacing) + 3;
      const u = skyH / 85;
      for (let i = sStart; i < sStart + sCount; i++) {
        const sx = i * signSpacing + 380 - signOffset;
        ctx.fillStyle = '#2A2F35';
        ctx.fillRect(sx + 4 * u, skyH - 20 * u, 2.5 * u, 20 * u);
        ctx.fillRect(sx + 32 * u, skyH - 20 * u, 2.5 * u, 20 * u);
        ctx.fillStyle = '#C46A2C';
        ctx.fillRect(sx, skyH - 34 * u, 38 * u, 17 * u);
        ctx.fillStyle = '#E58A45';
        ctx.fillRect(sx, skyH - 34 * u, 38 * u, 2.5 * u);
      }

      // Slim streetlamps with a white lamp head
      const lampOffset = cameraX * 0.62;
      const lampSpacing = 360;
      const lStart = Math.floor(lampOffset / lampSpacing) - 1;
      const lCount = Math.ceil(W / lampSpacing) + 3;
      for (let i = lStart; i < lStart + lCount; i++) {
        const lx = i * lampSpacing - lampOffset;
        const poleTop = skyH * 0.28;

        const glow = ctx.createRadialGradient(lx, poleTop, 1, lx, poleTop, skyH * 0.3);
        glow.addColorStop(0, 'rgba(255, 244, 214, 0.4)');
        glow.addColorStop(1, 'rgba(255, 244, 214, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, poleTop, skyH * 0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1D2228';
        ctx.fillRect(lx - 1.2, poleTop, 2.4, skyH - poleTop);
        ctx.fillStyle = '#F4F4EC';
        ctx.fillRect(lx - 3.2, poleTop - 5 * u, 6.4, 7 * u);
      }
    }

    _drawRailing(ctx, W, y, h, cameraX) {
      // Alternating world segments: white concrete wall, then light-green railing
      const period = 640;
      const wallLen = 300;
      const startK = Math.floor(cameraX / period) - 1;
      const countK = Math.ceil(W / period) + 3;

      for (let k = startK; k < startK + countK; k++) {
        const wallX = k * period - cameraX;
        const railX = wallX + wallLen;
        const railLen = period - wallLen;

        // Concrete wall panels
        ctx.fillStyle = '#C6CCC3';
        ctx.fillRect(wallX, y, wallLen, h);
        ctx.fillStyle = '#E2E6DE';
        ctx.fillRect(wallX, y, wallLen, Math.max(2, h * 0.16));
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.fillRect(wallX, y + h - 2, wallLen, 2);
        for (let px = 0; px <= wallLen; px += 75) {
          ctx.fillStyle = '#DDE1D8';
          ctx.fillRect(wallX + px - 3, y, 7, h);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
          ctx.fillRect(wallX + px + 4, y, 1, h);
        }

        // Light-green railing with dark green backing
        ctx.fillStyle = '#2C5A49';
        ctx.fillRect(railX, y, railLen, h);
        ctx.fillStyle = '#BFE9D2';
        const barH = Math.max(2, h * 0.11);
        ctx.fillRect(railX, y + h * 0.14, railLen, barH);
        ctx.fillRect(railX, y + h * 0.46, railLen, barH);
        ctx.fillRect(railX, y + h * 0.78, railLen, barH);
        for (let px = 0; px <= railLen; px += 60) {
          ctx.fillStyle = '#EEF4EE';
          ctx.fillRect(railX + px - 2, y, 4.5, h);
        }
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        ctx.fillRect(railX, y + h - 2, railLen, 2);
      }
    }

    _drawCurb(ctx, W, y, h, cameraX) {
      const segW = 26;
      const startIdx = Math.floor(cameraX / segW) - 1;
      const count = Math.ceil(W / segW) + 3;

      for (let i = startIdx; i < startIdx + count; i++) {
        const x = i * segW - cameraX;
        const isOrange = ((i % 2) + 2) % 2 === 0;
        ctx.fillStyle = isOrange ? '#E4702E' : '#F4F0E8';
        ctx.fillRect(x, y, segW + 0.6, h);
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(0, y, W, 1.2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.fillRect(0, y + h - 1.5, W, 1.5);
    }

    _drawRoad(ctx, W, roadTop, roadH, laneH, cameraX, dt, playerSpeed) {
      // Dark teal-grey asphalt
      ctx.save();
      ctx.translate(-(cameraX % 96), roadTop);
      ctx.fillStyle = this.asphaltPattern || '#41605F';
      ctx.fillRect(0, 0, W + 120, roadH);
      ctx.restore();

      // Gentle depth shading
      const sheen = ctx.createLinearGradient(0, roadTop, 0, roadTop + roadH);
      sheen.addColorStop(0, 'rgba(10, 24, 26, 0.26)');
      sheen.addColorStop(0.2, 'rgba(255, 255, 255, 0.02)');
      sheen.addColorStop(0.7, 'rgba(255, 255, 255, 0.04)');
      sheen.addColorStop(1, 'rgba(8, 18, 20, 0.22)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, roadTop, W, roadH);

      // Thin dashed white lane dividers, staggered like the video
      const dashLen = 34;
      const dashGap = 70;
      const cycle = dashLen + dashGap;

      ctx.fillStyle = '#EAF0EE';
      ctx.globalAlpha = 0.85;
      for (let lane = 1; lane < 5; lane++) {
        const ly = roadTop + lane * laneH - 1;
        const dashOffset = (cameraX + lane * 41) % cycle;
        for (let x = -dashOffset; x < W + cycle; x += cycle) {
          ctx.fillRect(x, ly, dashLen, 2.2);
        }
      }
      ctx.globalAlpha = 1;

      // Subtle raindrop ripples on the road
      ctx.strokeStyle = 'rgba(215, 230, 232, 0.16)';
      ctx.lineWidth = 1;
      for (const p of this.puddles) {
        p.phase += dt * p.speed;
        const progress = (p.phase % (Math.PI * 2)) / (Math.PI * 2);
        p.x -= (playerSpeed * dt * 0.00022);
        if (p.x < 0) p.x += 1;
        const px = p.x * W;
        const py = roadTop + 8 + p.y * (roadH - 16);
        const rx = p.maxR * progress;
        const ry = rx * 0.36;
        ctx.globalAlpha = (1 - progress) * 0.22;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    _drawCheckeredLine(ctx, x, roadTop, roadH) {
      if (x < -80 || x > this.width + 80) return;
      const sq = Math.max(12, Math.round(roadH / 8));
      const cols = 2;
      const top = roadTop - sq * 0.5;
      const rows = Math.ceil((roadH + sq * 0.5) / sq);

      ctx.save();
      ctx.beginPath();
      ctx.rect(x - sq, top, sq * cols, roadH + sq * 0.5);
      ctx.clip();

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#1C3A8C';
          ctx.fillRect(x - sq + c * sq, top + r * sq, sq, sq);
        }
      }
      ctx.restore();
    }

    /**
     * Draws a 3/4 top-view car (sedan / hatchback / sports) like the Nitro Type race:
     * visible roof + hood, side panel, spinning wheels, nitro flame & spray VFX.
     */
    _drawCar(ctx, car, x, cy, scale, state) {
      const carW = 108 * scale;
      const carH = 34 * scale;
      const isPlayer = car.id === 'player';
      const isGhost = !!car.isGhost;
      const boosting = car.nitroActive;

      // Subtle engine idle / road suspension micro-vibration
      const idleBounce = state.phase === 'ready'
        ? Math.sin(this.time * 16 + car.laneIndex * 1.4) * 0.55
        : Math.sin(this.time * 24 + car.laneIndex * 2) * (car.speed > 5 ? 0.65 : 0.25);

      const cx = x;
      const topY = cy - carH * 0.58 + idleBounce;
      const leftX = cx - carW * 0.5;
      const rightX = cx + carW * 0.5;
      const wheelY = topY + carH * 0.78;
      const wheelR = 9.8 * scale;
      const rearWheelX = leftX + carW * 0.23;
      const frontWheelX = leftX + carW * 0.78;

      ctx.save();
      if (isGhost) {
        ctx.globalAlpha = 0.52;
      }

      // 1. Wet road under-car contact shadow & subtle colored reflection
      const shadowGrad = ctx.createRadialGradient(cx, wheelY + wheelR * 0.85, carW * 0.1, cx, wheelY + wheelR * 0.85, carW * 0.62);
      shadowGrad.addColorStop(0, 'rgba(6, 9, 14, 0.72)');
      shadowGrad.addColorStop(0.75, 'rgba(6, 9, 14, 0.32)');
      shadowGrad.addColorStop(1, 'rgba(6, 9, 14, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx, wheelY + wheelR * 0.75, carW * 0.56, 7.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Faint wet-road paint reflection below car
      ctx.fillStyle = car.bodyMid;
      ctx.globalAlpha = isGhost ? 0.1 : 0.14;
      ctx.beginPath();
      ctx.ellipse(cx, wheelY + wheelR * 1.15, carW * 0.42, 4.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = isGhost ? 0.52 : 1;

      // 2. Warm headlight cone illuminating the wet asphalt ahead
      const beamLen = (boosting ? 135 : 95) * scale;
      const hlGrad = ctx.createLinearGradient(rightX - 3 * scale, topY + carH * 0.55, rightX + beamLen, topY + carH * 0.55);
      hlGrad.addColorStop(0, isGhost ? 'rgba(100, 255, 218, 0.45)' : 'rgba(255, 246, 210, 0.44)');
      hlGrad.addColorStop(0.45, isGhost ? 'rgba(100, 255, 218, 0.15)' : 'rgba(255, 236, 175, 0.14)');
      hlGrad.addColorStop(1, 'rgba(255, 236, 175, 0)');
      ctx.fillStyle = hlGrad;
      ctx.beginPath();
      ctx.moveTo(rightX - 4 * scale, topY + carH * 0.46);
      ctx.lineTo(rightX + beamLen, topY + carH * 0.12);
      ctx.lineTo(rightX + beamLen, topY + carH * 1.05);
      ctx.lineTo(rightX - 4 * scale, topY + carH * 0.72);
      ctx.closePath();
      ctx.fill();

      // 3. Rain tire water spray behind rear wheel when moving
      if (car.speed > 12 && !isGhost) {
        const sprayCount = boosting ? 8 : 4;
        for (let i = 0; i < sprayCount; i++) {
          const p = ((this.time * 18 + i * 1.7 + car.laneIndex) % 1);
          const sx = rearWheelX - wheelR - p * (26 + car.speed * 0.25) * scale;
          const sy = wheelY + wheelR * 0.4 - Math.sin(p * Math.PI) * 9 * scale + (i % 2) * 2.5;
          ctx.fillStyle = `rgba(210, 224, 235, ${(1 - p) * 0.28})`;
          ctx.beginPath();
          ctx.arc(sx, sy, (1.5 + p * 3.2) * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Dual-layer Nitro Exhaust Flame Jet (#FF8A00 -> #FFD54F -> #FFF)
      if (boosting) {
        const flicker = 0.85 + Math.sin(this.time * 65) * 0.18;
        const flameLen = (58 + Math.random() * 24) * scale * flicker;
        const exX = leftX + 2 * scale;
        const exY = topY + carH * 0.72;

        // Outer orange/gold plasma jet
        const fGrad = ctx.createLinearGradient(exX, exY, exX - flameLen, exY);
        fGrad.addColorStop(0, '#FFFFFF');
        fGrad.addColorStop(0.22, '#FFD54F');
        fGrad.addColorStop(0.62, '#FF8A00');
        fGrad.addColorStop(1, 'rgba(255, 61, 0, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(exX, exY - 5.8 * scale);
        ctx.quadraticCurveTo(exX - flameLen * 0.45, exY - 8.5 * scale, exX - flameLen, exY);
        ctx.quadraticCurveTo(exX - flameLen * 0.45, exY + 8.5 * scale, exX, exY + 5.8 * scale);
        ctx.closePath();
        ctx.fill();

        // Inner white-hot core
        ctx.fillStyle = '#FFFDE7';
        ctx.beginPath();
        ctx.moveTo(exX, exY - 2.6 * scale);
        ctx.lineTo(exX - flameLen * 0.42, exY);
        ctx.lineTo(exX, exY + 2.6 * scale);
        ctx.closePath();
        ctx.fill();
      }

      // 5. Rear GT Wing / Spoiler
      if (car.wingStyle === 'gt') {
        ctx.fillStyle = '#1A1E24';
        // Wing struts
        ctx.fillRect(leftX + 5 * scale, topY + 2 * scale, 2.5 * scale, 10 * scale);
        ctx.fillRect(leftX + 11 * scale, topY + 3 * scale, 2.2 * scale, 9 * scale);
        // Main airfoil blade
        ctx.beginPath();
        ctx.moveTo(leftX - 3 * scale, topY + 0.5 * scale);
        ctx.lineTo(leftX + 17 * scale, topY + 3.2 * scale);
        ctx.lineTo(leftX + 16 * scale, topY + 6.5 * scale);
        ctx.lineTo(leftX - 2 * scale, topY + 4.5 * scale);
        ctx.closePath();
        ctx.fill();
        // Painted endplate
        ctx.fillStyle = car.bodyTop;
        ctx.fillRect(leftX - 3 * scale, topY, 3.2 * scale, 6.2 * scale);
      } else {
        // Subtle sporty ducktail lip spoiler
        ctx.fillStyle = car.bodyDark;
        ctx.beginPath();
        ctx.moveTo(leftX + 1 * scale, topY + 10 * scale);
        ctx.lineTo(leftX + 13 * scale, topY + 11 * scale);
        ctx.lineTo(leftX + 9 * scale, topY + 14 * scale);
        ctx.closePath();
        ctx.fill();
      }

      // 6. Sculpted Aerodynamic GT Supercar Chassis (Bezier Silhouette)
      const bodyGrad = ctx.createLinearGradient(0, topY, 0, topY + carH);
      bodyGrad.addColorStop(0, car.bodyTop);
      bodyGrad.addColorStop(0.52, car.bodyMid);
      bodyGrad.addColorStop(1, car.bodyDark);

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      // Start at lower rear diffuser
      ctx.moveTo(leftX + 2 * scale, topY + carH * 0.80);
      // Rear bumper up to decklid
      ctx.lineTo(leftX + 1 * scale, topY + carH * 0.42);
      ctx.quadraticCurveTo(leftX + 3 * scale, topY + carH * 0.28, leftX + 14 * scale, topY + carH * 0.27);
      // Fastback rear roofline
      ctx.bezierCurveTo(
        leftX + 24 * scale, topY + carH * 0.02,
        leftX + 44 * scale, topY - carH * 0.02,
        leftX + 57 * scale, topY + carH * 0.05
      );
      // Raked windshield down to hood
      ctx.lineTo(leftX + 75 * scale, topY + carH * 0.30);
      // Sleek low supercar hood & nose
      ctx.bezierCurveTo(
        leftX + 91 * scale, topY + carH * 0.33,
        rightX - 1 * scale, topY + carH * 0.45,
        rightX, topY + carH * 0.66
      );
      // Front chin splitter
      ctx.lineTo(rightX - 2 * scale, topY + carH * 0.83);
      ctx.lineTo(leftX + 4 * scale, topY + carH * 0.84);
      ctx.closePath();
      ctx.fill();

      // Carbon fiber lower side skirt, rear diffuser & front splitter
      ctx.fillStyle = '#171B21';
      ctx.fillRect(leftX + 2 * scale, topY + carH * 0.77, carW - 3 * scale, 3.6 * scale);

      // Specular clear-coat metallic highlight along upper shoulder line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      ctx.moveTo(leftX + 14 * scale, topY + carH * 0.31);
      ctx.bezierCurveTo(
        leftX + 42 * scale, topY + carH * 0.32,
        leftX + 74 * scale, topY + carH * 0.35,
        rightX - 6 * scale, topY + carH * 0.49
      );
      ctx.stroke();

      // Side aero air intake duct behind door
      ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
      ctx.beginPath();
      ctx.moveTo(leftX + 35 * scale, topY + carH * 0.46);
      ctx.lineTo(leftX + 46 * scale, topY + carH * 0.44);
      ctx.lineTo(leftX + 43 * scale, topY + carH * 0.70);
      ctx.lineTo(leftX + 32 * scale, topY + carH * 0.68);
      ctx.closePath();
      ctx.fill();

      // Sharp yellow-gold racing flame decals on Player's Crimson GT Car!
      if (car.hasFlames) {
        const flGrad = ctx.createLinearGradient(rightX - 12 * scale, 0, leftX + 24 * scale, 0);
        flGrad.addColorStop(0, '#FFF176');
        flGrad.addColorStop(0.45, '#FFD54F');
        flGrad.addColorStop(1, '#FF8F00');
        ctx.fillStyle = flGrad;
        ctx.beginPath();
        ctx.moveTo(rightX - 12 * scale, topY + carH * 0.54);
        ctx.quadraticCurveTo(leftX + 74 * scale, topY + carH * 0.40, leftX + 52 * scale, topY + carH * 0.46);
        ctx.lineTo(leftX + 61 * scale, topY + carH * 0.54);
        ctx.quadraticCurveTo(leftX + 46 * scale, topY + carH * 0.51, leftX + 33 * scale, topY + carH * 0.60);
        ctx.lineTo(leftX + 49 * scale, topY + carH * 0.64);
        ctx.quadraticCurveTo(leftX + 66 * scale, topY + carH * 0.68, rightX - 14 * scale, topY + carH * 0.66);
        ctx.closePath();
        ctx.fill();
      } else {
        // Sleek racing pin-stripe accent for opponent cars
        ctx.fillStyle = car.accent;
        ctx.globalAlpha = isGhost ? 0.5 : 0.65;
        ctx.fillRect(leftX + 16 * scale, topY + carH * 0.56, carW * 0.62, 1.8 * scale);
        ctx.globalAlpha = isGhost ? 0.52 : 1;
      }

      // 7. Tinted Aerodynamic Cockpit Canopy & Pillars
      const glassGrad = ctx.createLinearGradient(0, topY, 0, topY + carH * 0.36);
      glassGrad.addColorStop(0, '#37485E');
      glassGrad.addColorStop(0.55, '#192330');
      glassGrad.addColorStop(1, '#0F1620');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.moveTo(leftX + 27 * scale, topY + carH * 0.31);
      ctx.bezierCurveTo(
        leftX + 34 * scale, topY + carH * 0.08,
        leftX + 48 * scale, topY + carH * 0.06,
        leftX + 57 * scale, topY + carH * 0.10
      );
      ctx.lineTo(leftX + 72 * scale, topY + carH * 0.33);
      ctx.closePath();
      ctx.fill();

      // B-pillar divider & crisp window highlight
      ctx.strokeStyle = car.bodyDark;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(leftX + 47 * scale, topY + carH * 0.09);
      ctx.lineTo(leftX + 45 * scale, topY + carH * 0.32);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 1.1 * scale;
      ctx.beginPath();
      ctx.moveTo(leftX + 35 * scale, topY + carH * 0.14);
      ctx.lineTo(leftX + 56 * scale, topY + carH * 0.13);
      ctx.stroke();

      // 8. LED Headlight & Ruby Taillight
      // Front LED headlight
      ctx.fillStyle = '#FFFCE6';
      ctx.beginPath();
      ctx.ellipse(rightX - 5 * scale, topY + carH * 0.56, 4.2 * scale, 2.2 * scale, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Rear LED taillight + soft red glow
      ctx.fillStyle = '#FF2A3B';
      ctx.fillRect(leftX + 1 * scale, topY + carH * 0.45, 3.6 * scale, 5.2 * scale);
      ctx.fillStyle = 'rgba(255, 38, 56, 0.38)';
      ctx.beginPath();
      ctx.arc(leftX + 1 * scale, topY + carH * 0.52, 7.5 * scale, 0, Math.PI * 2);
      ctx.fill();

      // 9. Recessed Wheel Wells & Spinning 5-Spoke Alloy Wheels
      this._drawWheel(ctx, rearWheelX, wheelY, wheelR, car.wheelAngle || 0, car.caliper);
      this._drawWheel(ctx, frontWheelX, wheelY, wheelR, car.wheelAngle || 0, car.caliper);

      ctx.restore();

      // 10. Nitro Type Tag / Position Badge to the LEFT of the car
      this._drawCarTag(ctx, car, leftX - 10 * scale, cy + 2, scale, state);

      // 11. Compact Nitro Charge Mini-Bar right beneath/near player car when charging
      if (isPlayer && (state.nitroStreak > 0 || state.nitroActive)) {
        const barW = 46 * scale;
        const barH = 4.5 * scale;
        const bx = cx - barW * 0.5;
        const by = topY - 8 * scale;
        const pct = state.nitroActive
          ? Math.max(0, state.nitroTimer / state.nitroDuration)
          : Math.min(1, state.nitroStreak / state.nitroThreshold);

        ctx.save();
        ctx.fillStyle = 'rgba(18, 22, 34, 0.85)';
        this._roundRect(ctx, bx - 1, by - 1, barW + 2, barH + 2, 3);
        ctx.fill();

        const ng = ctx.createLinearGradient(bx, 0, bx + barW, 0);
        ng.addColorStop(0, '#FF8A00');
        ng.addColorStop(1, '#FFD54F');
        ctx.fillStyle = ng;
        if (pct > 0.02) {
          this._roundRect(ctx, bx, by, barW * pct, barH, 2.5);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawWheel(ctx, wx, wy, r, angle, caliperColor) {
      // Dark recessed wheel arch
      ctx.fillStyle = '#0D1014';
      ctx.beginPath();
      ctx.arc(wx, wy, r + 2.2, Math.PI, 0);
      ctx.fill();

      // Rubber tire
      ctx.fillStyle = '#1B1F24';
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle sidewall ring
      ctx.strokeStyle = '#333A42';
      ctx.lineWidth = Math.max(1, r * 0.14);
      ctx.beginPath();
      ctx.arc(wx, wy, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      // Inner brake rotor & glowing brake caliper
      ctx.fillStyle = '#535C68';
      ctx.beginPath();
      ctx.arc(wx, wy, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = caliperColor || '#E53935';
      ctx.beginPath();
      ctx.arc(wx, wy, r * 0.55, -0.5, 0.6);
      ctx.lineTo(wx, wy);
      ctx.closePath();
      ctx.fill();

      // Metallic 5-spoke rotating alloy rim
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(angle);
      ctx.strokeStyle = '#D9E1EA';
      ctx.lineWidth = Math.max(1.2, r * 0.17);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66);
        ctx.stroke();
      }
      // Alloy outer lip
      ctx.strokeStyle = '#B8C4D0';
      ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      // Center hub cap
      ctx.fillStyle = '#F2F5F8';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawCarTag(ctx, car, rightEdgeX, cy, scale, state) {
      const isPlayer = car.id === 'player';
      const isGhost = !!car.isGhost;
      const fontSize = Math.max(9.5, Math.round(12 * scale));

      let label = car.name;
      if (isPlayer) {
        const pName = car.name || 'You';
        label = state.phase === 'ready' ? pName : `#${state.playerRank} ${pName}`;
      }

      ctx.save();
      ctx.font = `700 ${fontSize}px "Lexend Deca", sans-serif`;
      const tw = ctx.measureText(label).width;
      const arrowW = isPlayer ? 8 * scale : 0;
      const padX = isPlayer ? 9 * scale : 8 * scale;
      const pillW = tw + padX * 2 + arrowW;
      const pillH = Math.max(17, 21 * scale);
      const px = rightEdgeX - pillW;
      const py = cy - pillH * 0.5;

      if (px + pillW < 4) {
        ctx.restore();
        return;
      }

      if (isPlayer) {
        // Green arrow-shaped badge pointing at the car
        const r = 5;
        ctx.fillStyle = '#3DB54A';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(px + r, py);
        ctx.lineTo(px + pillW - arrowW, py);
        ctx.lineTo(px + pillW, py + pillH * 0.5);
        ctx.lineTo(px + pillW - arrowW, py + pillH);
        ctx.lineTo(px + r, py + pillH);
        ctx.quadraticCurveTo(px, py + pillH, px, py + pillH - r);
        ctx.lineTo(px, py + r);
        ctx.quadraticCurveTo(px, py, px + r, py);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = isGhost ? 'rgba(0, 96, 100, 0.85)' : 'rgba(14, 18, 20, 0.78)';
        this._roundRect(ctx, px, py, pillW, pillH, 6);
        ctx.fill();
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px + (pillW - arrowW) * 0.5, py + pillH * 0.52);
      ctx.restore();
    }

    _drawNitroSpeedLines(ctx, W, roadTop, roadH) {
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const y = roadTop + ((i * 37 + this.time * 120) % roadH);
        const len = 70 + ((i * 53) % 110);
        const x = W - (((this.time * 1600 + i * 217) % (W + 240)) - 120);
        const g = ctx.createLinearGradient(x, y, x - len, y);
        g.addColorStop(0, 'rgba(255, 213, 79, 0.45)');
        g.addColorStop(1, 'rgba(255, 138, 0, 0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - len, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawRain(ctx, W, H, dt, playerSpeed) {
      // Thin, near-vertical beige streaks, only above the road (like the video)
      ctx.save();
      const windSkew = 0.04;
      ctx.lineCap = 'round';

      for (const drop of this.rain) {
        drop.y += drop.speed * dt * 1.2;
        drop.x -= drop.speed * dt * windSkew * 0.85;
        if (drop.y > 1.05) {
          drop.y = -0.05;
          drop.x = Math.random() * 1.1;
        }
        if (drop.x < -0.05) {
          drop.x += 1.1;
        }
        const x1 = drop.x * W;
        const y1 = drop.y * H;
        const x2 = x1 - drop.len * windSkew;
        const y2 = y1 + drop.len;

        ctx.strokeStyle = `rgba(226, 210, 184, ${Math.min(0.6, drop.opacity * 1.7)})`;
        ctx.lineWidth = 1 + drop.width * 0.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    /**
     * Embedded bottom-left Nitro Type Instrument Pod:
     * - Automotive circular analog speedometer (#1C2340 dial, white ticks, red needle #E53935)
     * - Compact racing starting-tree light pod right beside/integrated on ready & GO launch
     */
    _drawInstrumentPod(ctx, W, H, state, dt) {
      // Smoothly damp needle movement
      const targetWpm = Math.max(0, Math.min(140, state.liveWpm || 0));
      this.displayNeedleWpm += (targetWpm - this.displayNeedleWpm) * Math.min(1, dt * 10);

      const compact = W < 520 || H < 210;
      const radius = compact ? Math.max(20, Math.min(30, H * 0.12)) : Math.max(34, Math.min(50, H * 0.15));
      const pad = compact ? 10 : 14;
      const cx = pad + radius + 4;
      const cy = H - pad - radius - 2;

      ctx.save();

      // Fade the instrument pod when any car (or its name tag) passes underneath it
      const podX1 = cx + radius + (compact ? 70 : 110);
      const podY0 = cy - radius - 6;
      const covered = (this._carRects || []).some(r => r.x1 > 0 && r.x0 < podX1 && r.y1 > podY0);
      this._podAlpha = this._podAlpha == null ? 1 : this._podAlpha;
      this._podAlpha += ((covered ? 0.28 : 1) - this._podAlpha) * Math.min(1, dt * 8);
      ctx.globalAlpha = this._podAlpha;

      // Subtle dark instrument mounting recess shadow
      ctx.fillStyle = 'rgba(12, 16, 28, 0.55)';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, radius + 6, 0, Math.PI * 2);
      ctx.fill();

      // Outer brushed-chrome metallic bezel
      const bezelGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      bezelGrad.addColorStop(0, '#D8E0E8');
      bezelGrad.addColorStop(0.35, '#768394');
      bezelGrad.addColorStop(0.65, '#333C4B');
      bezelGrad.addColorStop(1, '#B8C4D0');
      ctx.fillStyle = bezelGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Speedometer dial background (#1C2340)
      const dialGrad = ctx.createRadialGradient(cx, cy - radius * 0.25, 4, cx, cy, radius);
      dialGrad.addColorStop(0, '#253059');
      dialGrad.addColorStop(1, '#1C2340');
      ctx.fillStyle = dialGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Sweep angles: 135 deg (0 WPM) to 405 deg (140 WPM) = 270 deg sweep
      const startAng = (135 * Math.PI) / 180;
      const totalSweep = (270 * Math.PI) / 180;
      const maxWpm = 140;

      // Outer Nitro charge arc along rim (#FF8A00 -> #FFD54F)
      const nitroPct = state.nitroActive
        ? Math.max(0, state.nitroTimer / state.nitroDuration)
        : Math.min(1, (state.nitroStreak || 0) / (state.nitroThreshold || 12));
      if (nitroPct > 0.01) {
        ctx.strokeStyle = state.nitroActive ? '#FFD54F' : '#FF8A00';
        ctx.lineWidth = compact ? 2.5 : 3.2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 2.2, startAng, startAng + totalSweep * nitroPct);
        ctx.stroke();
      }

      // Redline zone arc (100 - 140 WPM)
      ctx.strokeStyle = 'rgba(229, 57, 53, 0.85)';
      ctx.lineWidth = compact ? 3 : 4;
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        radius - 7,
        startAng + (100 / maxWpm) * totalSweep,
        startAng + totalSweep
      );
      ctx.stroke();

      // Crisp white ticks (#FFFFFF) & numeric labels
      const majorCount = 7; // 0, 20, 40, 60, 80, 100, 120, 140
      const minorPerMajor = 2;
      const totalTicks = majorCount * minorPerMajor;

      for (let i = 0; i <= totalTicks; i++) {
        const frac = i / totalTicks;
        const ang = startAng + frac * totalSweep;
        const isMajor = i % minorPerMajor === 0;
        const innerR = radius - (isMajor ? (compact ? 10 : 13) : (compact ? 7 : 9));
        const outerR = radius - 4;

        ctx.strokeStyle = frac >= 100 / maxWpm ? '#FF6E6B' : '#FFFFFF';
        ctx.lineWidth = isMajor ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
        ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
        ctx.stroke();

        if (isMajor && !compact) {
          const val = Math.round(frac * maxWpm);
          const lblR = radius - 20;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          ctx.font = `600 ${Math.max(7.5, radius * 0.165)}px "Lexend Deca", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(val), cx + Math.cos(ang) * lblR, cy + Math.sin(ang) * lblR);
        }
      }

      // Digital WPM cutout inside lower dial
      const boxW = radius * 0.92;
      const boxH = radius * 0.42;
      ctx.fillStyle = 'rgba(11, 15, 28, 0.88)';
      this._roundRect(ctx, cx - boxW * 0.5, cy + radius * 0.28, boxW, boxH, 4);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.max(10, radius * 0.28)}px "Roboto Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.round(state.liveWpm || 0)), cx, cy + radius * 0.49);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.font = `700 ${Math.max(6.5, radius * 0.145)}px "Lexend Deca", sans-serif`;
      ctx.fillText('WPM', cx, cy + radius * 0.82);

      // Glowing red needle (#E53935)
      const needleFrac = Math.min(1, this.displayNeedleWpm / maxWpm);
      const needleAng = startAng + needleFrac * totalSweep;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(needleAng);
      ctx.shadowColor = 'rgba(229, 57, 53, 0.75)';
      ctx.shadowBlur = 7;
      ctx.fillStyle = '#E53935';
      ctx.beginPath();
      ctx.moveTo(-6, -2.2);
      ctx.lineTo(radius - 9, -0.7);
      ctx.lineTo(radius - 9, 0.7);
      ctx.lineTo(-6, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Chrome needle center cap
      ctx.fillStyle = '#E0E6ED';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(3.5, radius * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1C2340';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.5, radius * 0.05), 0, Math.PI * 2);
      ctx.fill();

      // Racing Starting-Tree Signal Light Pod (shown while waiting on grid + 1.1s after GO!)
      const showPod = state.phase === 'ready' || (state.phase === 'racing' && state.goFlashTimer > 0);
      if (showPod) {
        const podAlpha = state.phase === 'ready'
          ? 1
          : Math.max(0, Math.min(1, state.goFlashTimer / 0.55));
        ctx.globalAlpha = podAlpha * this._podAlpha;

        const podW = compact ? 74 : 96;
        const podH = compact ? 34 : 42;
        const podX = cx + radius + 12;
        const podY = cy + radius - podH;

        // Metallic housing
        ctx.fillStyle = '#1C2340';
        ctx.strokeStyle = state.phase === 'racing' ? '#3DB54A' : 'rgba(226, 183, 20, 0.7)';
        ctx.lineWidth = 1.6;
        this._roundRect(ctx, podX, podY, podW, podH, 8);
        ctx.fill();
        ctx.stroke();

        // 3 signal lights
        const lightR = compact ? 4.8 : 6;
        const lightY = podY + podH * 0.36;
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 5);

        for (let i = 0; i < 3; i++) {
          const lx = podX + podW * (0.24 + i * 0.26);
          ctx.beginPath();
          ctx.arc(lx, lightY, lightR, 0, Math.PI * 2);
          if (state.phase === 'racing') {
            ctx.fillStyle = '#3DB54A';
            ctx.shadowColor = '#3DB54A';
            ctx.shadowBlur = 10;
          } else {
            ctx.fillStyle = i < 2 ? `rgba(229, 57, 53, ${0.45 + pulse * 0.5})` : `rgba(226, 183, 20, ${0.5 + pulse * 0.5})`;
            ctx.shadowColor = i < 2 ? '#E53935' : '#E2B714';
            ctx.shadowBlur = 8;
          }
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // Crisp status text under lights
        ctx.fillStyle = state.phase === 'racing' ? '#69F0AE' : '#FFD54F';
        ctx.font = `800 ${compact ? 8 : 9.5}px "Lexend Deca", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          state.phase === 'racing' ? 'GO! GO! GO!' : (state.roomWaiting ? 'GET READY' : 'TYPE TO START'),
          podX + podW * 0.5,
          podY + podH * 0.78
        );
      }

      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }
  }

  /**
   * Compact SVG side-profile supercar icon for Race Results standings rows.
   */
  function createMiniCarSvg(car) {
    const body = car.bodyMid || '#C91C22';
    const top = car.bodyTop || '#F03A3A';
    const flame = car.hasFlames
      ? '<path d="M29 12 L21 10 L23 12 L16 13 L28 14 Z" fill="#FFD54F"/>'
      : '';
    return `
      <svg viewBox="0 0 46 20" width="42" height="18" aria-hidden="true">
        <path d="M3 14 L3 10 Q4 8 9 8 C13 4 21 3 26 5 L33 9 C39 9.5 43 11 43 14 Z" fill="${body}" stroke="${top}" stroke-width="0.7"/>
        <path d="M13 8.5 C16 5 21 4.8 25 5.6 L30 8.8 Z" fill="#1B2635"/>
        ${flame}
        <circle cx="11" cy="14.5" r="3.4" fill="#1C1F24" stroke="#CBD5E1" stroke-width="1"/>
        <circle cx="34" cy="14.5" r="3.4" fill="#1C1F24" stroke="#CBD5E1" stroke-width="1"/>
      </svg>
    `;
  }

  TCR.CAR_MODELS = CAR_MODELS;
  TCR.GHOST_MODEL = GHOST_MODEL;
  TCR.RaceRenderer = RaceRenderer;
  TCR.createMiniCarSvg = createMiniCarSvg;
})(window);
