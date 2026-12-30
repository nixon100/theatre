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
 * Dark acoustic ceiling tile grid with fine micro-perforation grain (IMAX & Dolby Atmos ceilings)
 */
export function createAcousticCeilingTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090a10';
  ctx.fillRect(0, 0, size, size);

  // Subtle acoustic panel micro-perforation texture
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let y = 8; y < size; y += 16) {
    for (let x = 8; x < size; x += 16) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tiles = 6;
  const step = size / tiles;
  ctx.strokeStyle = 'rgba(130, 165, 220, 0.18)';
  ctx.lineWidth = 2.2;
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
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 6);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hall 1 — Electric-Blue Cobalt IMAX diagonal slatted acoustic wall with luminous LED ribs & IMAX architectural sign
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

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#070c1e');
  bgGrad.addColorStop(0.5, '#0d1734');
  bgGrad.addColorStop(1, '#040712');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Sculpted diagonal acoustic slats with light-catching bevel highlight
  const slatSpacing = 62;
  for (let x = -h; x < w + h; x += slatSpacing) {
    const slatGrad = ctx.createLinearGradient(x, 0, x + slatSpacing, 0);
    slatGrad.addColorStop(0, '#0b1430');
    slatGrad.addColorStop(0.38, '#172959');
    slatGrad.addColorStop(0.62, '#1f3775');
    slatGrad.addColorStop(0.88, '#0c1530');
    slatGrad.addColorStop(1, '#040713');
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h * 0.56, 0);
    ctx.lineTo(x + h * 0.56 + slatSpacing - 8, 0);
    ctx.lineTo(x + slatSpacing - 8, h);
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
    targetCtx.strokeStyle = 'rgba(37, 99, 235, 0.22)';
    targetCtx.lineWidth = glowWidth * 1.55;
    targetCtx.beginPath();
    targetCtx.moveTo(x1, y1);
    targetCtx.lineTo(x2, y2);
    targetCtx.stroke();

    targetCtx.strokeStyle = 'rgba(59, 130, 246, 0.48)';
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

  for (let i = 0; i < 16; i++) {
    const startX = 104 + i * 96;
    const xBottom = startX - 172;
    const xTop = startX + 124;
    drawGlowLine(ctx, xBottom, h - 22, xTop, 16, 4.6, 22);
    drawGlowLine(ectx, xBottom, h - 22, xTop, 16, 5.6, 28);
  }

  const drawSign = (targetCtx: CanvasRenderingContext2D, isEmissive: boolean) => {
    targetCtx.save();
    targetCtx.font = '800 124px "Plus Jakarta Sans", sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    const cx = w * 0.32;
    const cy = h * 0.43;

    if (!isEmissive) {
      targetCtx.fillStyle = 'rgba(5, 9, 22, 0.78)';
      targetCtx.fillRect(cx - 210, cy - 68, 420, 136);
    }

    targetCtx.strokeStyle = 'rgba(59, 130, 246, 0.36)';
    targetCtx.lineWidth = isEmissive ? 18 : 14;
    targetCtx.strokeText('IMAX', cx, cy);

    targetCtx.strokeStyle = isEmissive ? '#93c5fd' : '#60a5fa';
    targetCtx.lineWidth = isEmissive ? 6.2 : 5.2;
    targetCtx.strokeText('IMAX', cx, cy);

    targetCtx.strokeStyle = '#f0f9ff';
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
 * Hall 2 — Deep Crimson Atmos acoustic wall with flowing luminous silk-wave acoustic ribbons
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

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#30050b');
  grad.addColorStop(0.24, '#840d1e');
  grad.addColorStop(0.65, '#6d0918');
  grad.addColorStop(0.84, '#240509');
  grad.addColorStop(1, '#10080a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine vertical acoustic ribbing across crimson felt
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let x = 0; x < w; x += 12) {
    ctx.fillRect(x, 0, 3, h * 0.84);
  }

  // Dark acoustic wainscoting
  ctx.fillStyle = '#130e10';
  ctx.fillRect(0, h * 0.84, w, h * 0.16);
  ctx.fillStyle = 'rgba(255, 190, 195, 0.18)';
  ctx.fillRect(0, h * 0.84, w, 3);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const strandCount = 28;
  const drawWaves = (targetCtx: CanvasRenderingContext2D, isEmissive: boolean) => {
    targetCtx.save();
    for (let s = 0; s < strandCount; s++) {
      const t = s / (strandCount - 1);
      targetCtx.beginPath();
      for (let px = 0; px <= w; px += 10) {
        const u = px / w;
        const mainWave = Math.sin(u * Math.PI * 3.1 + t * 1.45) * 96;
        const secondaryWave = Math.cos(u * Math.PI * 5.2 - t * 2.1) * 36;
        const envelope = 0.55 + 0.45 * Math.sin(u * Math.PI * 2.0 + 0.6);
        const offsetSpread = (t - 0.5) * 144 * envelope;
        const y = h * 0.46 + mainWave * 0.72 + secondaryWave * 0.48 + offsetSpread;
        if (px === 0) targetCtx.moveTo(px, y);
        else targetCtx.lineTo(px, y);
      }

      const alpha = isEmissive
        ? 0.28 + Math.sin(t * Math.PI) * 0.52
        : 0.36 + Math.sin(t * Math.PI) * 0.48;
      targetCtx.strokeStyle = isEmissive
        ? `rgba(255, 195, 202, ${alpha.toFixed(2)})`
        : `rgba(255, 222, 225, ${alpha.toFixed(2)})`;
      targetCtx.lineWidth = s % 5 === 0 ? 2.4 : 1.3;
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
 * Hall 3 — Royal Velvet faceted triangular crimson acoustic panels + pinpoint ruby LED starbursts
 * High-resolution 1536x512 baked architectural shading with crisp bevel depth & optical starbursts
 */
export function createVelvetFacetedWallMaps(maxAnisotropy = 4): {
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

  ctx.fillStyle = '#120608';
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const bayCount = 6;
  const bayW = w / bayCount;
  const panelTop = 32;
  const panelBot = h - 70;

  for (let i = 0; i < bayCount; i++) {
    const x0 = i * bayW + 10;
    const x1 = (i + 1) * bayW - 10;
    const mx = (x0 + x1) / 2;
    const my = (panelTop + panelBot) / 2;
    const apexX = mx + (i % 2 === 0 ? 18 : -16);
    const apexY = my - 14;

    const tris: Array<{ pts: [number, number][]; c1: string; c2: string }> = [
      {
        pts: [[x0, panelTop], [x1, panelTop], [apexX, apexY]],
        c1: i % 2 === 0 ? '#7f2127' : '#6f1b21',
        c2: '#4d1116',
      },
      {
        pts: [[x0, panelTop], [apexX, apexY], [x0, panelBot]],
        c1: i % 2 === 0 ? '#65181e' : '#761e24',
        c2: '#3f0d11',
      },
      {
        pts: [[x1, panelTop], [x1, panelBot], [apexX, apexY]],
        c1: i % 2 === 0 ? '#58141a' : '#66181e',
        c2: '#350a0e',
      },
      {
        pts: [[x0, panelBot], [apexX, apexY], [x1, panelBot]],
        c1: i % 2 === 0 ? '#711c22' : '#60161c',
        c2: '#430f13',
      },
    ];

    for (const tri of tris) {
      const g = ctx.createLinearGradient(
        tri.pts[0][0],
        tri.pts[0][1],
        tri.pts[2][0],
        tri.pts[2][1]
      );
      g.addColorStop(0, tri.c1);
      g.addColorStop(1, tri.c2);
      ctx.beginPath();
      ctx.moveTo(tri.pts[0][0], tri.pts[0][1]);
      ctx.lineTo(tri.pts[1][0], tri.pts[1][1]);
      ctx.lineTo(tri.pts[2][0], tri.pts[2][1]);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();

      // Recessed dark architectural reveal seam + subtle specular rim
      ctx.strokeStyle = '#080305';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 130, 140, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Additional diagonal crease across each acoustic bay
    ctx.strokeStyle = '#080305';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, panelTop + 72);
    ctx.lineTo(x1, panelBot - 58);
    ctx.stroke();

    // Pinpoint Ruby-Red LED Starburst Nodes at facet vertices
    const nodes: [number, number][] = [
      [apexX, apexY],
      [x0 + (x1 - x0) * 0.28, panelTop + 88],
      [x0 + (x1 - x0) * 0.74, panelTop + 118],
      [x0 + (x1 - x0) * 0.32, panelBot - 82],
      [x0 + (x1 - x0) * 0.76, panelBot - 68],
    ];

    for (const [nx, ny] of nodes) {
      const drawStar = (targetCtx: CanvasRenderingContext2D, radius: number) => {
        const g = targetCtx.createRadialGradient(nx, ny, 1.5, nx, ny, radius);
        g.addColorStop(0, 'rgba(255, 245, 245, 1)');
        g.addColorStop(0.16, 'rgba(255, 62, 78, 0.96)');
        g.addColorStop(0.45, 'rgba(235, 24, 42, 0.38)');
        g.addColorStop(1, 'rgba(200, 0, 20, 0)');
        targetCtx.fillStyle = g;
        targetCtx.fillRect(nx - radius, ny - radius, radius * 2, radius * 2);

        // Crisp optical starburst cross
        targetCtx.strokeStyle = 'rgba(255, 175, 180, 0.72)';
        targetCtx.lineWidth = 1.8;
        targetCtx.beginPath();
        targetCtx.moveTo(nx - radius * 0.85, ny);
        targetCtx.lineTo(nx + radius * 0.85, ny);
        targetCtx.moveTo(nx, ny - radius * 0.85);
        targetCtx.lineTo(nx, ny + radius * 0.85);
        targetCtx.stroke();
      };

      drawStar(ctx, 36);
      drawStar(ectx, 42);
    }
  }

  // Dark acoustic wainscoting band with warm gold trim line along bottom
  ctx.fillStyle = '#0e0709';
  ctx.fillRect(0, h - 60, w, 60);
  ctx.fillStyle = 'rgba(218, 165, 86, 0.28)';
  ctx.fillRect(0, h - 60, w, 3);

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
 * Hall 3 — Swirling crimson & warm gold luxury theatre carpet (512x512)
 */
export function createSwirlVelvetCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5e1114';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const x = (i * 73) % size;
    const y = (i * 139) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(148, 28, 32, 0.36)' : 'rgba(38, 6, 8, 0.36)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(235, 168, 96, 0.44)';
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
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 9);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hall 2 — Lush speckled warm charcoal-taupe stadium carpet (512x512)
 */
export function createSpeckledCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d2623';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6400; i++) {
    const x = (i * 83 + (i % 9) * 11) % size;
    const y = (i * 151 + (i % 13) * 7) % size;
    const tone = i % 4;
    if (tone === 0) ctx.fillStyle = 'rgba(136, 118, 102, 0.26)';
    else if (tone === 1) ctx.fillStyle = 'rgba(85, 72, 62, 0.3)';
    else if (tone === 2) ctx.fillStyle = 'rgba(18, 14, 13, 0.34)';
    else ctx.fillStyle = 'rgba(170, 150, 132, 0.16)';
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
 * Hall 1 — Dark midnight-blue woven IMAX carpet (512x512)
 */
export function createImaxCarpetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111627';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 12) {
    ctx.fillStyle = y % 24 === 0 ? 'rgba(46, 72, 136, 0.18)' : 'rgba(6, 9, 18, 0.34)';
    ctx.fillRect(0, y, size, 6);
  }

  for (let i = 0; i < 4200; i++) {
    const x = (i * 67) % size;
    const y = (i * 127) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 165, 240, 0.09)' : 'rgba(4, 6, 12, 0.32)';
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
 * Photorealistic Seat Upholstery Stitch Map + Micro-Grain Leather/Velvet Bump Map (256x256)
 */
export function createSeatUpholsteryMaps(maxAnisotropy = 4): {
  stitchMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;

  // 1. Quilted Albedo / Ambient Occlusion Stitching Map
  const stitchCanvas = document.createElement('canvas');
  stitchCanvas.width = size;
  stitchCanvas.height = size;
  const sctx = stitchCanvas.getContext('2d')!;

  sctx.fillStyle = '#f5f5f5';
  sctx.fillRect(0, 0, size, size);

  const sideShade = sctx.createLinearGradient(0, 0, size, 0);
  sideShade.addColorStop(0, 'rgba(0,0,0,0.28)');
  sideShade.addColorStop(0.14, 'rgba(255,255,255,0.06)');
  sideShade.addColorStop(0.5, 'rgba(255,255,255,0.1)');
  sideShade.addColorStop(0.86, 'rgba(255,255,255,0.06)');
  sideShade.addColorStop(1, 'rgba(0,0,0,0.28)');
  sctx.fillStyle = sideShade;
  sctx.fillRect(0, 0, size, size);

  // Horizontal tufted upholstery channels & crisp double-stitched piping
  const seams = [64, 128, 188];
  for (const sy of seams) {
    const seamGrad = sctx.createLinearGradient(0, sy - 7, 0, sy + 7);
    seamGrad.addColorStop(0, 'rgba(0,0,0,0)');
    seamGrad.addColorStop(0.5, 'rgba(0,0,0,0.32)');
    seamGrad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = seamGrad;
    sctx.fillRect(14, sy - 7, size - 28, 14);

    // Subtle light catch along pillow edge
    sctx.fillStyle = 'rgba(255,255,255,0.12)';
    sctx.fillRect(16, sy - 8, size - 32, 2);
  }

  // Vertical side bolster stitching lines
  sctx.strokeStyle = 'rgba(0,0,0,0.22)';
  sctx.setLineDash([4, 4]);
  sctx.lineWidth = 1.5;
  for (const sx of [24, size - 24]) {
    sctx.beginPath();
    sctx.moveTo(sx, 12);
    sctx.lineTo(sx, size - 12);
    sctx.stroke();
  }

  const stitchMap = new THREE.CanvasTexture(stitchCanvas);
  stitchMap.colorSpace = THREE.SRGBColorSpace;
  stitchMap.anisotropy = Math.min(maxAnisotropy, 8);
  stitchMap.needsUpdate = true;

  // 2. Micro-Grain Leather / Velvet Bump Map (Linear NoColorSpace)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Fine organic leather pebble grain
  for (let i = 0; i < 4200; i++) {
    const gx = (i * 53 + (i % 17) * 7) % size;
    const gy = (i * 97 + (i % 13) * 11) % size;
    const lum = i % 2 === 0 ? 148 : 108;
    bctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    bctx.fillRect(gx, gy, 2, 2);
  }

  // Recessed seam grooves matching stitchMap
  for (const sy of seams) {
    const g = bctx.createLinearGradient(0, sy - 6, 0, sy + 6);
    g.addColorStop(0, 'rgba(128,128,128,0)');
    g.addColorStop(0.5, 'rgba(42,42,42,0.85)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = g;
    bctx.fillRect(14, sy - 6, size - 28, 12);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = Math.min(maxAnisotropy, 8);
  bumpMap.needsUpdate = true;

  return { stitchMap, bumpMap };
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
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#121218';
  ctx.fillRect(0, 0, 96, 96);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 84, 84);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#f8f5ef';
  ctx.font = '600 48px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 48, 50);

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
  // Crisp HD CinemaScope screen texture (1024x442) — throttled updates keep GPU load minimal
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 442;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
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
