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

/**
 * Dark acoustic ceiling tile grid (like modern IMAX & Dolby Atmos ceilings)
 */
export function createAcousticCeilingTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0a0b10';
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 8;
  const step = 512 / tiles;
  ctx.strokeStyle = 'rgba(130, 165, 220, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(512, i * step);
    ctx.stroke();
  }

  // Subtle acoustic micro-perforation grain
  for (let i = 0; i < 1600; i++) {
    const x = (i * 53) % 512;
    const y = (i * 97) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.35)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 6);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photo 1 — Electric-Blue IMAX diagonal slatted acoustic wall with glowing LED ribs & IMAX architectural sign
 */
export function createImaxWallMaps(maxAnisotropy = 4): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 1536;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  // Base deep midnight acoustic felt
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#070b1a');
  bgGrad.addColorStop(0.55, '#0b1228');
  bgGrad.addColorStop(1, '#050711');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Diagonal architectural acoustic slats across the wall
  const slatSpacing = 62;
  for (let x = -h; x < w + h; x += slatSpacing) {
    // Raised angled panel facet
    const slatGrad = ctx.createLinearGradient(x, 0, x + slatSpacing, 0);
    slatGrad.addColorStop(0, '#0c1530');
    slatGrad.addColorStop(0.45, '#132147');
    slatGrad.addColorStop(1, '#060a18');
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h * 0.56, 0);
    ctx.lineTo(x + h * 0.56 + slatSpacing - 8, 0);
    ctx.lineTo(x + slatSpacing - 8, h);
    ctx.closePath();
    ctx.fillStyle = slatGrad;
    ctx.fill();
  }

  // Luminous diagonal electric-blue LED rib strips (matching Photo 1!)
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
    targetCtx.strokeStyle = 'rgba(37, 99, 235, 0.32)';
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

    targetCtx.strokeStyle = '#e0f2fe';
    targetCtx.lineWidth = Math.max(1.5, coreWidth * 0.42);
    targetCtx.beginPath();
    targetCtx.moveTo(x1, y1);
    targetCtx.lineTo(x2, y2);
    targetCtx.stroke();
    targetCtx.restore();
  };

  for (let i = 0; i < 16; i++) {
    const startX = 110 + i * 96;
    const xBottom = startX - 180;
    const xTop = startX + 125;
    drawGlowLine(ctx, xBottom, h - 24, xTop, 16, 4.5, 22);
    drawGlowLine(ectx, xBottom, h - 24, xTop, 16, 5.5, 26);
  }

  // Crisp luminous outlined "IMAX" emblem near front third of wall
  const drawSign = (targetCtx: CanvasRenderingContext2D, isEmissive: boolean) => {
    targetCtx.save();
    targetCtx.font = '800 124px "Plus Jakarta Sans", sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    const cx = w * 0.32;
    const cy = h * 0.43;

    // Subtle dark acoustic backing behind letters for contrast
    if (!isEmissive) {
      targetCtx.fillStyle = 'rgba(5, 9, 22, 0.72)';
      targetCtx.fillRect(cx - 210, cy - 68, 420, 136);
    }

    targetCtx.shadowColor = '#3b82f6';
    targetCtx.shadowBlur = isEmissive ? 28 : 18;
    targetCtx.strokeStyle = isEmissive ? '#93c5fd' : '#60a5fa';
    targetCtx.lineWidth = isEmissive ? 6 : 5;
    targetCtx.strokeText('IMAX', cx, cy);

    targetCtx.shadowBlur = 0;
    targetCtx.strokeStyle = '#e0f2fe';
    targetCtx.lineWidth = 2.2;
    targetCtx.strokeText('IMAX', cx, cy);
    targetCtx.restore();
  };

  drawSign(ctx, false);
  drawSign(ectx, true);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(maxAnisotropy, 8);
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = Math.min(maxAnisotropy, 8);
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

/**
 * Photo 2 — Deep crimson acoustic wall with flowing luminous acoustic wave ribbons (side & rear walls)
 */
