import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;
let cachedLowPower: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}

export function detectLowPowerDevice(): boolean {
  if (cachedLowPower !== null) return cachedLowPower;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const isTouchSmall =
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.innerWidth < 820;
  const lowCores =
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4;
  cachedLowPower = detectSoftwareGl() || isTouchSmall || lowCores;
  return cachedLowPower;
}

function configureCrispTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isLinear = false
): THREE.CanvasTexture {
  tex.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(Math.max(maxAnisotropy, 1), 16);
  tex.needsUpdate = true;
  return tex;
}

export function createSolidColorTexture(hex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 4;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 4, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dark matte acoustic ceiling tile grid with fine micro-perforation grain
 */
export function createAcousticCeilingTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#08090f';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.022)';
  for (let y = 8; y < size; y += 16) {
    for (let x = 8; x < size; x += 16) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tiles = 6;
  const step = size / tiles;
  ctx.strokeStyle = 'rgba(130, 155, 200, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 6);
  return configureCrispTexture(tex, maxAnisotropy);
}

/**
 * Hall 1 — Cobalt IMAX diagonal slatted acoustic wall with crisp LED channels & architectural IMAX sign
 */
export function createImaxWallMaps(maxAnisotropy = 8): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 128;
  const bctx = bumpCanvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#060b1c');
  bgGrad.addColorStop(0.5, '#0c1633');
  bgGrad.addColorStop(1, '#040712');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 128);

  // Subtle vertical & diagonal acoustic panel bays
  const slatSpacing = 68;
  for (let x = -h; x < w + h; x += slatSpacing) {
    const slatGrad = ctx.createLinearGradient(x, 0, x + slatSpacing, 0);
    slatGrad.addColorStop(0, '#0a122c');
    slatGrad.addColorStop(0.4, '#162756');
    slatGrad.addColorStop(0.65, '#1d3470');
    slatGrad.addColorStop(0.9, '#0b142d');
    slatGrad.addColorStop(1, '#030610');
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h * 0.45, 0);
    ctx.lineTo(x + h * 0.45 + slatSpacing - 8, 0);
    ctx.lineTo(x + slatSpacing - 8, h);
    ctx.closePath();
    ctx.fillStyle = slatGrad;
    ctx.fill();
  }

  for (let bx = 0; bx < 512; bx += 16) {
    bctx.fillStyle = '#b4b4b4';
    bctx.fillRect(bx, 0, 12, 128);
    bctx.fillStyle = '#484848';
    bctx.fillRect(bx + 12, 0, 4, 128);
  }

  const drawGlowLine = (
    targetCtx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    coreWidth: number,
    glowWidth: number
  ) => {
    targetCtx.save();
    targetCtx.lineCap = 'round';
    targetCtx.strokeStyle = 'rgba(37, 99, 235, 0.24)';
    targetCtx.lineWidth = glowWidth * 1.5;
    targetCtx.beginPath();
    targetCtx.moveTo(x1, y1);
    targetCtx.lineTo(x2, y2);
    targetCtx.stroke();

    targetCtx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
    targetCtx.lineWidth = glowWidth;
    targetCtx.beginPath();
    targetCtx.moveTo(x1, y1);
    targetCtx.lineTo(x2, y2);
    targetCtx.stroke();

    targetCtx.strokeStyle = '#60a5fa';
    targetCtx.lineWidth = coreWidth;
    targetCtx.beginPath();
    targetCtx.moveTo(x1, y1);
    targetCtx.lineTo(x2, y2);
    targetCtx.stroke();

    targetCtx.strokeStyle = '#eff6ff';
    targetCtx.lineWidth = Math.max(1.6, coreWidth * 0.44);
    targetCtx.beginPath();
    targetCtx.moveTo(x1, y1);
    targetCtx.lineTo(x2, y2);
    targetCtx.stroke();
    targetCtx.restore();
  };

  for (let i = 0; i < 14; i++) {
    const startX = 140 + i * 136;
    const xBottom = startX - 140;
    const xTop = startX + 96;
    drawGlowLine(ctx, xBottom, h - 24, xTop, 16, 4.2, 20);
    drawGlowLine(ectx, xBottom, h - 24, xTop, 16, 5.2, 26);
  }

  // Dark acoustic wainscoting
  ctx.fillStyle = '#070a15';
  ctx.fillRect(0, h - 52, w, 52);

  const drawSign = (targetCtx: CanvasRenderingContext2D, isEmissive: boolean) => {
    targetCtx.save();
    targetCtx.font = '800 132px "Plus Jakarta Sans", sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    const cx = w * 0.34;
    const cy = h * 0.44;

    if (!isEmissive) {
      targetCtx.fillStyle = 'rgba(5, 9, 22, 0.82)';
      targetCtx.fillRect(cx - 224, cy - 72, 448, 144);
    }

    targetCtx.strokeStyle = 'rgba(59, 130, 246, 0.38)';
    targetCtx.lineWidth = isEmissive ? 18 : 14;
    targetCtx.strokeText('IMAX', cx, cy);

    targetCtx.strokeStyle = isEmissive ? '#93c5fd' : '#60a5fa';
    targetCtx.lineWidth = isEmissive ? 6.4 : 5.2;
    targetCtx.strokeText('IMAX', cx, cy);

    targetCtx.strokeStyle = '#f0f9ff';
    targetCtx.lineWidth = 2.4;
    targetCtx.strokeText('IMAX', cx, cy);
    targetCtx.restore();
  };

  drawSign(ctx, false);
  drawSign(ectx, true);

  return {
    map: configureCrispTexture(new THREE.CanvasTexture(albedoCanvas), maxAnisotropy),
    emissiveMap: configureCrispTexture(new THREE.CanvasTexture(emisCanvas), maxAnisotropy),
    bumpMap: configureCrispTexture(new THREE.CanvasTexture(bumpCanvas), maxAnisotropy, true),
  };
}

