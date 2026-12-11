import * as THREE from 'three';
import { CHARACTER_PORTRAIT_URL } from './types';

export interface ProceduralTextureSet {
  skySunset: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  groundTurf: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  fur: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  licensePlate: THREE.CanvasTexture;
  characterFace: THREE.CanvasTexture;
  denimJeans: THREE.CanvasTexture;
  npcFaces: THREE.CanvasTexture[];
  npcShirts: THREE.CanvasTexture[];
  brickGraffiti: THREE.CanvasTexture[];
  shopSigns: THREE.CanvasTexture[];
  dumpsterMetal: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  dybenkoBanners: THREE.CanvasTexture[];
  dybenkoStreetSign: THREE.CanvasTexture;
  attackMainSign: THREE.CanvasTexture;
  attackDoorSign: THREE.CanvasTexture;
  vkusnoSign: THREE.CanvasTexture;
  vkusnoMenuBoard: THREE.CanvasTexture;
  vkusnoFloor: THREE.CanvasTexture;
  dispose: () => void;
}

// Authentic PS2 / RenderWare texture filtering (64x64 / 128x128 crisp nearest-neighbor pixel look)
function configurePs2Texture(
  tex: THREE.CanvasTexture,
  repeatX = 1,
  repeatY = 1,
  nearest = true
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.generateMipmaps = false;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

// 128x128 PS2 RenderWare winter golden-sunset sky dome
function createLosSantosSunsetSky(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#3b5d84'); // Crisp winter upper sky
  grad.addColorStop(0.28, '#6e93b8');
  grad.addColorStop(0.46, '#c8b4a4'); // Warm low winter sunset band
  grad.addColorStop(0.55, '#e8be8e'); // Soft golden-orange winter horizon
  grad.addColorStop(0.66, '#cad6e2');
  grad.addColorStop(1.0, '#8ba0b4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const sunGrad = ctx.createRadialGradient(84, 60, 2, 84, 60, 26);
  sunGrad.addColorStop(0, 'rgba(255, 250, 224, 0.96)');
  sunGrad.addColorStop(0.35, 'rgba(255, 224, 168, 0.58)');
  sunGrad.addColorStop(1, 'rgba(245, 190, 130, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(52, 30, 64, 60);

  for (let i = 0; i < 14; i++) {
    const cx = (i * 23) % 128;
    const cy = 36 + (i % 5) * 5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 225, 0.26)' : 'rgba(210, 226, 244, 0.22)';
    ctx.fillRect(cx - 12, cy, 24 + (i % 3) * 8, 2);
  }

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, false);
}

// 128x128 PS2 RenderWare winter asphalt with snow curbs & double-yellow centerline
function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#383e46';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = 46 + ((x * 17 + y * 31 + ((x * y) % 19)) % 26);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Packed snow & frost along road edges (pixelated PS2 look)
  for (let y = 0; y < 128; y += 2) {
    const wL = 10 + ((y * 7) % 8);
    const wR = 10 + ((y * 11) % 8);
    ctx.fillStyle = 'rgba(228, 238, 248, 0.85)';
    ctx.fillRect(0, y, wL, 2);
    ctx.fillRect(128 - wR, y, wR, 2);
  }

  ctx.fillStyle = 'rgba(18, 22, 28, 0.28)';
  ctx.fillRect(24, 0, 18, 128);
  ctx.fillRect(86, 0, 18, 128);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(4, 0, 2, 128);
  ctx.fillRect(122, 0, 2, 128);

  // Classic GTA:SA double-yellow center divider
  ctx.fillStyle = '#eab308';
  ctx.fillRect(60, 0, 3, 128);
  ctx.fillRect(65, 0, 3, 128);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// 64x64 PS2 RenderWare pixelated winter snow ground
function createGroundTurfTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dbe6f2';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const h = (x * 13 + y * 29) % 37;
      if (h < 9) {
        ctx.fillStyle = '#c4d5e6';
      } else if (h < 22) {
        ctx.fillStyle = '#e8f1fa';
      } else {
        ctx.fillStyle = '#d7e3ef';
      }
      ctx.fillRect(x, y, 2, 2);
    }
  }

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 36, 36, true);
}