export function createAtmosWaveWallMaps(maxAnisotropy = 4): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 1536;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  // Rich theater-crimson gradient wall
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#36060d');
  grad.addColorStop(0.28, '#7a0c1c');
  grad.addColorStop(0.68, '#690917');
  grad.addColorStop(0.86, '#28060a');
  grad.addColorStop(1, '#12080a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Dark acoustic wainscoting band along lower wall
  ctx.fillStyle = '#140f11';
  ctx.fillRect(0, h * 0.84, w, h * 0.16);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Flowing multi-strand acoustic wave mesh (matching Photo 2!)
  const strandCount = 26;
  const drawWaves = (targetCtx: CanvasRenderingContext2D, isEmissive: boolean) => {
    targetCtx.save();
    for (let s = 0; s < strandCount; s++) {
      const t = s / (strandCount - 1);
      targetCtx.beginPath();
      for (let px = 0; px <= w; px += 12) {
        const u = px / w;
        const mainWave = Math.sin(u * Math.PI * 3.1 + t * 1.45) * 95;
        const secondaryWave = Math.cos(u * Math.PI * 5.2 - t * 2.1) * 38;
        const envelope = 0.55 + 0.45 * Math.sin(u * Math.PI * 2.0 + 0.6);
        const offsetSpread = (t - 0.5) * 145 * envelope;
        const y = h * 0.46 + mainWave * 0.72 + secondaryWave * 0.48 + offsetSpread;
        if (px === 0) targetCtx.moveTo(px, y);
        else targetCtx.lineTo(px, y);
      }

      const alpha = isEmissive
        ? 0.28 + Math.sin(t * Math.PI) * 0.42
        : 0.35 + Math.sin(t * Math.PI) * 0.45;
      targetCtx.strokeStyle = isEmissive
        ? `rgba(255, 195, 200, ${alpha.toFixed(2)})`
        : `rgba(255, 215, 218, ${alpha.toFixed(2)})`;
      targetCtx.lineWidth = s % 5 === 0 ? 2.1 : 1.15;
      targetCtx.stroke();
    }
    targetCtx.restore();
  };

  drawWaves(ctx, false);
  drawWaves(ectx, true);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(maxAnisotropy, 8);
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = Math.min(maxAnisotropy, 8);
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

/**
 * Photo 3 — Swirling crimson & warm gold luxury theatre carpet
 */
export function createSwirlVelvetCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5f1215';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle fiber mottling
  for (let i = 0; i < 3200; i++) {
    const x = (i * 71) % 512;
    const y = (i * 139) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(140, 28, 30, 0.35)' : 'rgba(42, 6, 8, 0.35)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Sweeping interlocking gold-orange architectural carpet arcs
  ctx.strokeStyle = 'rgba(235, 165, 95, 0.38)';
  ctx.lineWidth = 2.6;
  const rings = [
    [120, 120, 110],
    [360, 140, 130],
    [240, 340, 140],
    [80, 420, 95],
    [430, 390, 105],
    [256, 90, 88],
  ];
  for (const [cx, cy, r] of rings) {
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r - k * 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 9);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photo 2 — Lush speckled warm charcoal-taupe stadium carpet
 */
export function createSpeckledCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d2623';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = (i * 89 + (i % 7) * 13) % 512;
    const y = (i * 151 + (i % 11) * 9) % 512;
    const tone = i % 4;
    if (tone === 0) ctx.fillStyle = 'rgba(130, 112, 98, 0.25)';
    else if (tone === 1) ctx.fillStyle = 'rgba(85, 72, 62, 0.28)';
    else if (tone === 2) ctx.fillStyle = 'rgba(20, 16, 15, 0.32)';
    else ctx.fillStyle = 'rgba(165, 145, 128, 0.14)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photo 1 — Dark midnight-blue striped IMAX carpet & brushed front floor
 */
export function createImaxCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111524';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(40, 62, 118, 0.16)' : 'rgba(8, 10, 18, 0.32)';
    ctx.fillRect(0, y, 512, 8);
  }

  for (let i = 0; i < 4200; i++) {
    const x = (i * 67) % 512;
    const y = (i * 127) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 160, 235, 0.08)' : 'rgba(4, 6, 12, 0.3)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural Seat Upholstery Micro-Grain Bump Map + Tufted Stitching Map
 * Makes leather & velvet seats catch real specular highlights along pleats and bolsters!
 */
export function createSeatUpholsteryMaps(maxAnisotropy = 4): {
  stitchMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const stitchCanvas = document.createElement('canvas');
  stitchCanvas.width = size;
  stitchCanvas.height = size;
  const sctx = stitchCanvas.getContext('2d')!;

  // Soft neutral white base so per-instance color multiplies cleanly
  sctx.fillStyle = '#f2f2f2';
  sctx.fillRect(0, 0, size, size);

  // Subtle vertical side bolster shadow shading & horizontal tufted pleats
  const sideShade = sctx.createLinearGradient(0, 0, size, 0);
  sideShade.addColorStop(0, 'rgba(0,0,0,0.22)');
  sideShade.addColorStop(0.14, 'rgba(255,255,255,0.06)');
  sideShade.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  sideShade.addColorStop(0.86, 'rgba(255,255,255,0.06)');
  sideShade.addColorStop(1, 'rgba(0,0,0,0.22)');
  sctx.fillStyle = sideShade;
  sctx.fillRect(0, 0, size, size);

  // Horizontal stitched cushion seams
  const seams = [64, 128, 188];
  for (const sy of seams) {
    const seamGrad = sctx.createLinearGradient(0, sy - 8, 0, sy + 8);
    seamGrad.addColorStop(0, 'rgba(0,0,0,0)');
    seamGrad.addColorStop(0.5, 'rgba(0,0,0,0.28)');
    seamGrad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = seamGrad;
    sctx.fillRect(14, sy - 8, size - 28, 16);
  }

  // Leather / velvet micro-grain bump texture (linear grayscale)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6000; i++) {
    const x = (i * 47 + (i % 13) * 5) % size;
    const y = (i * 101 + (i % 17) * 3) % size;
    const v = 112 + (i % 34);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2, 2);
  }
  // Pressed horizontal tuft grooves in bump map
  for (const sy of seams) {
    bctx.fillStyle = '#383838';
    bctx.fillRect(12, sy - 2, size - 24, 4);
  }

  const stitchMap = new THREE.CanvasTexture(stitchCanvas);
  stitchMap.colorSpace = THREE.SRGBColorSpace;
  stitchMap.anisotropy = Math.min(maxAnisotropy, 8);
  stitchMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  return { stitchMap, bumpMap };
}