/**
 * Hall 2 — Crimson Atmos architectural stepped acoustic bays with warm sconce wall-wash halos
 * Inspired directly by real luxury crimson LED-portal cinema photography
 */
export function createAtmosWaveWallMaps(maxAnisotropy = 8): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 128;
  const bctx = bumpCanvas.getContext('2d')!;

  // Rich matte architectural crimson felt gradient (deep ruby top-to-bottom falloff)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#44070d');
  grad.addColorStop(0.18, '#7c0f19');
  grad.addColorStop(0.58, '#6a0b15');
  grad.addColorStop(0.84, '#39060b');
  grad.addColorStop(1, '#120507');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 128);

  // Fine architectural acoustic fabric ribbing
  for (let x = 0; x < w; x += 8) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(x, 0, 2, h * 0.86);
    ctx.fillStyle = 'rgba(255, 110, 120, 0.04)';
    ctx.fillRect(x + 2, 0, 2, h * 0.86);
  }
  for (let bx = 0; bx < 512; bx += 4) {
    bctx.fillStyle = '#9c9c9c';
    bctx.fillRect(bx, 0, 2, 128);
    bctx.fillStyle = '#626262';
    bctx.fillRect(bx + 2, 0, 2, 128);
  }

  // Stepped recessed vertical acoustic bay frames & indirect crimson edge glow + warm sconce light pools
  const bayCount = 8;
  const bayW = w / bayCount;
  for (let i = 0; i < bayCount; i++) {
    const x0 = i * bayW;
    const cx = x0 + bayW * 0.5;

    // Subtle recessed architectural bay shading + crimson vertical cove bounce along bay edges
    const edgeGlowL = ctx.createLinearGradient(x0, 0, x0 + 58, 0);
    edgeGlowL.addColorStop(0, 'rgba(255, 48, 64, 0.44)');
    edgeGlowL.addColorStop(0.35, 'rgba(215, 22, 42, 0.16)');
    edgeGlowL.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = edgeGlowL;
    ctx.fillRect(x0, 0, 58, h * 0.86);

    const edgeGlowR = ctx.createLinearGradient(x0 + bayW, 0, x0 + bayW - 58, 0);
    edgeGlowR.addColorStop(0, 'rgba(255, 48, 64, 0.4)');
    edgeGlowR.addColorStop(0.35, 'rgba(215, 22, 42, 0.14)');
    edgeGlowR.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = edgeGlowR;
    ctx.fillRect(x0 + bayW - 58, 0, 58, h * 0.86);

    // Subtle recessed inner acoustic panel frame line (matching Reference Photo 1!)
    ctx.strokeStyle = 'rgba(28, 3, 6, 0.65)';
    ctx.lineWidth = 5;
    ctx.strokeRect(x0 + 26, 26, bayW - 52, h * 0.74);

    // Warm indirect crimson cove line glow in emissive map along bay vertical slot
    const slotEmis = ectx.createLinearGradient(x0, 0, x0 + 36, 0);
    slotEmis.addColorStop(0, 'rgba(255, 52, 66, 0.52)');
    slotEmis.addColorStop(0.5, 'rgba(210, 20, 38, 0.14)');
    slotEmis.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ectx.fillStyle = slotEmis;
    ectx.fillRect(x0, 0, 36, h * 0.82);

    // Warm architectural crystal wall-sconce soft golden wall wash in lower bay (Reference Photo 3!)
    const sconceY = h * 0.64;
    const warmHalo = ctx.createRadialGradient(cx, sconceY, 6, cx, sconceY, 118);
    warmHalo.addColorStop(0, 'rgba(255, 232, 185, 0.58)');
    warmHalo.addColorStop(0.32, 'rgba(255, 165, 92, 0.28)');
    warmHalo.addColorStop(0.7, 'rgba(210, 52, 46, 0.08)');
    warmHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warmHalo;
    ctx.fillRect(cx - 120, sconceY - 120, 240, 240);

    const warmEmis = ectx.createRadialGradient(cx, sconceY, 4, cx, sconceY, 96);
    warmEmis.addColorStop(0, 'rgba(255, 210, 145, 0.55)');
    warmEmis.addColorStop(0.4, 'rgba(255, 130, 75, 0.18)');
    warmEmis.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ectx.fillStyle = warmEmis;
    ectx.fillRect(cx - 100, sconceY - 100, 200, 200);
  }

  // Dark acoustic wainscoting band along floor
  ctx.fillStyle = '#14080a';
  ctx.fillRect(0, h * 0.86, w, h * 0.14);
  ctx.fillStyle = 'rgba(255, 150, 130, 0.2)';
  ctx.fillRect(0, h * 0.86, w, 3);

  return {
    map: configureCrispTexture(new THREE.CanvasTexture(albedoCanvas), maxAnisotropy),
    emissiveMap: configureCrispTexture(new THREE.CanvasTexture(emisCanvas), maxAnisotropy),
    bumpMap: configureCrispTexture(new THREE.CanvasTexture(bumpCanvas), maxAnisotropy, true),
  };
}

