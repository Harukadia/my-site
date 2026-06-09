/**
 * Stripe-style radiating lines burst (global stats section)
 * Canvas 2D + mouse-reactive line deformation
 */
(function () {
  function initStatsBurst() {
    const canvas = document.getElementById('stats-burst-canvas');
    const container = document.getElementById('stats-burst-container');
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let width = 0;
    let height = 0;
    let time = 0;
    let lines = [];
    let smoothMouseX = 0.5;
    let smoothMouseY = 0.35;
    let targetMouseX = 0.5;
    let targetMouseY = 0.35;

    const LINE_COUNT = 480;
    const MOUSE_LERP = 0.22;
    const SWAY_AMP = 0.09;
    const MOUSE_PULL_AMP = 0.55;
    const BREATHE_AMP = 0.18;

    function createLines() {
      lines = [];
      for (let i = 0; i < LINE_COUNT; i++) {
        const t = i / (LINE_COUNT - 1);
        const angle = -Math.PI + t * Math.PI;
        const edgeBoost = Math.sin(t * Math.PI);
        lines.push({
          baseAngle: angle,
          lengthRatio: 0.38 + Math.random() * 0.52 + edgeBoost * 0.22,
          phase: Math.random() * Math.PI * 2,
          speed: 0.5 + Math.random() * 1.2,
          lineWidth: 0.35 + Math.random() * 0.9,
          opacity: 0.14 + Math.random() * 0.45,
          hasDot: Math.random() > 0.18,
          dotSize: 1.4 + Math.random() * 2.6,
          hue: 185 + Math.random() * 35
        });
      }
    }

    function resize() {
      const rect = container.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createLines();
    }

    function setMouseFromEvent(clientX, clientY) {
      const rect = container.getBoundingClientRect();
      targetMouseX = (clientX - rect.left) / rect.width;
      targetMouseY = (clientY - rect.top) / rect.height;
    }

    document.addEventListener('mousemove', (e) => {
      const rect = container.getBoundingClientRect();
      if (
        e.clientX >= rect.left && e.clientX <= rect.right &&
        e.clientY >= rect.top - 120 && e.clientY <= rect.bottom + 40
      ) {
        setMouseFromEvent(e.clientX, e.clientY);
      }
    });

    container.addEventListener('mouseleave', () => {
      targetMouseX = 0.5;
      targetMouseY = 0.35;
    });
    container.addEventListener('touchmove', (e) => {
      if (e.touches[0]) setMouseFromEvent(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    container.addEventListener('touchend', () => {
      targetMouseX = 0.5;
      targetMouseY = 0.35;
    });

    function drawGlow(originX, originY) {
      const baseGlow = ctx.createRadialGradient(
        originX, originY, 0,
        originX, originY, height * 0.58
      );
      baseGlow.addColorStop(0, 'rgba(255, 165, 50, 1)');
      baseGlow.addColorStop(0.1, 'rgba(255, 120, 35, 0.7)');
      baseGlow.addColorStop(0.28, 'rgba(255, 70, 20, 0.28)');
      baseGlow.addColorStop(0.55, 'rgba(0, 170, 210, 0.12)');
      baseGlow.addColorStop(1, 'rgba(6, 16, 26, 0)');
      ctx.fillStyle = baseGlow;
      ctx.fillRect(0, 0, width, height);

      if (!prefersReducedMotion) {
        const mx = smoothMouseX * width;
        const my = smoothMouseY * height;
        const mouseGlow = ctx.createRadialGradient(mx, my, 0, mx, my, 280);
        mouseGlow.addColorStop(0, 'rgba(0, 230, 255, 0.28)');
        mouseGlow.addColorStop(0.4, 'rgba(0, 150, 255, 0.1)');
        mouseGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = mouseGlow;
        ctx.fillRect(0, 0, width, height);
      }
    }

    function drawLines(originX, originY, maxLen) {
      const mousePx = smoothMouseX * width;
      const mousePy = smoothMouseY * height;
      const mouseAngle = Math.atan2(mousePy - originY, mousePx - originX);
      const mouseDist = Math.hypot(mousePx - originX, mousePy - originY);

      const tiltX = prefersReducedMotion ? 0 : (smoothMouseX - 0.5) * 0.35;
      const tiltY = prefersReducedMotion ? 0 : (smoothMouseY - 0.35) * 0.2;

      lines.forEach((line) => {
        const sway = prefersReducedMotion
          ? 0
          : Math.sin(time * 0.012 * line.speed + line.phase) * SWAY_AMP
            + Math.sin(time * 0.02 * line.speed + line.phase * 1.7) * (SWAY_AMP * 0.45);

        let angleDiff = mouseAngle - line.baseAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        const proximity = prefersReducedMotion ? 0 : Math.max(0, 1 - mouseDist / (width * 1.1));
        const mousePull = Math.cos(angleDiff) * MOUSE_PULL_AMP * proximity;
        const globalTilt = tiltX * Math.cos(line.baseAngle) + tiltY * Math.sin(line.baseAngle);

        const angle = line.baseAngle + sway + mousePull + globalTilt;
        const breathe = prefersReducedMotion ? 1 : 0.88 + Math.sin(time * 0.008 + line.phase) * BREATHE_AMP;
        const len = maxLen * line.lengthRatio * breathe;

        const endX = originX + Math.cos(angle) * len;
        const endY = originY + Math.sin(angle) * len;

        ctx.strokeStyle = `hsla(${line.hue}, 90%, 62%, ${line.opacity})`;
        ctx.lineWidth = line.lineWidth;
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        if (line.hasDot) {
          ctx.fillStyle = `hsla(${line.hue}, 95%, 70%, ${Math.min(1, line.opacity + 0.25)})`;
          ctx.beginPath();
          ctx.arc(endX, endY, line.dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    function render() {
      if (!prefersReducedMotion) time += 1;

      smoothMouseX += (targetMouseX - smoothMouseX) * MOUSE_LERP;
      smoothMouseY += (targetMouseY - smoothMouseY) * MOUSE_LERP;

      const originX = width * (0.5 + (smoothMouseX - 0.5) * 0.08);
      const originY = height * 0.96;
      const maxLen = height * 0.92;

      ctx.fillStyle = '#06101a';
      ctx.fillRect(0, 0, width, height);

      drawGlow(originX, originY);
      drawLines(originX, originY, maxLen);

      requestAnimationFrame(render);
    }

    resize();
    window.addEventListener('resize', resize);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStatsBurst);
  } else {
    initStatsBurst();
  }
})();