// 64x64 PS2 RenderWare frosty winter sidewalk slabs
function createSidewalkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#bcc8d6';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = ((x * 7 + y * 19) % 20) - 8;
      ctx.fillStyle = n > 6 ? '#e6eff8' : `rgb(${182 + n},${194 + n},${208 + n})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  ctx.fillStyle = '#758496';
  ctx.fillRect(0, 0, 64, 2);
  ctx.fillRect(0, 32, 64, 2);
  ctx.fillRect(0, 0, 2, 64);
  ctx.fillRect(32, 0, 2, 64);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 6, 6, true);
}

// 64x64 PS2 fur texture for hero's ushanka
function createFurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c6672';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const lum = 72 + ((x * 23 + y * 41) % 52);
      ctx.fillStyle = `rgb(${lum},${lum + 4},${lum + 10})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 2, 2, true);
}

// 64x64 pixelated PS2 blue denim jeans texture (seams, pockets, grain)
function createDenimJeansTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d4b75';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = ((x * 11 + y * 5) % 18) - 9;
      ctx.fillStyle = `rgb(${44 + n},${74 + n},${118 + n})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Yellow-gold denim stitching seams & pockets
  ctx.fillStyle = '#d4a64a';
  ctx.fillRect(0, 2, 64, 2);
  ctx.fillRect(30, 0, 2, 64);
  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 10, 14, 14);
  ctx.strokeRect(42, 10, 14, 14);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// 64x64 PS2 pedestrian shirt / hoodie / jersey textures
function createNpcShirtTexture(baseHex: string, accentHex: string, pattern: 'tee' | 'flannel' | 'hoodie' | 'jersey'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle fabric noise
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      ctx.fillStyle = (x + y) % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  if (pattern === 'flannel') {
    ctx.fillStyle = accentHex;
    for (let i = 0; i < 64; i += 12) {
      ctx.fillRect(i, 0, 4, 64);
      ctx.fillRect(0, i, 64, 4);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let i = 6; i < 64; i += 12) {
      ctx.fillRect(i, 0, 2, 64);
      ctx.fillRect(0, i, 64, 2);
    }
  } else if (pattern === 'jersey') {
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 4, 64, 6);
    ctx.fillRect(0, 54, 64, 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('78', 32, 34);
  } else if (pattern === 'hoodie') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(31, 0, 2, 64);
    ctx.fillStyle = accentHex;
    ctx.fillRect(10, 40, 44, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(26, 6, 2, 18);
    ctx.fillRect(36, 6, 2, 18);
  } else {
    // Classic 90s graphic street tee
    ctx.fillStyle = accentHex;
    ctx.fillRect(10, 18, 44, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 0, 64, 4);
    ctx.fillRect(0, 58, 64, 6);
  }

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// 64x64 simple PS2 pedestrian faces (eyes, brows, nose shadow, mouth, shades/goatee)
function createNpcFaceTexture(skinHex: string, hasShades: boolean, hasGoatee: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle PS2 Gouraud face shading
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 50, 64, 14);
  ctx.fillRect(28, 28, 8, 10); // nose bridge shadow

  // Eyebrows
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(10, 16, 16, 4);
  ctx.fillRect(38, 16, 16, 4);

  if (hasShades) {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(8, 22, 20, 10);
    ctx.fillRect(36, 22, 20, 10);
    ctx.fillRect(28, 24, 8, 3);
    ctx.fillStyle = '#475569';
    ctx.fillRect(10, 24, 6, 3);
    ctx.fillRect(38, 24, 6, 3);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(12, 22, 12, 8);
    ctx.fillRect(40, 22, 12, 8);
    ctx.fillStyle = '#111827';
    ctx.fillRect(16, 24, 5, 5);
    ctx.fillRect(44, 24, 5, 5);
  }

  // Mouth & optional 90s goatee
  if (hasGoatee) {
    ctx.fillStyle = '#292524';
    ctx.fillRect(20, 42, 24, 14);
  }
  ctx.fillStyle = '#6b2c2c';
  ctx.fillRect(22, 46, 20, 4);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// 128x128 red brick wall with procedural 90s spray-paint graffiti (GROVE / ДЫБЕНКО / SA!)
function createBrickGraffitiTexture(tagText: string, sprayColor: string, outlineColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Mortar background
  ctx.fillStyle = '#6b625a';
  ctx.fillRect(0, 0, 128, 128);

  // Pixelated brick courses
  for (let row = 0; row < 16; row++) {
    const y = row * 8;
    const offset = (row % 2) * 8;
    for (let col = -1; col < 9; col++) {
      const x = col * 16 + offset;
      const shade = ((row * 7 + col * 13) % 24) - 12;
      ctx.fillStyle = `rgb(${144 + shade},${68 + Math.floor(shade * 0.6)},${52 + Math.floor(shade * 0.5)})`;
      ctx.fillRect(x + 1, y + 1, 14, 6);
    }
  }

  // Grime at bottom of brick wall
  const grime = ctx.createLinearGradient(0, 88, 0, 128);
  grime.addColorStop(0, 'rgba(20, 18, 16, 0)');
  grime.addColorStop(1, 'rgba(20, 18, 16, 0.55)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 88, 128, 40);

  // 90s Street Graffiti Tag (tilted spray paint lettering + drips!)
  ctx.save();
  ctx.translate(64, 62);
  ctx.rotate(-0.12);
  ctx.font = '900 26px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = outlineColor;
  ctx.strokeText(tagText, 0, 0);
  ctx.fillStyle = sprayColor;
  ctx.fillText(tagText, 0, 0);

  // Spray paint underline & drips
  ctx.fillStyle = sprayColor;
  ctx.fillRect(-44, 16, 88, 4);
  ctx.fillRect(-26, 20, 3, 12);
  ctx.fillRect(14, 20, 3, 16);
  ctx.fillRect(32, 20, 2, 9);
  ctx.restore();

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// 128x64 retro 90s neighborhood shop storefront sign
function createShopSignTexture(title: string, subtitle: string, bgHex: string, textHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = textHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 56);

  ctx.fillStyle = '#09090b';
  ctx.font = '900 22px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 66, 28);
  ctx.fillStyle = textHex;
  ctx.fillText(title, 64, 26);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(subtitle, 64, 48);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// 64x64 rusty green alley dumpster texture
function createDumpsterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2b4f39';
  ctx.fillRect(0, 0, 64, 64);

  // Vertical corrugated ribs
  for (let x = 4; x < 64; x += 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, 6, 3, 52);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 3, 6, 1, 52);
  }
  // Rust streaks
  ctx.fillStyle = 'rgba(130, 62, 24, 0.45)';
  ctx.fillRect(10, 44, 14, 18);
  ctx.fillRect(42, 36, 12, 24);

  ctx.strokeStyle = '#192f22';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 60, 60);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(18, 12, 8, 0.72)');
  grad.addColorStop(0.55, 'rgba(18, 12, 8, 0.34)');
  grad.addColorStop(1, 'rgba(18, 12, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, false);
}

// 128x32 PS2 California license plate ("SAN DYBENKO · GRV 78")
function createLicensePlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8f5ec';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 128, 8);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 30);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAN DYBENKO', 64, 4);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 17px monospace';
  ctx.fillText('GRV 78', 64, 21);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// Retro PS2 billboard texture (256x96 crisp pixelated look)
function createBannerTexture(
  title: string,
  subtitle: string,
  bgTop: string,
  bgBot: string,
  accentHex: string,
  textHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 96);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 96);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 6);
  ctx.fillRect(0, 90, 256, 6);

  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 8, 246, 80);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 34px "Russo One", Impact, Arial Black, sans-serif';
  ctx.fillStyle = '#09090b';
  ctx.fillText(title, 130, 44);
  ctx.fillStyle = textHex;
  ctx.fillText(title, 128, 42);

  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#09090b';
  ctx.fillText(subtitle, 129, 74);
  ctx.fillStyle = accentHex;
  ctx.fillText(subtitle, 128, 73);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

function createStreetSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 128, 48);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 122, 42);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('УЛ. ДЫБЕНКО', 64, 20);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('GROVE ST · 78', 64, 36);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

function createAttackSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, '#4c1d95');
  grad.addColorStop(1, '#1e0b2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 96);

  for (let x = -12; x < 270; x += 16) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x, 0, 8, 7);
    ctx.fillRect(x, 89, 8, 7);
  }

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 10, 244, 76);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 28px "Russo One", Impact, Arial Black, sans-serif';
  ctx.fillStyle = '#09090b';
  ctx.fillText(title, 130, 42);
  ctx.fillStyle = '#fef2f2';
  ctx.fillText(title, 128, 40);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(subtitle, 128, 72);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

function createVkusnoSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f3b26';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 256, 5);
  ctx.fillRect(0, 91, 256, 5);

  ctx.fillStyle = '#e85d22';
  ctx.beginPath();
  ctx.arc(28, 60, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(38, 28, 8, 40);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(50, 32, 8, 36);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px "Russo One", Impact, Arial Black, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ВКУСНО — И ТОЧКА', 68, 40);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('ДЫБЕНКО · БИГ ХИТ · КОЛА', 68, 66);

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

function createVkusnoMenuBoardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 256, 18);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('МЕНЮ КАССЫ · ВКУСНО — И ТОЧКА', 128, 9);

  const items = [
    { name: 'ГАМБУРГЕР', price: '150₽', bonus: '+15 HP', color: '#f59e0b' },
    { name: 'КОЛА+НАГГ.', price: '240₽', bonus: '+25 HP', color: '#ef4444' },
    { name: 'БИГ ХИТ', price: '320₽', bonus: '+40 HP', color: '#22c55e' },
  ];
  items.forEach((item, idx) => {
    const x = 8 + idx * 82;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, 24, 76, 64);
    ctx.fillStyle = item.color;
    ctx.fillRect(x, 24, 76, 5);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(item.name, x + 38, 42);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 15px monospace';
    ctx.fillText(item.price, x + 38, 60);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(item.bonus, x + 38, 78);
  });

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

function createVkusnoFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const tile = 16;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ede3d2' : '#d5c4aa';
      ctx.fillRect(c * tile, r * tile, tile, tile);
    }
  }
  return configurePs2Texture(new THREE.CanvasTexture(canvas), 5, 4, true);
}

// 128x128 PS2 RenderWare multi-story apartment building facades (pixelated concrete/stucco + frosted ledges)
function createRenderWareFacadeTexture(
  baseHex: string,
  trimHex: string,
  awningHex: string,
  style: 'panel' | 'stucco' | 'brick'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  if (style === 'panel') {
    // Classic RenderWare low-res concrete panel seams + pixel dither
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        ctx.fillStyle = (x + y) % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(20,30,45,0.07)';
        ctx.fillRect(x, y, 4, 4);
      }
    }
    ctx.fillStyle = 'rgba(25,35,48,0.28)';
    for (let x = 0; x < 128; x += 32) ctx.fillRect(x, 0, 2, 128);
  } else if (style === 'brick') {
    for (let row = 0; row < 16; row++) {
      const y = row * 8;
      const off = (row % 2) * 8;
      for (let col = -1; col < 9; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,235,220,0.06)';
        ctx.fillRect(col * 16 + off + 1, y + 1, 14, 6);
      }
    }
  } else {
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        ctx.fillStyle = (x + y) % 8 === 0 ? 'rgba(255,248,238,0.08)' : 'rgba(40,45,55,0.08)';
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }

  // 4 floors x 4 windows in crisp pixelated PS2 RenderWare style
  const cols = 4;
  const rows = 4;
  const cw = 128 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    // Floor cornice + thin snow dusting line
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, (r + 1) * ch - 3, 128, 3);
    ctx.fillStyle = '#eef6ff';
    ctx.fillRect(0, (r + 1) * ch - 5, 128, 2);

    for (let c = 0; c < cols; c++) {
      const wx = Math.floor(c * cw + 6);
      const wy = Math.floor(r * ch + 6);
      const ww = Math.floor(cw - 12);
      const wh = Math.floor(ch - 14);

      ctx.fillStyle = trimHex;
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      const warmLit = (r * 5 + c * 7) % 3 === 0;
      ctx.fillStyle = warmLit ? '#f4b95a' : '#2b394a';
      ctx.fillRect(wx, wy, ww, wh);

      ctx.fillStyle = trimHex;
      ctx.fillRect(wx + Math.floor(ww / 2) - 1, wy, 2, wh);
      ctx.fillRect(wx, wy + Math.floor(wh / 2) - 1, ww, 2);

      if (r === 3) {
        ctx.fillStyle = awningHex;
        ctx.fillRect(wx - 2, wy - 3, ww + 4, 3);
      }
    }
  }

  return configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// 128x128 PS2-pixelated hero face texture (user photo + instant fallback)
function createCharacterFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5b89b';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 39, 38, 23);
  ctx.strokeRect(72, 39, 38, 23);
  ctx.beginPath();
  ctx.moveTo(56, 49);
  ctx.lineTo(72, 49);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(28, 44, 18, 13);
  ctx.fillRect(82, 44, 18, 13);
  ctx.fillStyle = '#111827';
  ctx.fillRect(34, 47, 7, 7);
  ctx.fillRect(88, 47, 7, 7);

  ctx.fillStyle = '#4a1c1c';
  ctx.fillRect(32, 78, 64, 22);
  ctx.fillStyle = '#fff9e6';
  ctx.fillRect(36, 82, 56, 6);
  ctx.fillRect(36, 91, 56, 6);

  const tex = configurePs2Texture(new THREE.CanvasTexture(canvas), 1, 1, true);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const sx = iw * 0.14;
    const sy = ih * 0.34;
    const sw = iw * 0.76;
    const sh = ih * 0.5;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#d9ae95';
    ctx.fillRect(0, 0, 128, 128);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 128, 128);
    tex.needsUpdate = true;
  };
  img.src = CHARACTER_PORTRAIT_URL;

  return tex;
}

export function createProceduralTextures(_maxAnisotropy: number): ProceduralTextureSet {
  const skySunset = createLosSantosSunsetSky();
  const asphalt = createAsphaltTexture();
  const groundTurf = createGroundTurfTexture();
  const sidewalk = createSidewalkTexture();
  const fur = createFurTexture();
  const contactShadow = createContactShadowTexture();
  const licensePlate = createLicensePlateTexture();
  const characterFace = createCharacterFaceTexture();
  const denimJeans = createDenimJeansTexture();

  const npcFaces = [
    createNpcFaceTexture('#d8a682', false, false),
    createNpcFaceTexture('#9a6646', true, true),
    createNpcFaceTexture('#c68c64', false, true),
    createNpcFaceTexture('#7c4e32', true, false),
  ];

  const npcShirts = [
    createNpcShirtTexture('#166534', '#facc15', 'tee'),
    createNpcShirtTexture('#e2e8f0', '#94a3b8', 'tee'),
    createNpcShirtTexture('#991b1b', '#1c1917', 'flannel'),
    createNpcShirtTexture('#1e40af', '#60a5fa', 'hoodie'),
    createNpcShirtTexture('#b45309', '#fef08a', 'jersey'),
  ];

  const brickGraffiti = [
    createBrickGraffitiTexture('ДЫБЕНКО', '#4ade80', '#052e16'),
    createBrickGraffitiTexture('GROVE 78', '#facc15', '#1c1917'),
    createBrickGraffitiTexture('SAN SA', '#f97316', '#18181b'),
  ];

  const shopSigns = [
    createShopSignTexture('24/7 LIQUOR', 'ДЫБЕНКО · OPEN', '#b91c1c', '#ffffff'),
    createShopSignTexture('BINCO 90s', 'GROVE CLOTHING', '#15803d', '#fde047'),
    createShopSignTexture('BARBER SHOP', 'OLD REECE · 78', '#1d4ed8', '#ffffff'),
  ];

  const dumpsterMetal = createDumpsterTexture();

  const buildingFacades = [
    createRenderWareFacadeTexture('#c2b5a7', '#dce5ef', '#15803d', 'panel'),
    createRenderWareFacadeTexture('#b6c0cb', '#dde6f0', '#b45309', 'stucco'),
    createRenderWareFacadeTexture('#ba9688', '#e1e8f0', '#1d4ed8', 'brick'),
    createRenderWareFacadeTexture('#a5b3ac', '#dce5e4', '#9a3412', 'panel'),
  ];

  const dybenkoBanners = [
    createBannerTexture('ДЫБЕНКО', 'GROVE STREET · ЗИМА', '#14532d', '#052e16', '#facc15', '#ffffff'),
    createBannerTexture('SAN DYBENKO', 'PS2 · SAN ANDREAS · 78', '#1e3a5f', '#0c1c30', '#38bdf8', '#ffffff'),
    createBannerTexture('УЛ. ДЫБЕНКО', 'ТАЧКИ · УЛИЦЫ · РЕСПЕКТ +', '#1e293b', '#0f172a', '#22c55e', '#ffffff'),
    createBannerTexture('ДЫБЕНКО', 'ЗИМНИЙ САН-ДЫБЕНКО · СНЕГ', '#78350f', '#451a03', '#fbbf24', '#fffbeb'),
  ];

  const dybenkoStreetSign = createStreetSignTexture();
  const attackMainSign = createAttackSignTexture('РЕЖИМ АТАКИ', 'ВОЙНА ЗА РАЙОН · ВОЙДИ В ЗДАНИЕ');
  const attackDoorSign = createAttackSignTexture('ВХОД В АТАКУ', 'БАНДЫ ДЫБЕНКО · ВОЛНЫ');
  const vkusnoSign = createVkusnoSignTexture();
  const vkusnoMenuBoard = createVkusnoMenuBoardTexture();
  const vkusnoFloor = createVkusnoFloorTexture();

  return {
    skySunset,
    asphalt,
    groundTurf,
    sidewalk,
    fur,
    contactShadow,
    licensePlate,
    characterFace,
    denimJeans,
    npcFaces,
    npcShirts,
    brickGraffiti,
    shopSigns,
    dumpsterMetal,
    buildingFacades,
    dybenkoBanners,
    dybenkoStreetSign,
    attackMainSign,
    attackDoorSign,
    vkusnoSign,
    vkusnoMenuBoard,
    vkusnoFloor,
    dispose() {
      skySunset.dispose();
      asphalt.dispose();
      groundTurf.dispose();
      sidewalk.dispose();
      fur.dispose();
      contactShadow.dispose();
      licensePlate.dispose();
      characterFace.dispose();
      denimJeans.dispose();
      npcFaces.forEach((t) => t.dispose());
      npcShirts.forEach((t) => t.dispose());
      brickGraffiti.forEach((t) => t.dispose());
      shopSigns.forEach((t) => t.dispose());
      dumpsterMetal.dispose();
      buildingFacades.forEach((t) => t.dispose());
      dybenkoBanners.forEach((t) => t.dispose());
      dybenkoStreetSign.dispose();
      attackMainSign.dispose();
      attackDoorSign.dispose();
      vkusnoSign.dispose();
      vkusnoMenuBoard.dispose();
      vkusnoFloor.dispose();
    },
  };
}