/**
 * Hall 3 — Royal Velvet deep vertical fluted crimson acoustic wall + scalloped ceiling grazing spotlights,
 * speaker shadow streaks & dual-beam warm hourglass sconce light cones (Reference Photos 2 & 4!)
 */
export function createVelvetFacetedWallMaps(maxAnisotropy = 8): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 1024;
  bumpCanvas.height = 128;
  const bctx = bumpCanvas.getContext('2d')!;

  // Deep shadow-rich crimson velvet base
  ctx.fillStyle = '#240407';
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 1024, 128);

  // High-detail vertical fluted acoustic slats/ribs (exact texture of Reference Photo 2!)
  const ribPitch = 16;
  for (let x = 0; x < w; x += ribPitch) {
    const ribGrad = ctx.createLinearGradient(x, 0, x + ribPitch, 0);
    ribGrad.addColorStop(0, '#0d0103');
    ribGrad.addColorStop(0.22, '#5c0b13');
    ribGrad.addColorStop(0.5, '#86111c');
    ribGrad.addColorStop(0.78, '#4a080f');
    ribGrad.addColorStop(1, '#0b0102');
    ctx.fillStyle = ribGrad;
    ctx.fillRect(x, 0, ribPitch, h * 0.88);
  }

  for (let bx = 0; bx < 1024; bx += 8) {
    const bg = bctx.createLinearGradient(bx, 0, bx + 8, 0);
    bg.addColorStop(0, '#1e1e1e');
    bg.addColorStop(0.5, '#e8e8e8');
    bg.addColorStop(1, '#1e1e1e');
    bctx.fillStyle = bg;
    bctx.fillRect(bx, 0, 8, 128);
  }

  // Dramatic scalloped grazing ceiling spotlight pools cascading down the fluted wall (Reference Photo 2!)
  const spotCount = 7;
  for (let i = 0; i < spotCount; i++) {
    const sx = (i + 0.5) * (w / spotCount);

    // Tall vertical elliptical spotlight scallop
    ctx.save();
    ctx.translate(sx, 26);
    ctx.scale(1, 2.35);
    const spotGrad = ctx.createRadialGradient(0, 0, 6, 0, 26, 138);
    spotGrad.addColorStop(0, 'rgba(255, 224, 198, 0.72)');
    spotGrad.addColorStop(0.18, 'rgba(255, 62, 54, 0.62)');
    spotGrad.addColorStop(0.48, 'rgba(185, 16, 26, 0.34)');
    spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(-150, -30, 300, 220);
    ctx.restore();

    // Subtle emissive bloom in the brightest scallop crest
    ectx.save();
    ectx.translate(sx, 28);
    ectx.scale(1, 2.1);
    const emisSpot = ectx.createRadialGradient(0, 0, 4, 0, 22, 112);
    emisSpot.addColorStop(0, 'rgba(255, 215, 185, 0.52)');
    emisSpot.addColorStop(0.28, 'rgba(255, 42, 42, 0.36)');
    emisSpot.addColorStop(0.65, 'rgba(140, 8, 16, 0.12)');
    emisSpot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ectx.fillStyle = emisSpot;
    ectx.fillRect(-120, -25, 240, 180);
    ectx.restore();

    // Re-carve fluted rib shadow grooves over the light cone so grazing light catches the rib peaks!
    ctx.fillStyle = 'rgba(12, 1, 3, 0.55)';
    for (let gx = Math.floor((sx - 130) / ribPitch) * ribPitch; gx < sx + 130; gx += ribPitch) {
      ctx.fillRect(gx, 0, 4, h * 0.88);
    }

    // Subtle downward surround speaker shadow cone below upper wall midpoint
    if (i % 2 === 1) {
      const shGrad = ctx.createLinearGradient(sx, h * 0.42, sx, h * 0.88);
      shGrad.addColorStop(0, 'rgba(5, 0, 2, 0.72)');
      shGrad.addColorStop(0.6, 'rgba(5, 0, 2, 0.42)');
      shGrad.addColorStop(1, 'rgba(5, 0, 2, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.moveTo(sx - 20, h * 0.42);
      ctx.lineTo(sx + 20, h * 0.42);
      ctx.lineTo(sx + 44, h * 0.88);
      ctx.lineTo(sx - 44, h * 0.88);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Dual-beam Up/Down warm hourglass sconce halos along lower-mid wall (Reference Photo 4!)
  const sconceCount = 5;
  for (let i = 0; i < sconceCount; i++) {
    const cx = (i + 0.5) * (w / sconceCount);
    const cy = h * 0.6;

    // Up cone + down cone warm incandescent wash
    for (const dir of [-1, 1]) {
      const coneY = cy + dir * 48;
      const g = ectx.createRadialGradient(cx, cy + dir * 14, 4, cx, coneY, 72);
      g.addColorStop(0, 'rgba(255, 240, 205, 0.62)');
      g.addColorStop(0.35, 'rgba(255, 195, 125, 0.24)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ectx.fillStyle = g;
      ectx.fillRect(cx - 80, coneY - 80, 160, 160);

      const ag = ctx.createRadialGradient(cx, cy + dir * 14, 4, cx, coneY, 82);
      ag.addColorStop(0, 'rgba(255, 238, 202, 0.52)');
      ag.addColorStop(0.4, 'rgba(255, 185, 118, 0.2)');
      ag.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ag;
      ctx.fillRect(cx - 90, coneY - 90, 180, 180);
    }
  }

  // Matte dark velvet wainscoting with brushed gold trim bead
  ctx.fillStyle = '#0e0406';
  ctx.fillRect(0, h * 0.88, w, h * 0.12);
  ctx.fillStyle = 'rgba(218, 168, 92, 0.26)';
  ctx.fillRect(0, h * 0.88, w, 3);

  return {
    map: configureCrispTexture(new THREE.CanvasTexture(albedoCanvas), maxAnisotropy),
    emissiveMap: configureCrispTexture(new THREE.CanvasTexture(emisCanvas), maxAnisotropy),
    bumpMap: configureCrispTexture(new THREE.CanvasTexture(bumpCanvas), maxAnisotropy, true),
  };
}

/**
 * Hall 3 — Swirling crimson & warm gold luxury theatre carpet (512x512)
 */
export function createSwirlVelvetCarpetTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#520d11';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const x = (i * 73) % size;
    const y = (i * 139) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(148, 26, 30, 0.32)' : 'rgba(32, 5, 7, 0.36)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(232, 168, 96, 0.36)';
  ctx.lineWidth = 2.4;
  const rings = [
    [120, 120, 108],
    [360, 140, 126],
    [240, 340, 134],
    [80, 420, 92],
    [428, 390, 104],
    [256, 90, 88],
  ];
  for (const [cx, cy, r] of rings) {
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r - k * 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 9);
  return configureCrispTexture(tex, maxAnisotropy);
}

/**
 * Hall 2 — Crimson Atmos patterned red-and-gold architectural cinema carpet (Reference Photo 3!)
 */
export function createSpeckledCarpetTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4e0d12';
  ctx.fillRect(0, 0, size, size);

  // Tailored geometric crimson & warm champagne striped grid weave (Reference Photo 3!)
  const cell = 64;
  for (let y = 0; y < size; y += cell) {
    ctx.fillStyle = 'rgba(138, 24, 30, 0.42)';
    ctx.fillRect(0, y, size, 18);
    ctx.fillStyle = 'rgba(224, 168, 104, 0.24)';
    ctx.fillRect(0, y + 18, size, 4);
    ctx.fillStyle = 'rgba(28, 4, 6, 0.36)';
    ctx.fillRect(0, y + 40, size, 6);
  }
  for (let x = 0; x < size; x += cell) {
    ctx.fillStyle = 'rgba(128, 22, 28, 0.34)';
    ctx.fillRect(x, 0, 14, size);
    ctx.fillStyle = 'rgba(224, 168, 104, 0.16)';
    ctx.fillRect(x + 14, 0, 3, size);
  }

  for (let i = 0; i < 4200; i++) {
    const x = (i * 83 + (i % 9) * 11) % size;
    const y = (i * 151 + (i % 13) * 7) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(24, 4, 6, 0.28)' : 'rgba(180, 62, 56, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 11);
  return configureCrispTexture(tex, maxAnisotropy);
}

/**
 * Hall 1 — Dark midnight-blue woven IMAX carpet (512x512)
 */
export function createImaxCarpetTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#101526';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(46, 72, 136, 0.2)' : 'rgba(6, 9, 18, 0.34)';
    ctx.fillRect(0, y, size, 6);
  }

  for (let i = 0; i < 4200; i++) {
    const x = (i * 67) % size;
    const y = (i * 127) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 165, 240, 0.08)' : 'rgba(4, 6, 12, 0.3)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  return configureCrispTexture(tex, maxAnisotropy);
}

