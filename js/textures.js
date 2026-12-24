import * as THREE from '../vendor/three.module.min.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function createNoise(seed = 1225) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Warm Honey-Walnut Christmas Table Wood (Diffuse + Bump)
function createWalnutWoodTextures() {
  const size = 512;
  const diff = makeCanvas(size, size);
  const ctx = diff.getContext('2d');
  const bump = makeCanvas(size, size);
  const bctx = bump.getContext('2d');
  const rng = createNoise(2412);

  const g = ctx.createLinearGradient(0, 0, size, 0);
  g.addColorStop(0, '#3a1d11');
  g.addColorStop(0.4, '#4e2817');
  g.addColorStop(0.75, '#432113');
  g.addColorStop(1, '#32180e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const y = rng() * size;
    const w = 1 + rng() * 3.0;
    const light = rng() > 0.45;
    ctx.strokeStyle = light ? 'rgba(128, 72, 38, 0.24)' : 'rgba(20, 8, 4, 0.30)';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + (rng() - 0.5) * 14, size * 0.66, y + (rng() - 0.5) * 14, size, y + (rng() - 0.5) * 8);
    ctx.stroke();

    bctx.strokeStyle = light ? 'rgba(150,150,150,0.22)' : 'rgba(98,98,98,0.24)';
    bctx.lineWidth = w;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(diff);
  const bumpMap = new THREE.CanvasTexture(bump);
  [map, bumpMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    t.anisotropy = 4;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

// Cozy Knitted Nordic Crimson & Cream Wool Table Runner!
function createNordicRunnerTexture() {
  const w = 512;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createNoise(7725);

  // Rich holiday cranberry wool base
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#6a0f1c');
  g.addColorStop(0.16, '#8f1728');
  g.addColorStop(0.5, '#9d1b2e');
  g.addColorStop(0.84, '#8f1728');
  g.addColorStop(1, '#6a0f1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle knitted yarn texture stitches
  for (let y = 0; y < h; y += 6) {
    for (let x = 0; x < w; x += 6) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,235,215,0.04)' : 'rgba(20,0,5,0.07)';
      ctx.fillRect(x, y, 4, 3);
    }
  }

  // Cream & Champagne-Gold Nordic Fair-Isle Border Stripes down left & right sides
  const drawSideTrim = (x0, dir) => {
    ctx.fillStyle = '#f2e4c9';
    ctx.fillRect(x0, 0, 14 * dir, h);
    ctx.fillStyle = '#d9b058';
    ctx.fillRect(x0 + 18 * dir, 0, 7 * dir, h);
    ctx.fillStyle = '#18543a';
    ctx.fillRect(x0 + 29 * dir, 0, 12 * dir, h);

    // Repeating cream Nordic diamond stars along trim
    ctx.fillStyle = '#f7ebd6';
    for (let y = 16; y < h; y += 32) {
      const cx = x0 + 54 * dir;
      ctx.beginPath();
      ctx.moveTo(cx, y - 9);
      ctx.lineTo(cx + 9, y);
      ctx.lineTo(cx, y + 9);
      ctx.lineTo(cx - 9, y);
      ctx.closePath();
      ctx.fill();
    }
  };
  drawSideTrim(12, 1);
  drawSideTrim(w - 12, -1);

  // Delicate center snowflake medallion weave
  ctx.strokeStyle = 'rgba(248, 232, 200, 0.24)';
  ctx.lineWidth = 2.2;
  for (let y = 64; y < h; y += 128) {
    ctx.save();
    ctx.translate(w * 0.5, y);
    for (let a = 0; a < 6; a++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(0, 34);
      ctx.moveTo(-7, -20);
      ctx.lineTo(0, -28);
      ctx.lineTo(7, -20);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Warm Stone Hearth Bricks for Cozy Background Fireplace!
function createHearthStoneTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = createNoise(3025);

  ctx.fillStyle = '#1e1916';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const y = r * rh;
      const shade = 48 + Math.floor(rng() * 34);
      ctx.fillStyle = `rgb(${shade + 12}, ${shade + 4}, ${shade - 4})`;
      ctx.fillRect(x + 4, y + 4, cw - 8, rh - 8);
      ctx.fillStyle = 'rgba(255, 224, 180, 0.08)';
      ctx.fillRect(x + 4, y + 4, cw - 8, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 6 Bespoke Luxury Christmas Gift-Wrapping Paper Textures!
function createGiftWrapTextures() {
  const wraps = {};

  // 1. Royal Scottish Tartan Plaid (Crimson + Pine + Gold thread)
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9c1626';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(18, 78, 50, 0.72)';
    for (let i = 0; i < 256; i += 64) {
      ctx.fillRect(i, 0, 26, 256);
      ctx.fillRect(0, i, 256, 26);
    }
    ctx.fillStyle = 'rgba(240, 200, 102, 0.78)';
    for (let i = 11; i < 256; i += 64) {
      ctx.fillRect(i, 0, 3, 256);
      ctx.fillRect(0, i, 256, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    wraps.tartan = tex;
  }

  // 2. Midnight Evergreen with Gold-Foiled Snowflakes!
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#114430';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#f0cc74';
    ctx.lineWidth = 2.2;
    for (let y = 32; y < 256; y += 64) {
      for (let x = 32; x < 256; x += 64) {
        const ox = x + ((y / 64) % 2) * 28 - 14;
        ctx.save();
        ctx.translate(ox, y);
        for (let a = 0; a < 6; a++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(0, -14); ctx.lineTo(0, 14);
          ctx.moveTo(-4, -8); ctx.lineTo(0, -12); ctx.lineTo(4, -8);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    wraps.snowflake = tex;
  }

  // 3. Peppermint Cream & Crimson Diagonal Foil Stripes!
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f6ebd6';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#b81a2a';
    ctx.lineWidth = 22;
    for (let i = -256; i < 512; i += 54) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    ctx.strokeStyle = '#e5bd64';
    ctx.lineWidth = 4;
    for (let i = -242; i < 512; i += 54) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    wraps.candy = tex;
  }

  // 4. Royal Burgundy & Gold Sunburst Damask (Grand Finale & Music Box!)
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6e1022';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#f3d07a';
    ctx.lineWidth = 2.4;
    for (let y = 32; y < 256; y += 64) {
      for (let x = 32; x < 256; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e7be62';
        ctx.beginPath();
        ctx.moveTo(x, y - 10); ctx.lineTo(x + 10, y); ctx.lineTo(x, y + 10); ctx.lineTo(x - 10, y);
        ctx.closePath(); ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    wraps.royal = tex;
  }

  // 5. Heirloom Carved Cedar Chest Wood (for Wax-Sealed Tap-Crack Chests!)
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const rng = createNoise(6125);
    ctx.fillStyle = '#6c3a1e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(154,94,48,0.22)' : 'rgba(34,14,6,0.28)';
      ctx.fillRect(0, rng() * 256, 256, 2 + rng() * 3);
    }
    ctx.strokeStyle = '#d8ae56';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 240);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    wraps.cedar = tex;
  }

  // 6. Cheeky Charred Krampus Naughty Coal Prank Box ("NAUGHTY · COAL")!
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const rng = createNoise(9666);
    ctx.fillStyle = '#2d292a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(90,82,80,0.24)' : 'rgba(8,6,6,0.35)';
      ctx.fillRect(rng() * 256, rng() * 256, 12 + rng() * 22, 6 + rng() * 14);
    }
    // Red hazard/warning parcel tape & stamp!
    ctx.strokeStyle = '#c42632';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.fillStyle = '#e8d8be';
    ctx.fillRect(36, 86, 184, 84);
    ctx.strokeStyle = '#8c1620';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 92, 172, 72);
    ctx.fillStyle = '#8c1620';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('NAUGHTY', 128, 124);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('COAL · TOSS!', 128, 152);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    wraps.coal = tex;
  }

  return wraps;
}

function createBrushedBrassTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = createNoise(5122);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#f0ce78');
  g.addColorStop(0.5, '#c8983e');
  g.addColorStop(1, '#f3d88e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,248,220,0.1)' : 'rgba(72,46,12,0.1)';
    ctx.fillRect(0, y, 256, 1.4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCandyCaneTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fbf6ee';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#cc1b2c';
  ctx.lineWidth = 18;
  for (let i = -128; i < 256; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarSparkTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 52);
  g.addColorStop(0, 'rgba(255,253,242,1)');
  g.addColorStop(0.28, 'rgba(255,226,154,0.82)');
  g.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.save();
  ctx.translate(64, 64);
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI / 2);
    const rg = ctx.createLinearGradient(-56, 0, 56, 0);
    rg.addColorStop(0, 'rgba(255,240,190,0)');
    rg.addColorStop(0.5, 'rgba(255,252,235,0.95)');
    rg.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-56, -2.5, 112, 5);
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokeTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(235,230,224,0.88)');
  g.addColorStop(0.55, 'rgba(175,168,162,0.45)');
  g.addColorStop(1, 'rgba(150,145,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoalTagTexture() {
  const c = makeCanvas(512, 192);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5cfa4';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#5e2418';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 168);
  ctx.fillStyle = '#3b150e';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('NAUGHTY LIST!', 256, 86);
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('Better luck next December!', 256, 142);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Cozy Candlelit Hearthside PMREM Reflection Environment!
function createHearthEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.background = new THREE.Color('#130d0b');

  // Warm roaring fireplace glow from back
  const firePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9d42').multiplyScalar(2.6), side: THREE.DoubleSide })
  );
  firePanel.position.set(0, 2.2, -7);
  s.add(firePanel);

  // Soft warm holiday chandelier & fairy lights overhead
  const topGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2a8').multiplyScalar(1.9), side: THREE.DoubleSide })
  );
  topGlow.rotation.x = Math.PI / 2;
  topGlow.position.set(0, 7, 0);
  s.add(topGlow);

  // Subtle snowy window cool moonlight glint on right
  const snowWin = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#8cb4e6').multiplyScalar(1.3), side: THREE.DoubleSide })
  );
  snowWin.position.set(7.5, 3.2, -1);
  snowWin.lookAt(0, 1, 0);
  s.add(snowWin);

  const rt = pmrem.fromScene(s, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export function createHolidayTextures(renderer) {
  return {
    wood: createWalnutWoodTextures(),
    runner: createNordicRunnerTexture(),
    stone: createHearthStoneTexture(),
    wraps: createGiftWrapTextures(),
    brass: createBrushedBrassTexture(),
    candyCane: createCandyCaneTexture(),
    starSpark: createStarSparkTexture(),
    smoke: createSmokeTexture(),
    coalTag: createCoalTagTexture(),
    envMap: createHearthEnvMap(renderer),
  };
}
