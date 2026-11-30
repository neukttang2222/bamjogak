(() => {
  'use strict';

  const bgCanvas = document.getElementById('bg-sky-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  const dustCanvas = document.getElementById('stardust-canvas');
  const dustCtx = dustCanvas.getContext('2d');

  const composerCard = document.getElementById('composer-card');
  const textarea = document.getElementById('thought-input');
  const sendBtn = document.getElementById('send-btn');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const STARDUST_COLORS = [
    [255, 255, 255], // pure white starlight
    [219, 234, 254], // pale ice blue
    [254, 243, 199], // warm soft gold
    [221, 214, 254], // gentle lavender
    [186, 230, 253], // cosmic cyan
  ];

  let viewportWidth = window.innerWidth;
  let viewportHeight = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let ambientStars = [];
  let sessionStars = [];
  let shootingStars = [];
  let stardustParticles = [];
  let releaseGlows = [];

  let isReleasing = false;
  let nextShootingStarAt = performance.now() + 9000 + Math.random() * 10000;
  let lastFrameTime = performance.now();

  /* --------------------------------------------------------------------------
   * Canvas Sizing & Ambient Night Sky
   * -------------------------------------------------------------------------- */
  function resizeCanvases() {
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    [bgCanvas, dustCanvas].forEach((canvas) => {
      canvas.width = Math.floor(viewportWidth * dpr);
      canvas.height = Math.floor(viewportHeight * dpr);
      canvas.style.width = `${viewportWidth}px`;
      canvas.style.height = `${viewportHeight}px`;
    });

    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dustCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initAmbientStars();
  }

  function initAmbientStars() {
    const area = viewportWidth * viewportHeight;
    const count = Math.max(85, Math.min(165, Math.round(area / 9500)));

    ambientStars = Array.from({ length: count }, () => {
      const isHeroStar = Math.random() < 0.14;
      const color = STARDUST_COLORS[Math.floor(Math.random() * STARDUST_COLORS.length)];
      return {
        x: Math.random() * viewportWidth,
        y: Math.random() * viewportHeight,
        radius: isHeroStar ? 1.15 + Math.random() * 0.95 : 0.45 + Math.random() * 0.85,
        baseAlpha: isHeroStar ? 0.55 + Math.random() * 0.35 : 0.18 + Math.random() * 0.42,
        twinkleSpeed: 0.4 + Math.random() * 1.4,
        twinklePhase: Math.random() * Math.PI * 2,
        driftY: -(0.008 + Math.random() * 0.02),
        color,
        glow: isHeroStar,
      };
    });
  }

  function pickSessionStarPosition() {
    const marginX = Math.max(24, viewportWidth * 0.06);
    const marginY = Math.max(24, viewportHeight * 0.06);
    const cardRect = composerCard.getBoundingClientRect();
    const cardPad = 28;
    const minStarDist = 26;

    const preferUpperSky = Math.random() < 0.6 && cardRect.top - cardPad > marginY + 24;

    let bestX = marginX + Math.random() * Math.max(1, viewportWidth - marginX * 2);
    let bestY = marginY + Math.random() * Math.max(1, Math.max(40, cardRect.top - cardPad - marginY));

    for (let attempt = 0; attempt < 40; attempt++) {
      const x = marginX + Math.random() * Math.max(1, viewportWidth - marginX * 2);
      const y = preferUpperSky && attempt < 24
        ? marginY + Math.random() * Math.max(1, cardRect.top - cardPad - marginY)
        : marginY + Math.random() * Math.max(1, viewportHeight - marginY * 2);

      const insideCard =
        x >= cardRect.left - cardPad &&
        x <= cardRect.right + cardPad &&
        y >= cardRect.top - cardPad &&
        y <= cardRect.bottom + cardPad;

      if (insideCard) continue;

      let tooClose = false;
      for (let i = 0; i < sessionStars.length; i++) {
        const sx = sessionStars[i].nx * viewportWidth;
        const sy = sessionStars[i].ny * viewportHeight;
        if (Math.hypot(x - sx, y - sy) < minStarDist) {
          tooClose = true;
          break;
        }
      }

      if (!tooClose) {
        bestX = x;
        bestY = y;
        break;
      }

      bestX = x;
      bestY = y;
    }

    return {
      nx: bestX / Math.max(1, viewportWidth),
      ny: bestY / Math.max(1, viewportHeight),
    };
  }

  function addSessionStar(delaySeconds = 0.85) {
    const { nx, ny } = pickSessionStarPosition();
    const palette = [
      [255, 255, 255], // pure white starlight
      [254, 243, 199], // warm pale gold
      [219, 234, 254], // celestial ice blue
      [221, 214, 254], // soft lavender
    ];
    const color = palette[Math.floor(Math.random() * palette.length)];

    sessionStars.push({
      nx,
      ny,
      radius: 1.55 + Math.random() * 0.7,
      baseAlpha: 0.78 + Math.random() * 0.2,
      twinkleSpeed: 0.9 + Math.random() * 1.1,
      twinklePhase: Math.random() * Math.PI * 2,
      color,
      age: -delaySeconds,
      birthDuration: 1.45,
    });
  }

  function drawStarCross(ctx, x, y, armLength, color, alpha) {
    const [r, g, b] = color;

    const hGrad = ctx.createLinearGradient(x - armLength, y, x + armLength, y);
    hGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    hGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
    hGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.strokeStyle = hGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - armLength, y);
    ctx.lineTo(x + armLength, y);
    ctx.stroke();

    const vGrad = ctx.createLinearGradient(x, y - armLength, x, y + armLength);
    vGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    vGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
    vGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.strokeStyle = vGrad;
    ctx.beginPath();
    ctx.moveTo(x, y - armLength);
    ctx.lineTo(x, y + armLength);
    ctx.stroke();
  }

  function drawSessionStars(t, dt, animateMotion) {
    for (let i = 0; i < sessionStars.length; i++) {
      const s = sessionStars[i];
      s.age += dt;
      if (s.age < 0) continue;

      const x = s.nx * viewportWidth;
      const y = s.ny * viewportHeight;
      const [r, g, b] = s.color;

      const birthProgress = Math.min(1, s.age / s.birthDuration);
      const easeIn = 1 - Math.pow(1 - birthProgress, 3);
      const birthFlare = animateMotion ? Math.sin(birthProgress * Math.PI) : 0;

      const twinkle = animateMotion
        ? 0.76 + 0.24 * Math.sin(t * s.twinkleSpeed + s.twinklePhase)
        : 1;
      const alpha = Math.min(1, s.baseAlpha * easeIn * twinkle + birthFlare * 0.25);

      // Soft celestial glow halo (briefly blooms wider as the star is born)
      const haloRadius = s.radius * (5.2 + birthFlare * 6.5);
      const grad = bgCtx.createRadialGradient(x, y, 0, x, y, haloRadius);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(alpha * (0.48 + birthFlare * 0.25)).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.16).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      bgCtx.fillStyle = grad;
      bgCtx.beginPath();
      bgCtx.arc(x, y, haloRadius, 0, Math.PI * 2);
      bgCtx.fill();

      // Delicate 4-point starlight cross gleam
      const armLength = s.radius * (3.6 + birthFlare * 5.2);
      drawStarCross(bgCtx, x, y, armLength, s.color, alpha * (0.42 + birthFlare * 0.45));

      // Crisp luminous star core
      const coreRadius = s.radius * (0.65 + easeIn * 0.35 + birthFlare * 0.35);
      bgCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      bgCtx.beginPath();
      bgCtx.arc(x, y, coreRadius, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }

  function spawnShootingStar() {
    const startX = viewportWidth * (0.15 + Math.random() * 0.65);
    const startY = viewportHeight * (0.04 + Math.random() * 0.28);
    const angle = Math.PI * (0.16 + Math.random() * 0.12);
    const speed = 340 + Math.random() * 180;

    shootingStars.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length: 65 + Math.random() * 55,
      age: 0,
      duration: 0.75 + Math.random() * 0.45,
    });
  }

  function drawBackgroundSky(now, dt) {
    bgCtx.clearRect(0, 0, viewportWidth, viewportHeight);

    const t = now * 0.001;
    const animateMotion = !prefersReducedMotion.matches;

    for (let i = 0; i < ambientStars.length; i++) {
      const s = ambientStars[i];

      if (animateMotion) {
        s.y += s.driftY * dt * 60;
        if (s.y < -4) {
          s.y = viewportHeight + 4;
          s.x = Math.random() * viewportWidth;
        }
      }

      const twinkle = animateMotion
        ? 0.62 + 0.38 * Math.sin(t * s.twinkleSpeed + s.twinklePhase)
        : 1;
      const alpha = s.baseAlpha * twinkle;
      const [r, g, b] = s.color;

      if (s.glow) {
        const glowRadius = s.radius * 4.5;
        const grad = bgCtx.createRadialGradient(s.x, s.y, 0, s.x, s.y, glowRadius);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        bgCtx.fillStyle = grad;
        bgCtx.beginPath();
        bgCtx.arc(s.x, s.y, glowRadius, 0, Math.PI * 2);
        bgCtx.fill();
      }

      bgCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      bgCtx.beginPath();
      bgCtx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      bgCtx.fill();
    }

    drawSessionStars(t, dt, animateMotion);

    if (animateMotion && now >= nextShootingStarAt && shootingStars.length < 1) {
      spawnShootingStar();
      nextShootingStarAt = now + 13000 + Math.random() * 14000;
    }

    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const st = shootingStars[i];
      st.age += dt;
      if (st.age >= st.duration) {
        shootingStars.splice(i, 1);
        continue;
      }

      st.x += st.vx * dt;
      st.y += st.vy * dt;

      const progress = st.age / st.duration;
      const alpha = Math.sin(progress * Math.PI) * 0.55;
      const norm = Math.hypot(st.vx, st.vy) || 1;
      const tailX = st.x - (st.vx / norm) * st.length;
      const tailY = st.y - (st.vy / norm) * st.length;

      const grad = bgCtx.createLinearGradient(st.x, st.y, tailX, tailY);
      grad.addColorStop(0, `rgba(235, 245, 255, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(219, 234, 254, 0)');

      bgCtx.strokeStyle = grad;
      bgCtx.lineWidth = 1.25;
      bgCtx.lineCap = 'round';
      bgCtx.beginPath();
      bgCtx.moveTo(st.x, st.y);
      bgCtx.lineTo(tailX, tailY);
      bgCtx.stroke();
    }
  }

  /* --------------------------------------------------------------------------
   * Text-to-Stardust Pixel Sampling
   * -------------------------------------------------------------------------- */
  function wrapTextLines(ctx, text, maxWidth) {
    const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
    const lines = [];

    for (const paragraph of paragraphs) {
      if (paragraph === '') {
        lines.push('');
        continue;
      }

      let currentLine = '';
      for (const ch of paragraph) {
        const candidate = currentLine + ch;
        if (currentLine.length > 0 && ctx.measureText(candidate).width > maxWidth) {
          lines.push(currentLine);
          currentLine = ch === ' ' ? '' : ch;
        } else {
          currentLine = candidate;
        }
      }
      lines.push(currentLine);
    }

    return lines;
  }

  function spawnStardustFromTextarea(text) {
    const rect = textarea.getBoundingClientRect();
    const style = window.getComputedStyle(textarea);

    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));

    const padTop = parseFloat(style.paddingTop) || 0;
    const padLeft = parseFloat(style.paddingLeft) || 0;
    const padRight = parseFloat(style.paddingRight) || 0;
    const fontSize = parseFloat(style.fontSize) || 17;
    const rawLineHeight = parseFloat(style.lineHeight);
    const lineHeight = Number.isFinite(rawLineHeight) ? rawLineHeight : fontSize * 1.8;

    const offCanvas = document.createElement('canvas');
    offCanvas.width = width;
    offCanvas.height = height;
    const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

    offCtx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
    offCtx.fillStyle = '#ffffff';
    offCtx.textBaseline = 'top';

    const maxTextWidth = Math.max(40, textarea.clientWidth - padLeft - padRight);
    const lines = wrapTextLines(offCtx, text, maxTextWidth);
    const scrollTop = textarea.scrollTop;
    const verticalOffset = (lineHeight - fontSize) * 0.42;

    for (let i = 0; i < lines.length; i++) {
      const y = padTop + i * lineHeight - scrollTop + verticalOffset;
      if (y + lineHeight < 0 || y > height) continue;
      if (lines[i].length > 0) {
        offCtx.fillText(lines[i], padLeft, y);
      }
    }

    const imageData = offCtx.getImageData(0, 0, width, height).data;

    // Collect opaque glyph pixels with stride 2 for accurate letter fidelity
    const rawPoints = [];
    const stride = text.length > 180 ? 3 : 2;

    for (let y = 0; y < height; y += stride) {
      const rowOffset = y * width * 4;
      for (let x = 0; x < width; x += stride) {
        const alpha = imageData[rowOffset + x * 4 + 3];
        if (alpha > 45) {
          rawPoints.push({ x, y });
        }
      }
    }

    // Fallback if all text was scrolled out of view or punctuation was tiny
    if (rawPoints.length === 0) {
      const fallbackCount = 120;
      for (let i = 0; i < fallbackCount; i++) {
        rawPoints.push({
          x: padLeft + Math.random() * Math.min(maxTextWidth, 260),
          y: padTop + Math.random() * Math.min(height * 0.5, 90),
        });
      }
    }

    // Cap particle count smoothly for 60fps across desktop & mobile
    const maxParticles = viewportWidth < 600 ? 1100 : 1900;
    let selectedPoints = rawPoints;

    if (rawPoints.length > maxParticles) {
      selectedPoints = [];
      const pickRatio = maxParticles / rawPoints.length;
      for (let i = 0; i < rawPoints.length; i++) {
        if (Math.random() < pickRatio) {
          selectedPoints.push(rawPoints[i]);
        }
      }
    }

    // Compute bounds of sampled text for gentle staggered dissolve and cosmic glow
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    for (let i = 0; i < selectedPoints.length; i++) {
      const p = selectedPoints[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);

    // Subtle rising cosmic nebula bloom behind the dissolving words
    releaseGlows.push({
      x: rect.left + (minX + maxX) * 0.5,
      y: rect.top + (minY + maxY) * 0.5,
      radius: Math.max(90, Math.min(260, Math.hypot(spanX, spanY) * 0.55)),
      age: 0,
      duration: 1.9,
    });

    // Add extra fine stardust aura around very short messages so they still feel luminous
    const extraSparkles = selectedPoints.length < 180 ? Math.min(90, 180 - selectedPoints.length) : 0;
    for (let i = 0; i < extraSparkles; i++) {
      const base = selectedPoints[i % selectedPoints.length];
      selectedPoints.push({
        x: base.x + (Math.random() - 0.5) * 18,
        y: base.y + (Math.random() - 0.5) * 14,
      });
    }

    let longestParticleLifetime = 0;

    for (let i = 0; i < selectedPoints.length; i++) {
      const p = selectedPoints[i];
      const normX = (p.x - minX) / spanX;
      const normY = (p.y - minY) / spanY;

      // Gentle diagonal night breeze: top-left loosens slightly first, lifting upward & drifting right
      const delay = normY * 0.32 + normX * 0.16 + Math.random() * 0.2;
      const duration = 1.65 + Math.random() * 1.15;
      const isSparkle = Math.random() < 0.16;
      const color = STARDUST_COLORS[Math.floor(Math.random() * STARDUST_COLORS.length)];

      const particle = {
        x: rect.left + p.x + (Math.random() - 0.5) * 1.4,
        y: rect.top + p.y + (Math.random() - 0.5) * 1.4,
        vx: 14 + (Math.random() - 0.28) * 52,
        vy: -(38 + Math.random() * 96),
        ay: -(24 + Math.random() * 34),
        drag: 0.985 + Math.random() * 0.01,
        swirlFreq: 1.5 + Math.random() * 2.4,
        swirlAmp: 12 + Math.random() * 26,
        swirlPhase: Math.random() * Math.PI * 2,
        size: isSparkle ? 1.8 + Math.random() * 1.2 : 0.85 + Math.random() * 1.25,
        color,
        isSparkle,
        twinkleFreq: 5 + Math.random() * 9,
        twinklePhase: Math.random() * Math.PI * 2,
        age: -delay,
        duration,
      };

      stardustParticles.push(particle);
      longestParticleLifetime = Math.max(longestParticleLifetime, delay + duration);
    }

    return longestParticleLifetime;
  }

  function drawStardustLayer(dt) {
    dustCtx.clearRect(0, 0, viewportWidth, viewportHeight);

    // Draw subtle release glow blooms
    for (let i = releaseGlows.length - 1; i >= 0; i--) {
      const glow = releaseGlows[i];
      glow.age += dt;
      if (glow.age >= glow.duration) {
        releaseGlows.splice(i, 1);
        continue;
      }

      const progress = glow.age / glow.duration;
      const alpha = Math.sin(progress * Math.PI) * 0.12;
      const currentY = glow.y - progress * 55;
      const currentRadius = glow.radius * (0.85 + progress * 0.65);

      const grad = dustCtx.createRadialGradient(
        glow.x,
        currentY,
        0,
        glow.x,
        currentY,
        currentRadius
      );
      grad.addColorStop(0, `rgba(219, 234, 254, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(196, 181, 253, ${(alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(196, 181, 253, 0)');

      dustCtx.fillStyle = grad;
      dustCtx.beginPath();
      dustCtx.arc(glow.x, currentY, currentRadius, 0, Math.PI * 2);
      dustCtx.fill();
    }

    // Draw stardust particles
    if (stardustParticles.length === 0) return;

    dustCtx.save();
    dustCtx.globalCompositeOperation = 'lighter';

    for (let i = stardustParticles.length - 1; i >= 0; i--) {
      const p = stardustParticles[i];
      p.age += dt;

      if (p.age >= p.duration) {
        stardustParticles.splice(i, 1);
        continue;
      }

      const [r, g, b] = p.color;

      // Before launch delay: hold gently in place like glowing letter dust about to lift
      if (p.age < 0) {
        const preAlpha = 0.72;
        dustCtx.fillStyle = `rgba(234, 240, 255, ${preAlpha})`;
        dustCtx.beginPath();
        dustCtx.arc(p.x, p.y, Math.min(1.4, p.size), 0, Math.PI * 2);
        dustCtx.fill();
        continue;
      }

      const progress = p.age / p.duration;
      const dragFactor = Math.pow(p.drag, dt * 60);

      p.vy += p.ay * dt;
      p.vx *= dragFactor;
      p.vy *= dragFactor;

      const swirlX = Math.sin(p.age * p.swirlFreq + p.swirlPhase) * p.swirlAmp * dt;
      p.x += p.vx * dt + swirlX;
      p.y += p.vy * dt;

      // Smooth fade-out with delicate twinkle
      const fadeEnvelope = progress < 0.12
        ? 0.75 + (progress / 0.12) * 0.25
        : Math.pow(1 - (progress - 0.12) / 0.88, 1.55);
      const twinkle = 0.68 + 0.32 * Math.sin(p.age * p.twinkleFreq + p.twinklePhase);
      const alpha = Math.max(0, Math.min(1, fadeEnvelope * twinkle));
      const radius = Math.max(0.25, p.size * (1 - progress * 0.55));

      if (p.isSparkle && alpha > 0.15) {
        const haloRadius = radius * 3.4;
        const grad = dustCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloRadius);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.55).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        dustCtx.fillStyle = grad;
        dustCtx.beginPath();
        dustCtx.arc(p.x, p.y, haloRadius, 0, Math.PI * 2);
        dustCtx.fill();
      }

      dustCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      dustCtx.beginPath();
      dustCtx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      dustCtx.fill();
    }

    dustCtx.restore();
  }

  /* --------------------------------------------------------------------------
   * Animation Loop
   * -------------------------------------------------------------------------- */
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    drawBackgroundSky(now, dt);
    drawStardustLayer(dt);

    requestAnimationFrame(tick);
  }

  /* --------------------------------------------------------------------------
   * UI Interaction (Zero-Persistence Release Flow)
   * -------------------------------------------------------------------------- */
  function syncButtonState() {
    const hasContent = textarea.value.trim().length > 0;
    sendBtn.disabled = !hasContent || isReleasing;
  }

  function finishRelease() {
    isReleasing = false;
    textarea.readOnly = false;
    textarea.classList.remove('is-fading');
    composerCard.classList.remove('is-releasing');
    syncButtonState();
    textarea.focus({ preventScroll: true });
  }

  function releaseToSky() {
    if (isReleasing) return;
    const rawText = textarea.value;
    if (rawText.trim().length === 0) return;

    isReleasing = true;
    textarea.readOnly = true;
    syncButtonState();
    composerCard.classList.add('is-releasing');

    if (prefersReducedMotion.matches) {
      textarea.classList.add('is-fading');
      addSessionStar(0.2);
      window.setTimeout(() => {
        textarea.value = '';
        finishRelease();
      }, 600);
      return;
    }

    const totalSeconds = spawnStardustFromTextarea(rawText);
    addSessionStar(0.85);

    // Clear text from DOM & memory immediately so sampled stardust takes its place seamlessly
    textarea.value = '';
    textarea.scrollTop = 0;

    // Quietly restore the empty composer as the final dust finishes fading
    const restoreDelayMs = Math.max(1200, Math.round((totalSeconds - 0.35) * 1000));
    window.setTimeout(finishRelease, restoreDelayMs);
  }

  textarea.addEventListener('input', syncButtonState);

  textarea.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      releaseToSky();
    }
  });

  sendBtn.addEventListener('click', releaseToSky);

  window.addEventListener('resize', resizeCanvases, { passive: true });

  // Initialize
  resizeCanvases();
  syncButtonState();
  requestAnimationFrame(tick);
})();