/**
 * High-Resolution 512x512 Seat Upholstery Stitch Map + Micro-Grain Leather/Velvet Bump Map
 * Tailored horizontal lumbar creases & double-stitched side piping (Reference Photos 1 & 4!)
 */
export function createSeatUpholsteryMaps(maxAnisotropy = 8): {
  stitchMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;

  const stitchCanvas = document.createElement('canvas');
  stitchCanvas.width = size;
  stitchCanvas.height = size;
  const sctx = stitchCanvas.getContext('2d')!;

  sctx.fillStyle = '#f6f6f6';
  sctx.fillRect(0, 0, size, size);

  // Soft bolster wrap ambient occlusion along left/right curved edges
  const sideShade = sctx.createLinearGradient(0, 0, size, 0);
  sideShade.addColorStop(0, 'rgba(0,0,0,0.34)');
  sideShade.addColorStop(0.11, 'rgba(0,0,0,0.08)');
  sideShade.addColorStop(0.22, 'rgba(255,255,255,0.07)');
  sideShade.addColorStop(0.5, 'rgba(255,255,255,0.11)');
  sideShade.addColorStop(0.78, 'rgba(255,255,255,0.07)');
  sideShade.addColorStop(0.89, 'rgba(0,0,0,0.08)');
  sideShade.addColorStop(1, 'rgba(0,0,0,0.34)');
  sctx.fillStyle = sideShade;
  sctx.fillRect(0, 0, size, size);

  // Tailored horizontal ergonomic lumbar & shoulder crease seams (Reference Photo 4!)
  const seams = [148, 268, 378];
  for (const sy of seams) {
    const seamGrad = sctx.createLinearGradient(0, sy - 11, 0, sy + 11);
    seamGrad.addColorStop(0, 'rgba(0,0,0,0)');
    seamGrad.addColorStop(0.5, 'rgba(0,0,0,0.36)');
    seamGrad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = seamGrad;
    sctx.fillRect(28, sy - 11, size - 56, 22);

    sctx.fillStyle = 'rgba(255,255,255,0.13)';
    sctx.fillRect(32, sy - 12, size - 64, 3);
  }

  // Crisp piped perimeter contour stitching along side bolsters (Reference Photo 1!)
  sctx.strokeStyle = 'rgba(0,0,0,0.28)';
  sctx.setLineDash([7, 5]);
  sctx.lineWidth = 2.4;
  for (const sx of [46, size - 46]) {
    sctx.beginPath();
    sctx.moveTo(sx, 20);
    sctx.lineTo(sx, size - 20);
    sctx.stroke();
  }

  // Linear Micro-Grain Leather / Plush Velvet Bump Map (512x512)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 8200; i++) {
    const gx = (i * 73 + (i % 23) * 11) % size;
    const gy = (i * 131 + (i % 19) * 13) % size;
    const lum = i % 2 === 0 ? 142 : 114;
    bctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    bctx.fillRect(gx, gy, 2, 2);
  }

  for (const sy of seams) {
    const g = bctx.createLinearGradient(0, sy - 10, 0, sy + 10);
    g.addColorStop(0, 'rgba(128,128,128,0)');
    g.addColorStop(0.5, 'rgba(36,36,36,0.9)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = g;
    bctx.fillRect(28, sy - 10, size - 56, 20);
  }

  const stitchMap = configureCrispTexture(new THREE.CanvasTexture(stitchCanvas), maxAnisotropy);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  configureCrispTexture(bumpMap, maxAnisotropy, true);

  return { stitchMap, bumpMap };
}

