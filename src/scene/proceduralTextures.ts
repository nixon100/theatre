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
 * Dark acoustic ceiling tile grid (like modern IMAX & Dolby Atmos ceilings)
 */
export function createAcousticCeilingTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0a0b10';
  ctx.fillRect(0, 0, 256, 256);

  const tiles = 6;
  const step = 256 / tiles;
  ctx.strokeStyle = 'rgba(130, 165, 220, 0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(256, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 6);
  tex.anisotropy = Math.min(maxAnisotropy, 4);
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
  const w = 1024;
  const h = 384;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#070b1a');
  bgGrad.addColorStop(0.55, '#0b1228');
  bgGrad.addColorStop(1, '#050711');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const slatSpacing = 44;
  for (let x = -h; x < w + h; x += slatSpacing) {
    const slatGrad = ctx.createLinearGradient(x, 0, x + slatSpacing, 0);
    slatGrad.addColorStop(0, '#0c1530');
    slatGrad.addColorStop(0.45, '#14224a');
    slatGrad.addColorStop(1, '#060a18');
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h * 0.56, 0);
    ctx.lineTo(x + h * 0.56 + slatSpacing - 6, 0);
    ctx.lineTo(x + slatSpacing - 6, h);
    ctx.closePath();
    ctx.fillStyle = slatGrad;
    ctx.fill();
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
    targetCtx.strokeStyle = 'rgba(37, 99, 235, 0.36)';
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
    targetCtx.lineWidth = Math.max(1.2, coreWidth * 0.42);
    targetCtx.beginPath();
    targetCtx.moveTo(x1, y1);
    targetCtx.lineTo(x2, y2);
    targetCtx.stroke();
    targetCtx.restore();
  };

  for (let i = 0; i < 15; i++) {
    const startX = 74 + i * 68;
    const xBottom = startX - 125;
    const xTop = startX + 90;
    drawGlowLine(ctx, xBottom, h - 18, xTop, 12, 3.4, 16);
    drawGlowLine(ectx, xBottom, h - 18, xTop, 12, 4.2, 20);
  }

  const drawSign = (targetCtx: CanvasRenderingContext2D, isEmissive: boolean) => {
    targetCtx.save();
    targetCtx.font = '800 88px "Plus Jakarta Sans", sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    const cx = w * 0.32;
    const cy = h * 0.43;

    if (!isEmissive) {
      targetCtx.fillStyle = 'rgba(5, 9, 22, 0.72)';
      targetCtx.fillRect(cx - 148, cy - 48, 296, 96);
    }

    targetCtx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
    targetCtx.lineWidth = isEmissive ? 12 : 10;
    targetCtx.strokeText('IMAX', cx, cy);

    targetCtx.strokeStyle = isEmissive ? '#93c5fd' : '#60a5fa';
    targetCtx.lineWidth = isEmissive ? 4.5 : 3.8;
    targetCtx.strokeText('IMAX', cx, cy);

    targetCtx.strokeStyle = '#e0f2fe';
    targetCtx.lineWidth = 1.6;
    targetCtx.strokeText('IMAX', cx, cy);
    targetCtx.restore();
  };

  drawSign(ctx, false);
  drawSign(ectx, true);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(maxAnisotropy, 4);
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = Math.min(maxAnisotropy, 4);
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
  const w = 1024;
  const h = 384;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#36060d');
  grad.addColorStop(0.28, '#7a0c1c');
  grad.addColorStop(0.68, '#690917');
  grad.addColorStop(0.86, '#28060a');
  grad.addColorStop(1, '#12080a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#140f11';
  ctx.fillRect(0, h * 0.84, w, h * 0.16);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const strandCount = 22;
  const drawWaves = (targetCtx: CanvasRenderingContext2D, isEmissive: boolean) => {
    targetCtx.save();
    for (let s = 0; s < strandCount; s++) {
      const t = s / (strandCount - 1);
      targetCtx.beginPath();
      for (let px = 0; px <= w; px += 12) {
        const u = px / w;
        const mainWave = Math.sin(u * Math.PI * 3.1 + t * 1.45) * 72;
        const secondaryWave = Math.cos(u * Math.PI * 5.2 - t * 2.1) * 28;
        const envelope = 0.55 + 0.45 * Math.sin(u * Math.PI * 2.0 + 0.6);
        const offsetSpread = (t - 0.5) * 108 * envelope;
        const y = h * 0.46 + mainWave * 0.72 + secondaryWave * 0.48 + offsetSpread;
        if (px === 0) targetCtx.moveTo(px, y);
        else targetCtx.lineTo(px, y);
      }

      const alpha = isEmissive
        ? 0.32 + Math.sin(t * Math.PI) * 0.46
        : 0.38 + Math.sin(t * Math.PI) * 0.45;
      targetCtx.strokeStyle = isEmissive
        ? `rgba(255, 195, 200, ${alpha.toFixed(2)})`
        : `rgba(255, 215, 218, ${alpha.toFixed(2)})`;
      targetCtx.lineWidth = s % 5 === 0 ? 1.8 : 1.05;
      targetCtx.stroke();
    }
    targetCtx.restore();
  };

  drawWaves(ctx, false);
  drawWaves(ectx, true);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(maxAnisotropy, 4);
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = Math.min(maxAnisotropy, 4);
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

/**
 * Photo 3 — Faceted Triangular Crimson Acoustic Panels + Pinpoint Ruby LED Starbursts
 * Baked into ultra-fast albedo + emissive maps (2 draw calls total instead of 130+ meshes/sprites!)
 */
export function createVelvetFacetedWallMaps(maxAnisotropy = 4): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 384;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  ctx.fillStyle = '#120709';
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // 5 architectural faceted panel bays along the wall length
  const bayCount = 5;
  const bayW = w / bayCount;
  const panelTop = 26;
  const panelBot = h - 54;

  for (let i = 0; i < bayCount; i++) {
    const x0 = i * bayW + 8;
    const x1 = (i + 1) * bayW - 8;
    const mx = (x0 + x1) / 2;
    const my = (panelTop + panelBot) / 2;

    // 4 subtle tonal crimson acoustic triangles per bay (Photo 3!)
    const tris: Array<{ pts: [number, number][]; col: string }> = [
      { pts: [[x0, panelTop], [x1, panelTop], [mx + 14, my - 12]], col: i % 2 === 0 ? '#6e1e23' : '#63191e' },
      { pts: [[x0, panelTop], [mx + 14, my - 12], [x0, panelBot]], col: i % 2 === 0 ? '#5c171c' : '#6a1c21' },
      { pts: [[x1, panelTop], [x1, panelBot], [mx + 14, my - 12]], col: i % 2 === 0 ? '#541419' : '#5e181d' },
      { pts: [[x0, panelBot], [mx + 14, my - 12], [x1, panelBot]], col: i % 2 === 0 ? '#661a1f' : '#58151a' },
    ];

    for (const tri of tris) {
      ctx.beginPath();
      ctx.moveTo(tri.pts[0][0], tri.pts[0][1]);
      ctx.lineTo(tri.pts[1][0], tri.pts[1][1]);
      ctx.lineTo(tri.pts[2][0], tri.pts[2][1]);
      ctx.closePath();
      ctx.fillStyle = tri.col;
      ctx.fill();
      ctx.strokeStyle = '#090406';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // Additional crisp diagonal architectural seam across each bay
    ctx.strokeStyle = '#090406';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, panelTop + 55);
    ctx.lineTo(x1, panelBot - 45);
    ctx.stroke();

    // Pinpoint Ruby-Red LED Starburst Nodes at panel vertices (zero sprite overdraw!)
    const nodes: [number, number][] = [
      [mx + 14, my - 12],
      [x0 + (x1 - x0) * 0.28, panelTop + 68],
      [x0 + (x1 - x0) * 0.74, panelTop + 92],
      [x0 + (x1 - x0) * 0.32, panelBot - 64],
      [x0 + (x1 - x0) * 0.76, panelBot - 52],
    ];

    for (const [nx, ny] of nodes) {
      const drawStar = (targetCtx: CanvasRenderingContext2D, radius: number) => {
        const g = targetCtx.createRadialGradient(nx, ny, 1, nx, ny, radius);
        g.addColorStop(0, 'rgba(255, 240, 240, 1)');
        g.addColorStop(0.16, 'rgba(255, 58, 72, 0.95)');
        g.addColorStop(0.45, 'rgba(230, 24, 38, 0.36)');
        g.addColorStop(1, 'rgba(200, 0, 20, 0)');
        targetCtx.fillStyle = g;
        targetCtx.fillRect(nx - radius, ny - radius, radius * 2, radius * 2);

        // 4-point optical lens flare cross
        targetCtx.strokeStyle = 'rgba(255, 160, 165, 0.65)';
        targetCtx.lineWidth = 1.4;
        targetCtx.beginPath();
        targetCtx.moveTo(nx - radius * 0.75, ny);
        targetCtx.lineTo(nx + radius * 0.75, ny);
        targetCtx.moveTo(nx, ny - radius * 0.75);
        targetCtx.lineTo(nx, ny + radius * 0.75);
        targetCtx.stroke();
      };

      drawStar(ctx, 26);
      drawStar(ectx, 30);
    }
  }

  // Dark acoustic wainscoting band along bottom
  ctx.fillStyle = '#0e0709';
  ctx.fillRect(0, h - 46, w, 46);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(maxAnisotropy, 4);
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = Math.min(maxAnisotropy, 4);
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

/**
 * Photo 3 — Swirling crimson & warm gold luxury theatre carpet
 */
export function createSwirlVelvetCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5f1215';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(140, 28, 30, 0.35)' : 'rgba(42, 6, 8, 0.35)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(235, 165, 95, 0.42)';
  ctx.lineWidth = 1.6;
  const rings = [
    [60, 60, 54],
    [180, 70, 64],
    [120, 170, 68],
    [40, 210, 46],
    [214, 195, 52],
    [128, 45, 44],
  ];
  for (const [cx, cy, r] of rings) {
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r - k * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 9);
  tex.anisotropy = Math.min(maxAnisotropy, 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photo 2 — Lush speckled warm charcoal-taupe stadium carpet
 */
export function createSpeckledCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d2623';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 59 + (i % 7) * 7) % 256;
    const y = (i * 101 + (i % 11) * 5) % 256;
    const tone = i % 4;
    if (tone === 0) ctx.fillStyle = 'rgba(130, 112, 98, 0.25)';
    else if (tone === 1) ctx.fillStyle = 'rgba(85, 72, 62, 0.28)';
    else if (tone === 2) ctx.fillStyle = 'rgba(20, 16, 15, 0.32)';
    else ctx.fillStyle = 'rgba(165, 145, 128, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  tex.anisotropy = Math.min(maxAnisotropy, 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photo 1 — Dark midnight-blue striped IMAX carpet & brushed front floor
 */
export function createImaxCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111524';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(40, 62, 118, 0.16)' : 'rgba(8, 10, 18, 0.32)';
    ctx.fillRect(0, y, 256, 4);
  }

  for (let i = 0; i < 1200; i++) {
    const x = (i * 47) % 256;
    const y = (i * 89) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 160, 235, 0.08)' : 'rgba(4, 6, 12, 0.3)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  tex.anisotropy = Math.min(maxAnisotropy, 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural Seat Upholstery Micro-Grain Bump Map + Tufted Stitching Map
 */
export function createSeatUpholsteryMaps(maxAnisotropy = 4): {
  stitchMap: THREE.CanvasTexture;
} {
  const size = 128;
  const stitchCanvas = document.createElement('canvas');
  stitchCanvas.width = size;
  stitchCanvas.height = size;
  const sctx = stitchCanvas.getContext('2d')!;

  sctx.fillStyle = '#f2f2f2';
  sctx.fillRect(0, 0, size, size);

  const sideShade = sctx.createLinearGradient(0, 0, size, 0);
  sideShade.addColorStop(0, 'rgba(0,0,0,0.24)');
  sideShade.addColorStop(0.16, 'rgba(255,255,255,0.06)');
  sideShade.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  sideShade.addColorStop(0.84, 'rgba(255,255,255,0.06)');
  sideShade.addColorStop(1, 'rgba(0,0,0,0.24)');
  sctx.fillStyle = sideShade;
  sctx.fillRect(0, 0, size, size);

  const seams = [32, 64, 94];
  for (const sy of seams) {
    const seamGrad = sctx.createLinearGradient(0, sy - 4, 0, sy + 4);
    seamGrad.addColorStop(0, 'rgba(0,0,0,0)');
    seamGrad.addColorStop(0.5, 'rgba(0,0,0,0.28)');
    seamGrad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = seamGrad;
    sctx.fillRect(8, sy - 4, size - 16, 8);
  }

  const stitchMap = new THREE.CanvasTexture(stitchCanvas);
  stitchMap.colorSpace = THREE.SRGBColorSpace;
  stitchMap.anisotropy = Math.min(maxAnisotropy, 4);
  stitchMap.needsUpdate = true;

  return { stitchMap };
}

export function createExitSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#071f14';
  ctx.fillRect(0, 0, 192, 72);

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 186, 66);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 96, 38);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createRowBadgeTexture(label: string, accentHex = '#f8d28c'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#121218';
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 56, 56);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#f8f5ef';
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 32, 34);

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
  // Compact GPU-friendly cinema canvas (640x276 = 75% less upload bandwidth, crisp with LinearFilter)
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 276;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 4);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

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
    const rad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 240);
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
      const zoom = 1.05 + Math.sin(motionT * 0.14) * 0.032;
      const panX = Math.sin(motionT * 0.1) * 9;
      const panY = Math.cos(motionT * 0.08) * 5;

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

    const bottomGrad = ctx.createLinearGradient(0, h - 68, 0, h);
    bottomGrad.addColorStop(0, 'rgba(0,0,0,0)');
    bottomGrad.addColorStop(1, 'rgba(4,4,8,0.82)');
    ctx.fillStyle = bottomGrad;
    ctx.fillRect(0, h - 68, w, 68);

    const sinceSwitch = Math.max(0, performance.now() / 1000 - switchTimestamp);
    const titleAlpha = sinceSwitch < 4 ? 0.94 : 0.65;

    ctx.save();
    ctx.globalAlpha = titleAlpha;
    ctx.fillStyle = '#f8f5ef';
    ctx.font = '600 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(currentTitle, 22, h - 22);

    ctx.fillStyle = currentAccent;
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.fillText(`${currentFormat}  ·  NOW PROJECTING`, 23, h - 10);
    ctx.restore();

    const progress = playing ? (elapsedSeconds % 24) / 24 : 0.34;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(22, h - 4, w - 44, 2);
    ctx.fillStyle = currentAccent;
    ctx.fillRect(22, h - 4, (w - 44) * progress, 2);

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