/**
 * Soft radial optical glow sprite texture (for Photo 3 ruby LED starbursts & downlights)
 */
export function createOpticalStarburstTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft optical halo
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
  halo.addColorStop(0.16, 'rgba(255, 220, 220, 0.85)');
  halo.addColorStop(0.42, 'rgba(255, 90, 90, 0.25)');
  halo.addColorStop(1, 'rgba(255, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Subtle 4-point optical diffraction cross (just like Photo 3!)
  ctx.strokeStyle = 'rgba(255, 230, 230, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy);
  ctx.lineTo(cx + 46, cy);
  ctx.moveTo(cx, cy - 46);
  ctx.lineTo(cx, cy + 46);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createExitSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#071f14';
  ctx.fillRect(0, 0, 256, 96);

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 128, 50);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createRowBadgeTexture(label: string, accentHex = '#f8d28c'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#121218';
  ctx.fillRect(0, 0, 96, 96);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 84, 84);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#f8f5ef';
  ctx.font = '600 48px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 48, 51);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export interface DynamicScreenRenderer {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  setImage: (url: string, title: string, format: string, accentHex: string) => void;
  updateFrame: (elapsedSeconds: number, playing: boolean) => void;
  dispose: () => void;
}

export function createDynamicScreenRenderer(maxAnisotropy = 4): DynamicScreenRenderer {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 552;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  let currentImg: HTMLImageElement | null = null;
  let currentTitle = 'Solaris Drift';
  let currentFormat = 'IMAX 70mm Laser';
  let currentAccent = '#e5a93c';
  let switchTimestamp = 0;

  const drawFallbackFrame = (t: number) => {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#0a0f22');
    grad.addColorStop(0.5, '#191426');
    grad.addColorStop(1, '#261a14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cx = canvas.width * (0.5 + Math.sin(t * 0.25) * 0.08);
    const cy = canvas.height * 0.5;
    const rad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 480);
    rad.addColorStop(0, 'rgba(235, 178, 86, 0.35)');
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
      const zoom = 1.05 + Math.sin(motionT * 0.14) * 0.035;
      const panX = Math.sin(motionT * 0.1) * 18;
      const panY = Math.cos(motionT * 0.08) * 10;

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

    // Subtle cinema lens vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.38, w / 2, h / 2, w * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (playing) {
      const sweepX = ((elapsedSeconds * 44) % (w + 360)) - 180;
      const sheen = ctx.createLinearGradient(sweepX - 140, 0, sweepX + 140, 0);
      sheen.addColorStop(0, 'rgba(255,245,225,0)');
      sheen.addColorStop(0.5, 'rgba(255,245,225,0.03)');
      sheen.addColorStop(1, 'rgba(255,245,225,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
    }

    const sinceSwitch = Math.max(0, performance.now() / 1000 - switchTimestamp);
    const titleAlpha = sinceSwitch < 4 ? 0.92 : 0.58;
    const bottomGrad = ctx.createLinearGradient(0, h - 130, 0, h);
    bottomGrad.addColorStop(0, 'rgba(0,0,0,0)');
    bottomGrad.addColorStop(1, 'rgba(4,4,8,0.78)');
    ctx.fillStyle = bottomGrad;
    ctx.fillRect(0, h - 130, w, 130);

    ctx.save();
    ctx.globalAlpha = titleAlpha;
    ctx.fillStyle = '#f8f5ef';
    ctx.font = '600 40px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(currentTitle, 44, h - 42);

    ctx.fillStyle = currentAccent;
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillText(`${currentFormat}  ·  NOW PROJECTING`, 46, h - 18);
    ctx.restore();

    const progress = playing ? (elapsedSeconds % 24) / 24 : 0.34;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(44, h - 6, w - 88, 2);
    ctx.fillStyle = currentAccent;
    ctx.fillRect(44, h - 6, (w - 88) * progress, 2);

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

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        currentImg = img;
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
      renderCanvas(elapsedSeconds, playing);
    },
    dispose() {
      texture.dispose();
    },
  };
}