export function createExitSignTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#051f12';
  ctx.fillRect(0, 0, 256, 96);

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = '#86efac';
  ctx.font = '800 46px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 128, 50);

  return configureCrispTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createRowBadgeTexture(
  label: string,
  accentHex = '#f8d28c',
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#121218';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#f8f5ef';
  ctx.font = '700 64px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 67);

  return configureCrispTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export interface DynamicScreenRenderer {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  setImage: (url: string, title: string, format: string, accentHex: string) => void;
  updateFrame: (elapsedSeconds: number, playing: boolean) => void;
  dispose: () => void;
}

export function createDynamicScreenRenderer(maxAnisotropy = 8): DynamicScreenRenderer {
  // Crisp mipmapped CinemaScope screen texture (1024x442) — zero shimmering at any viewing distance
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 442;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(Math.max(maxAnisotropy, 1), 16);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;

  let currentImg: HTMLImageElement | null = null;
  let currentTitle = 'Solaris Drift';
  let currentFormat = 'IMAX 70mm Laser';
  let currentAccent = '#e5a93c';
  let switchTimestamp = 0;
  let hasDrawnPaused = false;

  const drawFallbackFrame = (t: number) => {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#0a0f22');
    grad.addColorStop(0.5, '#191426');
    grad.addColorStop(1, '#261a14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cx = canvas.width * (0.5 + Math.sin(t * 0.25) * 0.08);
    const cy = canvas.height * 0.5;
    const rad = ctx.createRadialGradient(cx, cy, 16, cx, cy, 380);
    rad.addColorStop(0, 'rgba(235, 178, 86, 0.38)');
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const renderCanvas = (elapsedSeconds: number, playing: boolean) => {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, w, h);

    if (currentImg && currentImg.complete && currentImg.naturalWidth > 0) {
      const motionT = playing ? elapsedSeconds : 0;
      const zoom = 1.05 + Math.sin(motionT * 0.14) * 0.032;
      const panX = Math.sin(motionT * 0.1) * 14;
      const panY = Math.cos(motionT * 0.08) * 8;

      const imgAspect = currentImg.naturalWidth / currentImg.naturalHeight;
      const targetAspect = w / h;

      let drawW = w * zoom;
      let drawH = h * zoom;
      if (imgAspect > targetAspect) {
        drawW = drawH * imgAspect;
      } else {
        drawH = drawW / imgAspect;
      }

      const dx = (w - drawW) / 2 + panX;
      const dy = (h - drawH) / 2 + panY;
      ctx.drawImage(currentImg, dx, dy, drawW, drawH);
    } else {
      drawFallbackFrame(elapsedSeconds);
    }

    const bottomGrad = ctx.createLinearGradient(0, h - 108, 0, h);
    bottomGrad.addColorStop(0, 'rgba(0,0,0,0)');
    bottomGrad.addColorStop(1, 'rgba(4,4,8,0.84)');
    ctx.fillStyle = bottomGrad;
    ctx.fillRect(0, h - 108, w, 108);

    const sinceSwitch = Math.max(0, performance.now() / 1000 - switchTimestamp);
    const titleAlpha = sinceSwitch < 4 ? 0.94 : 0.68;

    ctx.save();
    ctx.globalAlpha = titleAlpha;
    ctx.fillStyle = '#f8f5ef';
    ctx.font = '600 36px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(currentTitle, 34, h - 34);

    ctx.fillStyle = currentAccent;
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(`${currentFormat}  ·  NOW PROJECTING`, 36, h - 16);
    ctx.restore();

    const progress = playing ? (elapsedSeconds % 24) / 24 : 0.34;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(34, h - 6, w - 68, 3);
    ctx.fillStyle = currentAccent;
    ctx.fillRect(34, h - 6, (w - 68) * progress, 3);

    texture.needsUpdate = true;
  };

  return {
    canvas,
    texture,
    setImage(url: string, title: string, format: string, accentHex: string) {
      currentTitle = title;
      currentFormat = format;
      currentAccent = accentHex;
      switchTimestamp = performance.now() / 1000;
      hasDrawnPaused = false;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        currentImg = img;
        hasDrawnPaused = false;
        renderCanvas(0, true);
      };
      img.onerror = () => {
        currentImg = null;
        renderCanvas(0, true);
      };
      img.src = url;
      renderCanvas(0, true);
    },
    updateFrame(elapsedSeconds: number, playing: boolean) {
      if (!playing) {
        if (!hasDrawnPaused) {
          renderCanvas(elapsedSeconds, false);
          hasDrawnPaused = true;
        }
        return;
      }
      hasDrawnPaused = false;
      renderCanvas(elapsedSeconds, true);
    },
    dispose() {
      texture.dispose();
    },
  };
}
