export function initSesifySpringCanvas(canvas: HTMLCanvasElement, container: HTMLElement) {
  if (!canvas || !container) return () => {};
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  if (!ctx) return () => {};

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const offEmblem = document.createElement("canvas");
  const eCtx = offEmblem.getContext("2d") as CanvasRenderingContext2D;
  const offSlots = document.createElement("canvas");
  const sCtx = offSlots.getContext("2d") as CanvasRenderingContext2D;

  if (!eCtx || !sCtx) return () => {};

  let W = 0,
    H = 0,
    dpr = Math.min(window.devicePixelRatio || 1, 2);
  let cells: {
    x: number;
    y: number;
    nx: number;
    ny: number;
    size: number;
    kind: string;
    ox: number;
    oy: number;
    vx: number;
    vy: number;
    energy: number;
  }[] = [];
  let bgDots: { x: number; y: number }[] = [];
  let slotCenters: { x: number; y: number }[] = [];
  let ripples: { x: number; y: number; rad: number; a: number; speed: number; ambient: boolean }[] =
    [];
  let rafId: number | null = null;
  let pulseTimer: number | null = null;
  let initPulseTimeout: number | null = null;
  let t = 0;

  const mouse = { x: -9999, y: -9999, active: false };
  const smoothMouse = { x: -9999, y: -9999, strength: 0 };

  function fillRoundRect(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) {
    if (typeof c.roundRect === "function") {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
      return;
    }
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.lineTo(x + w - rad, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad);
    c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad);
    c.quadraticCurveTo(x, y, x + rad, y);
    c.closePath();
    c.fill();
  }

  function drawSRibbon(c: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
    c.save();
    c.translate(cx - 18 * scale, cy - 18 * scale);
    c.scale(scale, scale);
    c.strokeStyle = "#FFFFFF";
    c.lineWidth = 4.6;
    c.lineCap = "round";
    c.lineJoin = "round";

    c.beginPath();
    c.moveTo(26, 9.5);
    c.lineTo(13.5, 9.5);
    c.arc(13.5, 13.25, 3.75, -Math.PI / 2, Math.PI / 2, true);
    c.lineTo(23, 17);
    c.stroke();

    c.beginPath();
    c.moveTo(10, 26.5);
    c.lineTo(22.5, 26.5);
    c.arc(22.5, 22.75, 3.75, Math.PI / 2, -Math.PI / 2, true);
    c.lineTo(13, 19);
    c.stroke();
    c.restore();
  }

  function buildGrid() {
    if (rafId) cancelAnimationFrame(rafId);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = container.getBoundingClientRect();
    W = Math.max(300, Math.floor(rect.width));
    H = Math.max(200, Math.floor(rect.height));
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    offEmblem.width = W;
    offEmblem.height = H;
    eCtx.clearRect(0, 0, W, H);
    offSlots.width = W;
    offSlots.height = H;
    sCtx.clearRect(0, 0, W, H);

    const isCompact = H < 340;
    const cx = isCompact ? W * 0.78 : W * 0.5;
    const cy = isCompact ? H * 0.5 : H * 0.43;
    const emblemScale = isCompact ? Math.min(W, H) * 0.019 : Math.min(W * 0.0155, H * 0.0105);

    drawSRibbon(eCtx, cx, cy, emblemScale);

    slotCenters = [];
    sCtx.fillStyle = "#FFFFFF";
    if (!isCompact) {
      const barH = Math.max(16, Math.min(22, H * 0.028));
      const barR = barH / 2;
      const spanX = Math.min(W * 0.36, 235);
      const rowGap = Math.max(46, Math.min(68, H * 0.088));

      const slotDefs = [
        { x: cx - spanX, y: cy - rowGap, w: spanX * 0.42 },
        { x: cx - spanX * 0.88, y: cy, w: spanX * 0.32 },
        { x: cx - spanX * 0.96, y: cy + rowGap, w: spanX * 0.48 },
        { x: cx + spanX * 0.56, y: cy - rowGap, w: spanX * 0.42 },
        { x: cx + spanX * 0.62, y: cy, w: spanX * 0.38 },
        { x: cx + spanX * 0.5, y: cy + rowGap, w: spanX * 0.44 },
      ];

      slotDefs.forEach((slot) => {
        if (slot.x > 16 && slot.x + slot.w < W - 16) {
          fillRoundRect(sCtx, slot.x, slot.y - barH / 2, slot.w, barH, barR);
          slotCenters.push({ x: slot.x + slot.w / 2, y: slot.y });
        }
      });
    }
    slotCenters.push({ x: cx, y: cy });

    const eData = eCtx.getImageData(0, 0, W, H).data;
    const sData = sCtx.getImageData(0, 0, W, H).data;
    const gap = isCompact ? 8 : 10;

    cells = [];
    bgDots = [];

    for (let y = gap / 2; y < H; y += gap) {
      for (let x = gap / 2; x < W; x += gap) {
        const idx = (Math.floor(y) * W + Math.floor(x)) * 4;
        if (eData[idx + 3] > 95) {
          cells.push({
            x,
            y,
            nx: x / W,
            ny: y / H,
            size: gap * 0.68,
            kind: "emblem",
            ox: 0,
            oy: 0,
            vx: 0,
            vy: 0,
            energy: 0,
          });
        } else if (sData[idx + 3] > 95) {
          cells.push({
            x,
            y,
            nx: x / W,
            ny: y / H,
            size: gap * 0.56,
            kind: "slot",
            ox: 0,
            oy: 0,
            vx: 0,
            vy: 0,
            energy: 0,
          });
        } else if ((Math.floor(x / gap) + Math.floor(y / gap)) % 2 === 0) {
          bgDots.push({ x, y });
        }
      }
    }
    renderFrame();
  }

  function triggerAmbientSlotPulse() {
    if (prefersReduced || !slotCenters.length) return;
    const origin = slotCenters[Math.floor(Math.random() * slotCenters.length)];
    ripples.push({ x: origin.x, y: origin.y, rad: 6, a: 0.62, speed: 9.5, ambient: true });
  }

  function renderFrame() {
    ctx.clearRect(0, 0, W, H);
    t += 0.022;

    if (mouse.active) {
      if (smoothMouse.x < -900) {
        smoothMouse.x = mouse.x;
        smoothMouse.y = mouse.y;
      }
      smoothMouse.x += (mouse.x - smoothMouse.x) * 0.22;
      smoothMouse.y += (mouse.y - smoothMouse.y) * 0.22;
      smoothMouse.strength += (1 - smoothMouse.strength) * 0.16;
    } else {
      smoothMouse.strength *= 0.9;
    }

    const spotR = Math.max(135, Math.min(W, H) * 0.28);
    if (smoothMouse.strength > 0.02) {
      const halo = ctx.createRadialGradient(
        smoothMouse.x,
        smoothMouse.y,
        6,
        smoothMouse.x,
        smoothMouse.y,
        spotR * 1.3,
      );
      halo.addColorStop(0, `rgba(217, 250, 84, ${(0.16 * smoothMouse.strength).toFixed(3)})`);
      halo.addColorStop(0.45, `rgba(45, 212, 191, ${(0.1 * smoothMouse.strength).toFixed(3)})`);
      halo.addColorStop(1, "rgba(5, 10, 20, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);
    }

    for (let i = 0; i < bgDots.length; i++) {
      const d = bgDots[i];
      let alpha = 0.075;
      if (smoothMouse.strength > 0.03) {
        const dist = Math.hypot(d.x - smoothMouse.x, d.y - smoothMouse.y);
        if (dist < spotR * 1.15) alpha += (1 - dist / (spotR * 1.15)) * 0.28 * smoothMouse.strength;
      }
      ctx.fillStyle = `rgba(148, 163, 184, ${alpha.toFixed(3)})`;
      ctx.fillRect(d.x - 1, d.y - 1, 2, 2);
    }

    ripples = ripples.filter((rp) => rp.a > 0.02);
    for (let j = 0; j < ripples.length; j++) {
      const rp = ripples[j];
      rp.rad += rp.speed || 14;
      rp.a *= rp.ambient ? 0.945 : 0.925;
    }

    const wavePos = ((t * 0.28) % 1.8) - 0.4;
    const stiffness = 0.14;
    const damping = 0.76;

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      let hoverProx = 0;

      if (smoothMouse.strength > 0.02) {
        const dx = c.x - smoothMouse.x;
        const dy = c.y - smoothMouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist < spotR) {
          hoverProx = (1 - dist / spotR) * smoothMouse.strength;
          const push = hoverProx * hoverProx * 2.1;
          c.vx += (dx / (dist + 1)) * push;
          c.vy += (dy / (dist + 1)) * push;
          c.energy = Math.max(c.energy, hoverProx);
        }
      }

      let glint = 0;
      for (let j = 0; j < ripples.length; j++) {
        const rp = ripples[j];
        const dx = c.x - rp.x;
        const dy = c.y - rp.y;
        const dist = Math.hypot(dx, dy);
        const band = Math.abs(dist - rp.rad);
        const bandW = rp.ambient ? 34 : 42;
        if (band < bandW) {
          const g = (1 - band / bandW) * rp.a;
          glint = Math.max(glint, g);
          const pushScale = rp.ambient ? 1.15 : 2.5;
          c.vx += (dx / (dist + 1)) * g * pushScale;
          c.vy += (dy / (dist + 1)) * g * pushScale;
          c.energy = Math.max(c.energy, g);
        }
      }

      if (!prefersReduced) {
        c.vx += -c.ox * stiffness;
        c.vy += -c.oy * stiffness;
        c.vx *= damping;
        c.vy *= damping;
        c.ox += c.vx;
        c.oy += c.vy;
        c.energy *= 0.9;
      } else {
        c.ox = 0;
        c.oy = 0;
        c.energy = hoverProx;
      }

      let r0 = 0,
        g0 = 0,
        b0 = 0,
        baseAlpha = 0;
      if (c.kind === "emblem") {
        baseAlpha = 0.9;
        if (c.nx < 0.5) {
          const p = c.nx * 2;
          r0 = Math.round(20 + (45 - 20) * p);
          g0 = Math.round(184 + (212 - 184) * p);
          b0 = Math.round(166 + (191 - 166) * p);
        } else {
          const p = (c.nx - 0.5) * 2;
          r0 = Math.round(45 + (59 - 45) * p);
          g0 = Math.round(212 + (130 - 212) * p);
          b0 = Math.round(191 + (246 - 191) * p);
        }
      } else {
        baseAlpha = 0.34;
        r0 = 45;
        g0 = 212;
        b0 = 191;
      }

      const diag = c.nx * 0.75 + c.ny * 0.25;
      const shimmer = prefersReduced ? 0 : Math.max(0, 1 - Math.abs(diag - wavePos) / 0.22);
      const activeEnergy = Math.min(1, Math.max(c.energy, glint));

      let fill: string;
      if (activeEnergy > 0.78) {
        fill = `rgba(248, 255, 224, ${Math.min(1, 0.92 + activeEnergy * 0.08).toFixed(2)})`;
      } else if (activeEnergy > 0.34) {
        fill = `rgba(217, 250, 84, ${Math.min(1, 0.85 + activeEnergy * 0.15).toFixed(2)})`;
      } else if (activeEnergy > 0.08) {
        fill = `rgba(45, 212, 191, ${Math.min(1, (c.kind === "slot" ? 0.58 : 0.86) + activeEnergy * 0.32).toFixed(2)})`;
      } else if (shimmer > 0.05) {
        const sr = Math.round(r0 + (217 - r0) * shimmer * 0.58);
        const sg = Math.round(g0 + (250 - g0) * shimmer * 0.52);
        const sb = Math.round(b0 + (120 - b0) * shimmer * 0.38);
        fill = `rgba(${sr}, ${sg}, ${sb}, ${Math.min(1, baseAlpha + shimmer * 0.24).toFixed(2)})`;
      } else {
        fill = `rgba(${r0}, ${g0}, ${b0}, ${baseAlpha.toFixed(2)})`;
      }

      const s = c.size * (1 + activeEnergy * 0.34 + shimmer * 0.08);
      ctx.fillStyle = fill;
      fillRoundRect(ctx, c.x - s / 2 + c.ox, c.y - s / 2 + c.oy, s, s, 2.2);
    }

    if (!prefersReduced) rafId = requestAnimationFrame(renderFrame);
  }

  const updateMouse = (cx: number, cy: number) => {
    const r = container.getBoundingClientRect();
    mouse.x = cx - r.left;
    mouse.y = cy - r.top;
    mouse.active = true;
    if (prefersReduced) renderFrame();
  };

  const onMove = (e: MouseEvent) => updateMouse(e.clientX, e.clientY);
  const onLeave = () => {
    mouse.active = false;
    if (prefersReduced) renderFrame();
  };
  const onTouchMove = (e: TouchEvent) => {
    if (e.touches[0]) updateMouse(e.touches[0].clientX, e.touches[0].clientY);
  };
  const onTouchEnd = () => {
    mouse.active = false;
  };
  const onClick = (e: MouseEvent) => {
    const r = container.getBoundingClientRect();
    ripples.push({
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      rad: 8,
      a: 1,
      speed: 14,
      ambient: false,
    });
    if (prefersReduced) renderFrame();
  };

  container.addEventListener("mousemove", onMove);
  container.addEventListener("mouseleave", onLeave);
  container.addEventListener("touchmove", onTouchMove, { passive: true });
  container.addEventListener("touchend", onTouchEnd, { passive: true });
  container.addEventListener("click", onClick);
  window.addEventListener("resize", buildGrid);

  buildGrid();
  if (!prefersReduced) {
    pulseTimer = window.setInterval(triggerAmbientSlotPulse, 3200);
    initPulseTimeout = window.setTimeout(triggerAmbientSlotPulse, 900);
  }

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (pulseTimer) clearInterval(pulseTimer);
    if (initPulseTimeout) clearTimeout(initPulseTimeout);
    container.removeEventListener("mousemove", onMove);
    container.removeEventListener("mouseleave", onLeave);
    container.removeEventListener("touchmove", onTouchMove);
    container.removeEventListener("touchend", onTouchEnd);
    container.removeEventListener("click", onClick);
    window.removeEventListener("resize", buildGrid);
  };
}
