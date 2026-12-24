import * as THREE from '../vendor/three.module.min.js';

const TOY_TYPES = ['train', 'drum', 'globe', 'gingerbread', 'canes', 'stocking', 'star'];

const TOY_LABELS = {
  train: 'Brass Steam Train',
  drum: 'Nutcracker Drum',
  globe: 'Mini Snowglobe',
  gingerbread: 'Gingerbread Treat',
  canes: 'Peppermint Canes',
  stocking: 'Gold-Coin Stocking',
  star: 'Gilded Holiday Star',
};

// 14 arranged tabletop slots forming a warm semicircular haul display in front of the hearth
const DISPLAY_SLOTS = [
  { x: -0.68, z: -0.62, ry: 0.38 },
  { x:  0.68, z: -0.62, ry: -0.38 },
  { x: -0.26, z: -0.82, ry: 0.16 },
  { x:  0.26, z: -0.82, ry: -0.16 },
  { x: -0.96, z: -0.22, ry: 0.58 },
  { x:  0.96, z: -0.22, ry: -0.58 },
  { x: -0.88, z:  0.34, ry: 0.72 },
  { x:  0.88, z:  0.34, ry: -0.72 },
  { x: -0.62, z: -1.16, ry: 0.28 },
  { x:  0.62, z: -1.16, ry: -0.28 },
  { x:  0.00, z: -1.24, ry: 0.04 },
  { x: -1.04, z:  0.86, ry: 0.85 },
  { x:  1.04, z:  0.86, ry: -0.85 },
  { x: -0.44, z: -0.44, ry: 0.25 },
];

// Custom GLSL roaring fireplace flame shader (warm gold-orange-crimson, zero cyberpunk!)
function createFireShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uTime * 5.2 + p.y * 4.5 + p.x * 3.0) * 0.06 * uv.y;
        p.x += sway;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uBoost;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 uv = vUv;
        float x = (uv.x - 0.5) * 2.0;
        float n1 = noise(vec2(uv.x * 4.2, uv.y * 4.8 - uTime * 3.8));
        float n2 = noise(vec2(uv.x * 8.5 + 1.7, uv.y * 8.0 - uTime * 6.4));
        float turb = n1 * 0.65 + n2 * 0.35;

        float width = mix(0.88, 0.14, pow(uv.y, 0.82));
        float shape = 1.0 - smoothstep(width * 0.35, width, abs(x + (turb - 0.5) * 0.42 * uv.y));
        float heightFade = smoothstep(1.0, 0.26, uv.y + (0.48 - turb) * 0.35);
        float baseFade = smoothstep(0.0, 0.14, uv.y);
        float alpha = clamp(shape * heightFade * baseFade * (1.28 + uBoost * 0.35), 0.0, 1.0);

        if (alpha < 0.03) discard;

        vec3 core = vec3(1.55, 1.32, 0.78);
        vec3 mid = vec3(1.38, 0.62, 0.14);
        vec3 edge = vec3(0.88, 0.16, 0.04);
        vec3 col = mix(edge, mid, smoothstep(0.15, 0.58, alpha));
        col = mix(col, core, smoothstep(0.58, 0.94, alpha * (1.0 - uv.y * 0.42)));

        gl_FragColor = vec4(col * (1.0 + uBoost * 0.25), alpha * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function makeCandyCaneCurve(scale = 1) {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.42 * scale, 0),
    new THREE.Vector3(0, 0.68 * scale, 0),
    new THREE.Vector3(0.07 * scale, 0.78 * scale, 0),
    new THREE.Vector3(0.18 * scale, 0.76 * scale, 0),
    new THREE.Vector3(0.22 * scale, 0.64 * scale, 0),
  ]);
}

function createSculptedBow(mat, scale = 1, wallMounted = false) {
  const g = new THREE.Group();

  if (wallMounted) {
    // Classic tailored velvet mantle/wreath bow: two plump horizontal ears + soft hanging tails
    const earGeo = new THREE.TorusGeometry(0.115 * scale, 0.042 * scale, 10, 22);
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(earGeo, mat);
      ear.scale.set(1.22, 0.82, 0.52);
      ear.position.set(side * 0.125 * scale, 0.02 * scale, 0.02 * scale);
      ear.rotation.z = side * -0.18;
      ear.rotation.y = side * 0.24;
      ear.castShadow = true;
      g.add(ear);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.068 * scale, 0.24 * scale, 0.018 * scale), mat);
      tail.position.set(side * 0.075 * scale, -0.15 * scale, 0.008 * scale);
      tail.rotation.z = side * 0.26;
      g.add(tail);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.062 * scale, 14, 12), mat);
    knot.scale.set(1.15, 0.92, 0.85);
    knot.position.set(0, 0.015 * scale, 0.036 * scale);
    g.add(knot);
    return g;
  }

  // Luxury box-top 4-loop satin bow
  const loopGeo = new THREE.TorusGeometry(0.12 * scale, 0.038 * scale, 10, 22);
  const angles = [0.42, Math.PI - 0.42, Math.PI + 0.42, -0.42];
  angles.forEach((a, i) => {
    const loop = new THREE.Mesh(loopGeo, mat);
    loop.scale.set(1.28, 0.78, 0.62);
    loop.position.set(Math.cos(a) * 0.11 * scale, 0.052 * scale, Math.sin(a) * 0.11 * scale);
    loop.rotation.y = -a + Math.PI * 0.5;
    loop.rotation.x = i % 2 === 0 ? 0.30 : -0.30;
    loop.castShadow = true;
    g.add(loop);
  });

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.066 * scale, 14, 12), mat);
  knot.scale.set(1.12, 0.84, 1.12);
  knot.position.y = 0.045 * scale;
  knot.castShadow = true;
  g.add(knot);

  const tailGeo = new THREE.BoxGeometry(0.072 * scale, 0.014 * scale, 0.22 * scale);
  [-1, 1].forEach((side) => {
    const tail = new THREE.Mesh(tailGeo, mat);
    tail.position.set(side * 0.12 * scale, 0.012 * scale, 0.14 * scale);
    tail.rotation.y = side * 0.44;
    tail.rotation.x = 0.1;
    g.add(tail);
  });
  return g;
}

function createWindKeyMesh(brassMat, scale = 1) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * scale, 0.032 * scale, 0.22 * scale, 14), brassMat);
  stem.rotation.z = Math.PI / 2;
  stem.position.x = 0.11 * scale;
  stem.castShadow = true;
  g.add(stem);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * scale, 0.056 * scale, 0.045 * scale, 16), brassMat);
  collar.rotation.z = Math.PI / 2;
  collar.position.x = 0.02 * scale;
  g.add(collar);

  const bowGeo = new THREE.TorusGeometry(0.078 * scale, 0.022 * scale, 10, 20);
  [-1, 1].forEach((side) => {
    const ring = new THREE.Mesh(bowGeo, brassMat);
    ring.position.set(0.24 * scale, side * 0.074 * scale, 0);
    ring.rotation.y = Math.PI * 0.05;
    ring.castShadow = true;
    g.add(ring);
  });
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.042 * scale, 12, 10), brassMat);
  hub.position.x = 0.21 * scale;
  g.add(hub);
  return g;
}

export class HearthStage {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.time = 0;
    this.fever = 0;
    this.fireBoost = 0;

    // Animated refs
    this.fireMats = [];
    this.fairyLights = [];
    this.candleFlames = [];
    this.steamPuffs = [];
    this.ambientDust = null;

    // Interactive gameplay objects
    this.activeGift = null;
    this.flyingParts = [];
    this.particles = [];
    this.flyingToys = [];
    this.displayToys = [];
    this.coalLumps = [];
    this.grandSnowglobe = null;
    this.snowglobeFlakes = null;
    this.coalEndingGroup = null;
    this.ringMesh = null;
    this.ringMat = null;
    this.cueArrowsGroup = null;

    this._initSharedMaterials();
    this._buildLighting();
    this._buildTableAndRunner();
    this._buildStoneHearthAndFire();
    this._buildMantleGarlandAndWreath();
    this._buildTabletopProps();
    this._buildPedestalRing();
    this._buildAmbientSparkles();
  }

  _initSharedMaterials() {
    const t = this.textures;
    this.mats = {
      wood: new THREE.MeshStandardMaterial({
        map: t.wood.map,
        bumpMap: t.wood.bumpMap,
        bumpScale: 0.025,
        roughness: 0.42,
        metalness: 0.08,
      }),
      darkWood: new THREE.MeshStandardMaterial({
        color: '#26120a',
        roughness: 0.52,
        metalness: 0.08,
      }),
      runner: new THREE.MeshStandardMaterial({
        map: t.runner,
        roughness: 0.86,
        metalness: 0.02,
      }),
      stone: new THREE.MeshStandardMaterial({
        map: t.stone,
        roughness: 0.88,
        metalness: 0.04,
      }),
      brass: new THREE.MeshStandardMaterial({
        map: t.brass,
        color: '#f5d47a',
        roughness: 0.24,
        metalness: 0.88,
      }),
      goldSatin: new THREE.MeshStandardMaterial({
        color: '#ecc25a',
        roughness: 0.28,
        metalness: 0.62,
      }),
      crimsonSatin: new THREE.MeshStandardMaterial({
        color: '#b81628',
        roughness: 0.34,
        metalness: 0.26,
      }),
      emeraldSatin: new THREE.MeshStandardMaterial({
        color: '#13603e',
        roughness: 0.38,
        metalness: 0.24,
      }),
      waxCrimson: new THREE.MeshStandardMaterial({
        color: '#9e101e',
        roughness: 0.22,
        metalness: 0.08,
      }),
      pine: new THREE.MeshStandardMaterial({
        color: '#134229',
        roughness: 0.78,
        metalness: 0.04,
      }),
      pineFrost: new THREE.MeshStandardMaterial({
        color: '#255a3b',
        roughness: 0.72,
        metalness: 0.05,
      }),
      snow: new THREE.MeshStandardMaterial({
        color: '#dde2ea',
        roughness: 0.94,
        metalness: 0.02,
      }),
      velvetMat: new THREE.MeshStandardMaterial({
        color: '#5a121b',
        roughness: 0.88,
        metalness: 0.04,
      }),
      berry: new THREE.MeshStandardMaterial({
        color: '#cc1626',
        roughness: 0.22,
        metalness: 0.14,
      }),
      ceramicRed: new THREE.MeshStandardMaterial({
        color: '#a81828',
        roughness: 0.18,
        metalness: 0.08,
      }),
      cream: new THREE.MeshStandardMaterial({
        color: '#e6d6bc',
        roughness: 0.44,
        metalness: 0.04,
      }),
      candyCane: new THREE.MeshStandardMaterial({
        map: t.candyCane,
        roughness: 0.22,
        metalness: 0.05,
      }),
      twine: new THREE.MeshStandardMaterial({
        color: '#7a2520',
        roughness: 0.9,
        metalness: 0.02,
      }),
      coal: new THREE.MeshStandardMaterial({
        color: '#1a1819',
        roughness: 0.72,
        metalness: 0.22,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: '#f2f7ff',
        roughness: 0.04,
        metalness: 0.02,
        transparent: true,
        opacity: 0.22,
        ior: 1.48,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        depthWrite: false,
      }),
      wraps: {
        tartan: new THREE.MeshStandardMaterial({ map: t.wraps.tartan, roughness: 0.44, metalness: 0.08 }),
        snowflake: new THREE.MeshStandardMaterial({ map: t.wraps.snowflake, roughness: 0.38, metalness: 0.18 }),
        candy: new THREE.MeshStandardMaterial({ map: t.wraps.candy, roughness: 0.36, metalness: 0.12 }),
        royal: new THREE.MeshStandardMaterial({ map: t.wraps.royal, roughness: 0.34, metalness: 0.24 }),
        cedar: new THREE.MeshStandardMaterial({ map: t.wraps.cedar, roughness: 0.46, metalness: 0.14 }),
        coal: new THREE.MeshStandardMaterial({ map: t.wraps.coal, roughness: 0.86, metalness: 0.04 }),
      },
    };
  }

  _buildLighting() {
    this.hemi = new THREE.HemisphereLight('#ffe9c2', '#26140c', 0.92);
    this.scene.add(this.hemi);

    // Warm golden overhead holiday chandelier key light
    this.keyLight = new THREE.DirectionalLight('#ffedd0', 1.72);
    this.keyLight.position.set(2.4, 6.2, 4.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1.5;
    this.keyLight.shadow.camera.far = 14;
    const d = 3.2;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    // Subtle cool snowy window rim fill on right so edges gleam crisply
    this.rimLight = new THREE.DirectionalLight('#a7c8f0', 0.54);
    this.rimLight.position.set(4.5, 3.2, -1.2);
    this.scene.add(this.rimLight);

    // Roaring hearth firelight emanating from inside firebox
    this.fireLight = new THREE.PointLight('#ff8f34', 4.3, 10.5, 1.55);
    this.fireLight.position.set(0, 0.72, -2.05);
    this.scene.add(this.fireLight);

    // Gentle warm spotlight directly highlighting the unwrap hero zone (zero white blow-out!)
    this.heroGlow = new THREE.PointLight('#ffdca0', 0.78, 4.8, 1.7);
    this.heroGlow.position.set(0, 1.85, 0.95);
    this.scene.add(this.heroGlow);
  }

  _buildTableAndRunner() {
    // Rich beveled honey-walnut Christmas morning dining table
    const table = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.28, 5.8), this.mats.wood);
    table.position.set(0, -0.14, 0.25);
    table.receiveShadow = true;
    this.root.add(table);

    // Brass inlay strip framing front table lip
    const trim = new THREE.Mesh(new THREE.BoxGeometry(8.42, 0.045, 0.06), this.mats.brass);
    trim.position.set(0, -0.02, 3.14);
    this.root.add(trim);

    // Knitted crimson & cream Nordic wool table runner down the center
    const runner = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.018, 5.35), this.mats.runner);
    runner.position.set(0, 0.009, 0.24);
    runner.receiveShadow = true;
    this.root.add(runner);

    // Decorative gold fringe tassels along the front edge of the runner
    for (let i = -7; i <= 7; i++) {
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.14, 6), this.mats.goldSatin);
      tassel.rotation.x = Math.PI / 2;
      tassel.position.set(i * 0.105, 0.008, 2.97);
      this.root.add(tassel);
    }

    // Heirloom burgundy-velvet & antique-brass circular charger mat under the hero gift (zero bloom blow-out!)
    const charger = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.80, 0.016, 36), this.mats.darkWood);
    charger.position.set(0, 0.024, 0.45);
    charger.receiveShadow = true;
    this.root.add(charger);

    const velvetPad = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.70, 0.012, 36), this.mats.velvetMat);
    velvetPad.position.set(0, 0.031, 0.45);
    velvetPad.receiveShadow = true;
    this.root.add(velvetPad);

    const doilyGold = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.016, 10, 44), this.mats.brass);
    doilyGold.rotation.x = Math.PI / 2;
    doilyGold.position.set(0, 0.036, 0.45);
    this.root.add(doilyGold);
  }

  _buildStoneHearthAndFire() {
    const hearth = new THREE.Group();
    hearth.position.set(0, 0, -2.55);

    // Cozy warm-toned paneled backdrop wall extending wide so zero void ever shows
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 9),
      new THREE.MeshStandardMaterial({ color: '#211411', roughness: 0.92 })
    );
    wall.position.set(0, 3.2, -0.55);
    hearth.add(wall);

    // Left & right stone fireplace piers framing the firebox
    const pierGeo = new THREE.BoxGeometry(1.15, 2.05, 0.65);
    [-1.42, 1.42].forEach((x) => {
      const pier = new THREE.Mesh(pierGeo, this.mats.stone);
      pier.position.set(x, 0.92, 0);
      hearth.add(pier);
    });

    // Upper stone lintel above firebox
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.62, 0.66), this.mats.stone);
    lintel.position.set(0, 1.65, 0);
    hearth.add(lintel);

    // Chimney breast rising above mantle
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.6, 0.48), this.mats.stone);
    chimney.position.set(0, 3.2, -0.06);
    hearth.add(chimney);

    // Dark recessed firebrick interior box
    const fireboxBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 1.45, 0.14),
      new THREE.MeshStandardMaterial({ color: '#140c0a', roughness: 0.96 })
    );
    fireboxBack.position.set(0, 0.68, -0.34);
    hearth.add(fireboxBack);

    const hearthFloor = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.16, 0.85),
      this.mats.stone
    );
    hearthFloor.position.set(0, 0.04, 0.08);
    hearth.add(hearthFloor);

    // Wrought-iron hearth fender bars
    const ironMat = new THREE.MeshStandardMaterial({ color: '#1c191a', roughness: 0.48, metalness: 0.78 });
    [-0.56, 0.56].forEach((x) => {
      const andiron = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.36, 10), ironMat);
      andiron.position.set(x, 0.24, 0.16);
      hearth.add(andiron);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), this.mats.brass);
      finial.position.set(x, 0.44, 0.16);
      hearth.add(finial);
    });
    const fenderBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.24, 10), ironMat);
    fenderBar.rotation.z = Math.PI / 2;
    fenderBar.position.set(0, 0.22, 0.18);
    hearth.add(fenderBar);

    // Stacked birch & oak fireplace logs with warm glowing ember bed
    const emberBed = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 16, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6b1a').multiplyScalar(1.35) })
    );
    emberBed.scale.set(1.25, 0.22, 0.62);
    emberBed.position.set(0, 0.14, -0.04);
    hearth.add(emberBed);

    const logMat = new THREE.MeshStandardMaterial({ color: '#2b1912', roughness: 0.94 });
    const logConfigs = [
      { pos: [-0.14, 0.24, -0.02], rot: [0.12, 0.18, 1.44], len: 0.92 },
      { pos: [0.18, 0.25, -0.06], rot: [-0.08, -0.24, 1.66], len: 0.88 },
      { pos: [0.02, 0.36, -0.08], rot: [0.22, 0.1, 1.38], len: 0.82 },
    ];
    logConfigs.forEach((lc) => {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.092, lc.len, 10), logMat);
      log.position.set(...lc.pos);
      log.rotation.set(...lc.rot);
      hearth.add(log);
    });

    // 3 Layered Custom GLSL Flickering Fire Flames!
    const flameDefs = [
      { w: 1.18, h: 1.02, x: 0.0, y: 0.68, z: -0.06, ry: 0 },
      { w: 0.84, h: 0.88, x: -0.26, y: 0.62, z: -0.02, ry: 0.22 },
      { w: 0.86, h: 0.90, x: 0.26, y: 0.63, z: -0.02, ry: -0.22 },
    ];
    flameDefs.forEach((fd, idx) => {
      const fm = createFireShaderMaterial();
      fm.uniforms.uTime.value = idx * 1.9;
      this.fireMats.push(fm);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(fd.w, fd.h, 8, 12), fm);
      plane.position.set(fd.x, fd.y, fd.z);
      plane.rotation.y = fd.ry;
      hearth.add(plane);
    });

    // Carved thick walnut mantle shelf at y = 1.96
    const mantle = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.18, 0.86), this.mats.wood);
    mantle.position.set(0, 1.98, 0.08);
    hearth.add(mantle);

    const mantleTrim = new THREE.Mesh(new THREE.BoxGeometry(4.14, 0.08, 0.78), this.mats.darkWood);
    mantleTrim.position.set(0, 1.86, 0.06);
    hearth.add(mantleTrim);

    this.root.add(hearth);
  }

  _buildMantleGarlandAndWreath() {
    const g = new THREE.Group();
    g.position.set(0, 2.04, -2.14);

    // Sculpted frosted evergreen pine swag across the mantle
    const tuftGeo = new THREE.ConeGeometry(0.11, 0.28, 6);
    for (let i = 0; i <= 26; i++) {
      const u = i / 26;
      const x = (u - 0.5) * 3.85;
      const sag = -Math.sin(u * Math.PI) * 0.14 - Math.sin(u * Math.PI * 3) * 0.04;
      for (let j = 0; j < 2; j++) {
        const tuft = new THREE.Mesh(tuftGeo, (i + j) % 3 === 0 ? this.mats.pineFrost : this.mats.pine);
        tuft.position.set(x + (j - 0.5) * 0.05, sag + (j - 0.5) * 0.04, (j === 0 ? 0.04 : -0.02));
        tuft.rotation.set(0.75 + j * 0.4, (u - 0.5) * 0.9, (j === 0 ? 1 : -1) * 0.72);
        g.add(tuft);
      }

      // Glossy crimson holly berry trios every 4th cluster
      if (i % 4 === 2) {
        for (let b = 0; b < 3; b++) {
          const berry = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.mats.berry);
          const ang = (b / 3) * Math.PI * 2;
          berry.position.set(x + Math.cos(ang) * 0.034, sag + 0.02 + Math.sin(ang) * 0.028, 0.12);
          g.add(berry);
        }
      }
    }

    // 9 Warm Twinkling Golden Fairy-Light Bulbs along the garland!
    const bulbGeo = new THREE.SphereGeometry(0.032, 10, 8);
    const sparkTex = this.textures.starSpark;
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9;
      const x = (u - 0.5) * 3.45;
      const y = -Math.sin(u * Math.PI) * 0.14 + 0.02;
      const col = i % 2 === 0 ? '#ffe092' : '#ffb862';
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.85) });
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(x, y, 0.14);
      g.add(bulb);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sparkTex,
          color: col,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.copy(bulb.position);
      halo.scale.set(0.32, 0.32, 1);
      g.add(halo);
      this.fairyLights.push({ halo, phase: i * 0.95, baseScale: 0.32 });
    }

    // Two Tailored Velvet Crimson Mantle Bows flanking left & right
    [-1.40, 1.40].forEach((x) => {
      const bow = createSculptedBow(this.mats.crimsonSatin, 0.84, true);
      bow.position.set(x, -0.02, 0.14);
      g.add(bow);
    });

    // Two Compact Brass Candlesticks standing proudly on the mantle shelf
    [-1.08, 1.08].forEach((x, idx) => {
      const holder = new THREE.Group();
      holder.position.set(x, 0.04, -0.06);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.10, 0.06, 16), this.mats.brass);
      base.position.y = 0.03;
      holder.add(base);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.035, 0.18, 12), this.mats.brass);
      stem.position.y = 0.14;
      holder.add(stem);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.038, 0.045, 14), this.mats.brass);
      cup.position.y = 0.24;
      holder.add(cup);

      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.20, 14), this.mats.cream);
      wax.position.y = 0.35;
      holder.add(wax);

      const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffda78').multiplyScalar(1.9) });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.085, 10), flameMat);
      flame.position.y = 0.50;
      holder.add(flame);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sparkTex,
          color: '#ffce6e',
          transparent: true,
          opacity: 0.80,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.position.y = 0.51;
      glow.scale.set(0.32, 0.32, 1);
      holder.add(glow);

      this.candleFlames.push({ flame, glow, phase: idx * 2.1 });
      g.add(holder);
    });

    // Festive Pine & Gold Wreath framed cleanly above the hearth mantle!
    const wreath = new THREE.Group();
    wreath.position.set(0, 0.58, -0.26);
    wreath.scale.setScalar(0.82);
    const wreathTorus = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 10, 28), this.mats.pine);
    wreath.add(wreathTorus);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 6), i % 3 === 0 ? this.mats.pineFrost : this.mats.pine);
      needle.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.05);
      needle.rotation.z = a + 0.55;
      needle.rotation.x = 0.35;
      wreath.add(needle);

      if (i % 3 === 0) {
        const ornament = new THREE.Mesh(
          new THREE.SphereGeometry(0.048, 12, 10),
          i % 6 === 0 ? this.mats.brass : this.mats.berry
        );
        ornament.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.12);
        wreath.add(ornament);
      }
    }
    const wreathBow = createSculptedBow(this.mats.crimsonSatin, 1.05, true);
    wreathBow.position.set(0, -0.44, 0.12);
    wreath.add(wreathBow);
    g.add(wreath);

    this.root.add(g);
  }

  _buildTabletopProps() {
    // 1. Steaming Ceramic Hot Cocoa Mug with Marshmallows & Cinnamon Stick (upper-left!)
    const mugGroup = new THREE.Group();
    mugGroup.position.set(-1.14, 0.0, -1.16);
    mugGroup.rotation.y = 0.46;

    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.025, 24), this.mats.darkWood);
    coaster.position.y = 0.013;
    mugGroup.add(coaster);

    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.175, 0.36, 24), this.mats.ceramicRed);
    mugBody.position.y = 0.205;
    mugBody.castShadow = true;
    mugBody.receiveShadow = true;
    mugGroup.add(mugBody);

    const mugRim = new THREE.Mesh(new THREE.TorusGeometry(0.202, 0.018, 10, 26), this.mats.cream);
    mugRim.rotation.x = Math.PI / 2;
    mugRim.position.y = 0.382;
    mugGroup.add(mugRim);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 10, 18, Math.PI * 1.15), this.mats.ceramicRed);
    handle.position.set(-0.20, 0.21, 0);
    handle.rotation.z = Math.PI * 0.45;
    mugGroup.add(handle);

    const cocoa = new THREE.Mesh(
      new THREE.CylinderGeometry(0.186, 0.186, 0.02, 22),
      new THREE.MeshStandardMaterial({ color: '#3b1c0e', roughness: 0.18, metalness: 0.05 })
    );
    cocoa.position.y = 0.35;
    mugGroup.add(cocoa);

    // 3 Pillowy floating mini marshmallows
    [[-0.06, 0.04], [0.05, -0.05], [0.02, 0.07]].forEach(([mx, mz], i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.046, 12), this.mats.snow);
      m.position.set(mx, 0.37, mz);
      m.rotation.set(0.2 * (i - 1), i * 1.1, 0.18 * (1 - i));
      mugGroup.add(m);
    });

    // Diagonal cinnamon stick resting out of cocoa
    const cinn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.022, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: '#6b3316', roughness: 0.82 })
    );
    cinn.position.set(0.08, 0.42, -0.02);
    cinn.rotation.z = -0.45;
    mugGroup.add(cinn);

    // Subtle rising cocoa steam sprites!
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.smoke,
          color: '#fff6ea',
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      );
      puff.position.set(0, 0.46 + i * 0.16, 0);
      puff.scale.set(0.22, 0.22, 1);
      mugGroup.add(puff);
      this.steamPuffs.push({ sprite: puff, phase: i * 0.25 });
    }
    this.root.add(mugGroup);

    // 2. Polished Brass Sleigh Bell + Peppermint Candy Cane + Holly Sprig (upper-right!)
    const rightProp = new THREE.Group();
    rightProp.position.set(1.14, 0.0, -1.14);
    rightProp.rotation.y = -0.42;

    const bellSphere = new THREE.Mesh(new THREE.SphereGeometry(0.185, 22, 18), this.mats.brass);
    bellSphere.position.set(-0.04, 0.185, 0.02);
    bellSphere.castShadow = true;
    rightProp.add(bellSphere);

    const bellBand = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.016, 10, 26), this.mats.brass);
    bellBand.rotation.x = Math.PI / 2;
    bellBand.position.set(-0.04, 0.185, 0.02);
    rightProp.add(bellBand);

    const bellLoop = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 16), this.mats.brass);
    bellLoop.position.set(-0.04, 0.385, 0.02);
    rightProp.add(bellLoop);

    const bellBow = createSculptedBow(this.mats.crimsonSatin, 0.56);
    bellBow.position.set(-0.04, 0.36, 0.06);
    rightProp.add(bellBow);

    // Sculpted curved peppermint candy cane leaning beside the brass bell
    const caneCurve = makeCandyCaneCurve(0.86);
    const caneGeo = new THREE.TubeGeometry(caneCurve, 26, 0.036, 12, false);
    const cane = new THREE.Mesh(caneGeo, this.mats.candyCane);
    cane.position.set(0.15, 0.04, -0.06);
    cane.rotation.set(0.22, -0.35, 0.32);
    cane.castShadow = true;
    rightProp.add(cane);

    // Holly sprig resting at base
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.mats.berry);
      const a = (i / 3) * Math.PI * 2;
      b.position.set(0.06 + Math.cos(a) * 0.035, 0.035, 0.18 + Math.sin(a) * 0.035);
      rightProp.add(b);
    }
    this.root.add(rightProp);
  }

  _buildPedestalRing() {
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#ffd978',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.74, 48), this.ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.set(0, 0.032, 0.45);
    this.root.add(this.ringMesh);

    // Diegetic 3D floating chevron arrows above active gift
    this.cueArrowsGroup = new THREE.Group();
    this.cueArrowsGroup.position.set(0, 1.38, 0.45);
    this.root.add(this.cueArrowsGroup);
  }

  _buildAmbientSparkles() {
    const count = 42;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (Math.random() - 0.5) * 4.4;
      pos[i * 3 + 1] = 0.2 + Math.random() * 2.8;
      pos[i * 3 + 2] = -2.0 + Math.random() * 4.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.starSpark,
      color: '#ffe6a8',
      size: 0.11,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ambientDust = new THREE.Points(geo, mat);
    this.root.add(this.ambientDust);
  }

  // ---- SCULPTED 3D COLLECTIBLE CHRISTMAS TOYS (7 bespoke handcrafted designs!) ----
  createToyMesh(type) {
    const g = new THREE.Group();

    if (type === 'train') {
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.28, 16), this.mats.crimsonSatin);
      boiler.rotation.z = Math.PI / 2;
      boiler.position.set(0.04, 0.16, 0);
      boiler.castShadow = true;
      g.add(boiler);

      const boilerBand = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.012, 8, 18), this.mats.brass);
      boilerBand.rotation.y = Math.PI / 2;
      boilerBand.position.set(0.08, 0.16, 0);
      g.add(boilerBand);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.20), this.mats.emeraldSatin);
      cab.position.set(-0.14, 0.19, 0);
      cab.castShadow = true;
      g.add(cab);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.032, 0.23), this.mats.brass);
      roof.position.set(-0.14, 0.31, 0);
      g.add(roof);

      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.028, 0.13, 12), this.mats.brass);
      funnel.position.set(0.13, 0.28, 0);
      g.add(funnel);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffea9c' }));
      lamp.position.set(0.19, 0.18, 0);
      g.add(lamp);

      const wheelGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.026, 14);
      [[-0.13, 0.11], [-0.13, -0.11], [0.08, 0.11], [0.08, -0.11]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeo, this.mats.brass);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.062, wz);
        g.add(w);
      });
    } else if (type === 'drum') {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 22), this.mats.crimsonSatin);
      shell.position.y = 0.12;
      shell.castShadow = true;
      g.add(shell);

      const headTop = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.015, 22), this.mats.cream);
      headTop.position.y = 0.235;
      g.add(headTop);

      [0.02, 0.225].forEach((ry) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.174, 0.016, 8, 24), this.mats.brass);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = ry;
        g.add(rim);
      });

      // Gold zig-zag drum cords
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), this.mats.goldSatin);
        cord.position.set(Math.cos(a) * 0.176, 0.12, Math.sin(a) * 0.176);
        cord.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.28;
        g.add(cord);
      }

      // Twin crossed wooden drumsticks resting on top
      [-1, 1].forEach((s) => {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.30, 8), this.mats.wood);
        stick.rotation.z = Math.PI / 2;
        stick.rotation.y = s * 0.45;
        stick.position.set(0, 0.258 + (s > 0 ? 0.012 : 0), 0);
        g.add(stick);
      });
    } else if (type === 'globe') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.165, 0.11, 20), this.mats.darkWood);
      base.position.y = 0.055;
      base.castShadow = true;
      g.add(base);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.014, 8, 22), this.mats.brass);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.11;
      g.add(collar);

      const snowMound = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), this.mats.snow);
      snowMound.scale.set(1, 0.35, 1);
      snowMound.position.y = 0.12;
      g.add(snowMound);

      const tree1 = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 7), this.mats.pine);
      tree1.position.y = 0.19;
      g.add(tree1);
      const tree2 = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.11, 7), this.mats.pineFrost);
      tree2.position.y = 0.26;
      g.add(tree2);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), new THREE.MeshBasicMaterial({ color: '#ffe484' }));
      star.position.y = 0.325;
      g.add(star);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.168, 20, 16), this.mats.glass);
      dome.position.y = 0.235;
      g.add(dome);
    } else if (type === 'gingerbread') {
      const cookieMat = new THREE.MeshStandardMaterial({ color: '#9c5a2b', roughness: 0.72 });
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.024, 18), this.mats.cream);
      stand.position.y = 0.012;
      g.add(stand);

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.042), cookieMat);
      body.position.y = 0.16;
      body.castShadow = true;
      g.add(body);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.044, 16), cookieMat);
      head.rotation.x = Math.PI / 2;
      head.position.y = 0.29;
      g.add(head);
      const arms = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.04), cookieMat);
      arms.position.y = 0.19;
      g.add(arms);
      [-0.044, 0.044].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.10, 0.04), cookieMat);
        leg.position.set(lx, 0.06, 0);
        g.add(leg);
      });
      // Gumdrop buttons + icing bow tie
      [0.13, 0.18].forEach((by, idx) => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), idx === 0 ? this.mats.berry : this.mats.emeraldSatin);
        btn.position.set(0, by, 0.024);
        g.add(btn);
      });
      const bow = createSculptedBow(this.mats.crimsonSatin, 0.28);
      bow.position.set(0, 0.23, 0.028);
      bow.rotation.x = Math.PI / 2;
      g.add(bow);
    } else if (type === 'canes') {
      const cGeo = new THREE.TubeGeometry(makeCandyCaneCurve(0.46), 20, 0.024, 10, false);
      [-1, 1].forEach((side) => {
        const c = new THREE.Mesh(cGeo, this.mats.candyCane);
        c.position.set(side * -0.06, 0.02, 0);
        c.rotation.z = side * -0.34;
        c.scale.x = side;
        c.castShadow = true;
        g.add(c);
      });
      const bow = createSculptedBow(this.mats.emeraldSatin, 0.44);
      bow.position.set(0, 0.18, 0.03);
      bow.rotation.x = Math.PI * 0.45;
      g.add(bow);
    } else if (type === 'stocking') {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.24, 16), this.mats.crimsonSatin);
      leg.position.set(-0.02, 0.17, 0);
      leg.rotation.z = 0.08;
      leg.castShadow = true;
      g.add(leg);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), this.mats.crimsonSatin);
      foot.scale.set(1.45, 0.86, 0.95);
      foot.position.set(0.06, 0.075, 0);
      g.add(foot);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.10, 0.075, 16), this.mats.snow);
      cuff.position.set(-0.03, 0.295, 0);
      g.add(cuff);

      // Gleaming gold chocolate coins overflowing out the cuff!
      for (let i = 0; i < 4; i++) {
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.014, 14), this.mats.brass);
        coin.position.set(-0.04 + (i - 1.5) * 0.032, 0.345 + (i % 2) * 0.015, (i % 2 - 0.5) * 0.03);
        coin.rotation.set(0.45, i * 0.7, 0.6);
        g.add(coin);
      }
    } else {
      // 'star': Gilded 6-Point Victorian Holiday Star Ornament on Brass Stand
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.05, 16), this.mats.darkWood);
      stand.position.y = 0.025;
      g.add(stand);

      const starGroup = new THREE.Group();
      starGroup.position.y = 0.23;
      const spikeGeo = new THREE.ConeGeometry(0.055, 0.17, 4);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sp = new THREE.Mesh(spikeGeo, this.mats.brass);
        sp.position.set(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0);
        sp.rotation.z = a - Math.PI / 2;
        sp.castShadow = true;
        starGroup.add(sp);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), this.mats.berry);
      gem.position.z = 0.02;
      starGroup.add(gem);
      g.add(starGroup);
    }

    return g;
  }

  getToyLabel(type) {
    return TOY_LABELS[type] || 'Holiday Keepsake';
  }

  // ---- SPAWN ACTIVE INTERACTIVE 3D GIFT ----
  spawnGift(kind, wrapVariant = 'tartan') {
    this.clearActiveGift();

    const root = new THREE.Group();
    const isFinale = kind === 'finale';
    const scale = isFinale ? 1.34 : 1.0;

    // Slide in briskly from right-side sleigh conveyor curve!
    root.position.set(2.35, 0.03, 0.45);
    root.scale.setScalar(scale);

    const gift = {
      kind,
      stage: isFinale ? 'ribbon' : kind, // finale walks: ribbon -> chest -> musicbox
      root,
      scale,
      enterT: 0,
      tapsDone: 0,
      tapsNeeded: 3,
      windProgress: 0,
      wobble: 0,
      shakeAmt: 0,
      lidGroup: null,
      ribbonParts: [],
      waxSeal: null,
      chestHinge: null,
      windKey: null,
      windArcMesh: null,
      finaleLayers: null,
      smokeTimer: 0,
      toyType: TOY_TYPES[Math.floor(Math.random() * TOY_TYPES.length)],
    };

    if (kind === 'ribbon') {
      this._buildRibbonBox(gift, wrapVariant);
    } else if (kind === 'chest') {
      this._buildWaxChest(gift);
    } else if (kind === 'musicbox') {
      this._buildMusicBox(gift);
    } else if (kind === 'coal') {
      this._buildCoalPrankBox(gift);
    } else if (kind === 'finale') {
      this._buildGiantFinaleGift(gift);
    }

    this.root.add(root);
    this.activeGift = gift;
    this._updateCueSignifiers(gift.stage, isFinale);
    return gift;
  }

  _buildRibbonBox(gift, wrapVariant) {
    const paperMat = this.mats.wraps[wrapVariant] || this.mats.wraps.tartan;
    const ribbonMat = wrapVariant === 'tartan' ? this.mats.goldSatin : (wrapVariant === 'candy' ? this.mats.emeraldSatin : this.mats.crimsonSatin);

    // Base box body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.60, 0.84), paperMat);
    body.position.y = 0.30;
    body.castShadow = true;
    body.receiveShadow = true;
    gift.root.add(body);

    // Subtle interior gold box lining visible when lid pops
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.76), this.mats.goldSatin);
    inner.position.y = 0.30;
    gift.root.add(inner);

    // Raised vertical satin ribbons hugging the box body
    const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.61, 0.86), ribbonMat);
    ribA.position.y = 0.30;
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.61, 0.14), ribbonMat);
    ribB.position.y = 0.30;
    gift.root.add(ribA, ribB);
    gift.ribbonParts.push(ribA, ribB);

    // Separate overhanging 3D lid + sculpted silk bow
    const lidGroup = new THREE.Group();
    lidGroup.position.y = 0.60;
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.14, 0.90), paperMat);
    lidMesh.position.y = 0.04;
    lidMesh.castShadow = true;
    lidGroup.add(lidMesh);

    const lidRibA = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.152, 0.92), ribbonMat);
    lidRibA.position.y = 0.042;
    const lidRibB = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.152, 0.145), ribbonMat);
    lidRibB.position.y = 0.042;
    lidGroup.add(lidRibA, lidRibB);

    const bow = createSculptedBow(ribbonMat, 1.25);
    bow.position.y = 0.115;
    lidGroup.add(bow);

    gift.root.add(lidGroup);
    gift.lidGroup = lidGroup;
  }

  _buildWaxChest(gift) {
    // Heirloom Cedar Chest with curved brass straps & gleaming crimson wax seal!
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.68), this.mats.wraps.cedar);
    body.position.y = 0.22;
    body.castShadow = true;
    body.receiveShadow = true;
    gift.root.add(body);

    // Brass corner straps on base
    [-0.36, 0.36].forEach((bx) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.455, 0.70), this.mats.brass);
      band.position.set(bx, 0.22, 0);
      gift.root.add(band);
    });

    // Hinged domed cedar lid pivoted at back (-Z = -0.34)
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.44, -0.34);

    const dome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.92, 18, 1, false, 0, Math.PI),
      this.mats.wraps.cedar
    );
    dome.rotation.z = Math.PI / 2;
    dome.position.set(0, 0, 0.34);
    dome.castShadow = true;
    hinge.add(dome);

    [-0.36, 0.36].forEach((bx) => {
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.344, 0.026, 8, 18, Math.PI),
        this.mats.brass
      );
      strap.rotation.y = Math.PI / 2;
      strap.position.set(bx, 0, 0.34);
      hinge.add(strap);
    });

    // Brass front latch tab
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.04), this.mats.brass);
    latch.position.set(0, -0.02, 0.68);
    hinge.add(latch);

    gift.root.add(hinge);
    gift.chestHinge = hinge;

    // Prominent Stamped Crimson Wax Seal centered on front seam!
    const waxGroup = new THREE.Group();
    waxGroup.position.set(0, 0.41, 0.365);

    const waxDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.148, 0.045, 20), this.mats.waxCrimson);
    waxDisc.rotation.x = Math.PI / 2;
    waxDisc.castShadow = true;
    waxGroup.add(waxDisc);

    const waxRim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 10, 22), this.mats.waxCrimson);
    waxRim.position.z = 0.015;
    waxGroup.add(waxRim);

    const goldStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), this.mats.brass);
    goldStar.scale.set(1, 1, 0.32);
    goldStar.position.z = 0.028;
    waxGroup.add(goldStar);

    gift.root.add(waxGroup);
    gift.waxSeal = waxGroup;
  }

  _buildMusicBox(gift) {
    // Victorian Burgundy & Gold Damask Music-Box Cube with Rotating Brass Wind-Up Key!
    // 4 Brass ball feet
    [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), this.mats.brass);
      foot.position.set(fx, 0.055, fz);
      gift.root.add(foot);
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.76), this.mats.wraps.royal);
    body.position.y = 0.35;
    body.castShadow = true;
    body.receiveShadow = true;
    gift.root.add(body);

    // Brass corner pillars & cornice trim
    [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.58, 10), this.mats.brass);
      col.position.set(cx, 0.35, cz);
      gift.root.add(col);
    });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.055, 0.82), this.mats.brass);
    trim.position.y = 0.09;
    gift.root.add(trim);

    // Hinged Royal Music-Box Lid
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.63, -0.38);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.10, 0.82), this.mats.wraps.royal);
    lid.position.set(0, 0.05, 0.38);
    lid.castShadow = true;
    hinge.add(lid);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), this.mats.brass);
    finial.position.set(0, 0.145, 0.38);
    hinge.add(finial);

    gift.root.add(hinge);
    gift.chestHinge = hinge;

    // Gleaming Rotating Brass Wind-Up Key on the right side (+X)!
    const windKey = createWindKeyMesh(this.mats.brass, 1.32);
    windKey.position.set(0.39, 0.36, 0);
    gift.root.add(windKey);
    gift.windKey = windKey;

    // 3D Diegetic Golden Wind-Up Ring hovering right above the box
    const arcMat = new THREE.MeshBasicMaterial({ color: '#ffe17a', side: THREE.DoubleSide });
    const arcMesh = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 32, 1, 0, 0.01), arcMat);
    arcMesh.position.set(0, 0.94, 0.26);
    gift.root.add(arcMesh);
    gift.windArcMesh = arcMesh;
  }

  _buildCoalPrankBox(gift) {
    // Cheeky Charred Krampus Naughty Coal Parcel ("NAUGHTY / COAL · TOSS!")
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.62, 0.82), this.mats.wraps.coal);
    body.position.y = 0.31;
    body.rotation.y = 0.09;
    body.castShadow = true;
    body.receiveShadow = true;
    gift.root.add(body);

    // Crooked loose lid slightly ajar leaking smoke!
    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, 0.62, 0);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.87, 0.12, 0.87), this.mats.wraps.coal);
    lid.position.y = 0.05;
    lid.rotation.set(0.06, -0.05, -0.04);
    lid.castShadow = true;
    lidGroup.add(lid);

    // Rough crimson-black parcel twine criss-cross
    const twineA = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.89), this.mats.twine);
    twineA.position.y = -0.25;
    const twineB = new THREE.Mesh(new THREE.BoxGeometry(0.89, 0.74, 0.05), this.mats.twine);
    twineB.position.y = -0.25;
    lidGroup.add(twineA, twineB);

    gift.root.add(lidGroup);
    gift.lidGroup = lidGroup;
  }

  _buildGiantFinaleGift(gift) {
    // Nested 3-stage Master Present: Outer Royal Satin Ribbon -> Inner Cedar Wax Chest -> Golden Music-Box Core!
    const outer = new THREE.Group();
    const innerChest = new THREE.Group();
    const innerCore = new THREE.Group();
    innerChest.visible = false;
    innerCore.visible = false;

    // Outer Stage 1: Royal Burgundy + Gold Satin Ribbon & Oversized Bow
    const outerBody = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.64, 0.88), this.mats.wraps.royal);
    outerBody.position.y = 0.32;
    outerBody.castShadow = true;
    outer.add(outerBody);

    const oRibA = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 0.90), this.mats.goldSatin);
    oRibA.position.y = 0.32;
    const oRibB = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.65, 0.16), this.mats.goldSatin);
    oRibB.position.y = 0.32;
    outer.add(oRibA, oRibB);

    const oLid = new THREE.Group();
    oLid.position.y = 0.64;
    const oLidBox = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.15, 0.94), this.mats.wraps.royal);
    oLidBox.position.y = 0.05;
    oLidBox.castShadow = true;
    oLid.add(oLidBox);
    const oBow = createSculptedBow(this.mats.goldSatin, 1.42);
    oBow.position.y = 0.13;
    oLid.add(oBow);
    outer.add(oLid);

    // Stage 2: Nested Cedar Wax Chest
    const tmpChest = { root: innerChest, ribbonParts: [] };
    this._buildWaxChest(tmpChest);
    innerChest.scale.setScalar(0.90);

    // Stage 3: Nested Golden Music-Box Core
    const tmpCore = { root: innerCore, ribbonParts: [] };
    this._buildMusicBox(tmpCore);
    innerCore.scale.setScalar(0.84);

    gift.root.add(outer, innerChest, innerCore);
    gift.lidGroup = oLid;
    gift.ribbonParts = [oRibA, oRibB];
    gift.finaleLayers = {
      outer,
      innerChest,
      innerCore,
      chestHinge: tmpChest.chestHinge,
      waxSeal: tmpChest.waxSeal,
      coreHinge: tmpCore.chestHinge,
      windKey: tmpCore.windKey,
      windArcMesh: tmpCore.windArcMesh,
    };
  }

  _updateCueSignifiers(stage, isFinale = false) {
    // Clear previous 3D chevrons
    while (this.cueArrowsGroup.children.length > 0) {
      this.cueArrowsGroup.remove(this.cueArrowsGroup.children[0]);
    }
    this.cueArrowsGroup.userData.stage = stage;

    const ringColors = {
      ribbon: '#ffd974',
      chest: '#ff9d42',
      musicbox: '#76e8a6',
      coal: '#ff3b38',
    };
    this.ringMat.color.set(ringColors[stage] || '#ffd974');
    this.ringMat.opacity = isFinale ? 0.72 : 0.48;

    const mat = new THREE.MeshBasicMaterial({
      color: ringColors[stage] || '#ffd974',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    if (stage === 'ribbon') {
      // Glowing golden left-right swipe arrows
      [-1, 1].forEach((dir) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.19, 4), mat);
        cone.rotation.z = dir * -Math.PI / 2;
        cone.position.set(dir * 0.44, 0, 0);
        this.cueArrowsGroup.add(cone);
      });
    } else if (stage === 'chest') {
      // Glowing downward tap pointer above wax seal
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.21, 4), mat);
      cone.rotation.z = Math.PI;
      cone.position.set(0, 0.08, 0.22);
      this.cueArrowsGroup.add(cone);
    } else if (stage === 'musicbox') {
      // Glowing circular wind ring above key
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 24, Math.PI * 1.55), mat);
      ring.position.set(0.45, -0.35, 0.14);
      this.cueArrowsGroup.add(ring);
    } else if (stage === 'coal') {
      // Urgent stacked crimson UP-FLICK chevrons!
      [0, 0.22].forEach((oy) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), mat);
        cone.position.set(0, oy, 0);
        this.cueArrowsGroup.add(cone);
      });
    }
  }

  // ---- INTERACTION FEEDBACK & PHYSICAL UNWRAP ANIMATIONS ----

  // Swipe ribbon (returns { opened: true, finaleAdvance: bool, toyType })
  triggerRibbonSwipe(dir = 1) {
    const g = this.activeGift;
    if (!g || g.stage !== 'ribbon') return null;

    this.fireBoost = Math.min(1, this.fireBoost + 0.35);

    // Pop lid spinning into the air!
    if (g.lidGroup) {
      this._detachFlying(g.lidGroup, new THREE.Vector3(dir * 2.1, 3.6, -1.2), new THREE.Vector3(4.5, dir * 5.2, -dir * 4.0));
      g.lidGroup = null;
    }
    g.ribbonParts.forEach((rp, idx) => {
      const s = idx % 2 === 0 ? dir : -dir;
      this._detachFlying(rp, new THREE.Vector3(s * 2.6, 2.2, 0.8), new THREE.Vector3(3, s * 6, 4));
    });
    g.ribbonParts = [];
    this._spawnSparkBurst(new THREE.Vector3(0, 0.85, 0.45), 22, '#ffe082');

    if (g.kind === 'finale') {
      // Advance finale to Stage 2: Nested Cedar Wax Chest!
      const fl = g.finaleLayers;
      this._detachFlying(fl.outer, new THREE.Vector3(-dir * 1.8, 1.4, -1.6), new THREE.Vector3(2, 3, -2));
      fl.innerChest.visible = true;
      g.stage = 'chest';
      g.chestHinge = fl.chestHinge;
      g.waxSeal = fl.waxSeal;
      g.tapsDone = 0;
      g.tapsNeeded = 3;
      g.wobble = 1.0;
      this._updateCueSignifiers('chest', true);
      return { opened: false, finaleAdvance: true, nextStage: 'chest' };
    }

    const toy = this._launchRewardToy(g.toyType);
    this._detachFlying(g.root, new THREE.Vector3(-dir * 1.4, 0.7, -2.1), new THREE.Vector3(1.8, 2.4, -1.5), 0.55);
    this.activeGift = null;
    return { opened: true, toyType: toy };
  }

  // Rapid Tap Wax-Sealed Cedar Chest
  triggerChestTap() {
    const g = this.activeGift;
    if (!g || g.stage !== 'chest') return null;

    g.tapsDone++;
    g.shakeAmt = 0.22;
    g.wobble = 0.85;
    this._spawnSparkBurst(new THREE.Vector3(0, 0.48, 0.82), 10, '#ff6854');

    if (g.waxSeal) {
      const remain = Math.max(0, 1 - g.tapsDone / g.tapsNeeded);
      g.waxSeal.scale.setScalar(0.4 + remain * 0.6);
      g.waxSeal.rotation.z += 0.55;
    }

    if (g.tapsDone < g.tapsNeeded) {
      return { opened: false, tapsDone: g.tapsDone, tapsNeeded: g.tapsNeeded };
    }

    // Cracked completely! Swing lid open & shatter wax seal!
    if (g.waxSeal) {
      this._detachFlying(g.waxSeal, new THREE.Vector3(0.5, 2.6, 1.8), new THREE.Vector3(8, 6, 5));
      g.waxSeal = null;
    }
    if (g.chestHinge) {
      g.chestHinge.rotation.x = -1.95;
    }
    this._spawnSparkBurst(new THREE.Vector3(0, 0.75, 0.45), 26, '#ffd268');
    this.fireBoost = Math.min(1, this.fireBoost + 0.4);

    if (g.kind === 'finale') {
      const fl = g.finaleLayers;
      this._detachFlying(fl.innerChest, new THREE.Vector3(1.8, 1.5, -1.4), new THREE.Vector3(2.2, -3.2, 2));
      fl.innerCore.visible = true;
      g.stage = 'musicbox';
      g.chestHinge = fl.coreHinge;
      g.windKey = fl.windKey;
      g.windArcMesh = fl.windArcMesh;
      g.windProgress = 0;
      g.wobble = 1.0;
      this._updateCueSignifiers('musicbox', true);
      return { opened: false, finaleAdvance: true, nextStage: 'musicbox' };
    }

    const toy = this._launchRewardToy(g.toyType);
    this._detachFlying(g.root, new THREE.Vector3(1.5, 0.8, -1.9), new THREE.Vector3(-1.6, -2.8, 1.4), 0.58);
    this.activeGift = null;
    return { opened: true, toyType: toy };
  }

  // Hold to Wind Brass Music-Box Key
  updateMusicBoxWind(dt, holding) {
    const g = this.activeGift;
    if (!g || g.stage !== 'musicbox') return null;

    if (holding) {
      const speed = g.kind === 'finale' ? 1.12 : 1.42;
      g.windProgress = Math.min(1, g.windProgress + dt * speed);
      if (g.windKey) {
        g.windKey.rotation.x += dt * (11 + g.windProgress * 12);
      }
      g.shakeAmt = Math.max(g.shakeAmt, 0.035 + g.windProgress * 0.085);
      if (Math.random() < 0.35) {
        this._spawnSparkBurst(new THREE.Vector3(0.45, 0.44, 0.45), 1, '#ffe48c');
      }
    } else {
      g.windProgress = Math.max(0, g.windProgress - dt * 0.55);
    }

    if (g.windArcMesh) {
      g.windArcMesh.geometry.dispose();
      const angle = Math.max(0.05, g.windProgress * Math.PI * 2);
      g.windArcMesh.geometry = new THREE.RingGeometry(0.26, 0.35, 32, 1, Math.PI / 2, angle);
      g.windArcMesh.visible = g.windProgress > 0.01;
    }

    if (g.windProgress < 1) {
      return { opened: false, progress: g.windProgress };
    }

    // POP-BOING! Hide world wind ring immediately, open hinged lid & launch reward (or Grand Snowglobe!)
    if (g.windArcMesh) {
      g.windArcMesh.visible = false;
    }
    if (g.chestHinge) {
      g.chestHinge.rotation.x = -2.0;
    }
    this._spawnSparkBurst(new THREE.Vector3(0, 0.9, 0.45), g.kind === 'finale' ? 46 : 28, '#fff0a4');
    this.fireBoost = 1.0;

    if (g.kind === 'finale') {
      this._detachFlying(g.root, new THREE.Vector3(0, 1.4, -2.5), new THREE.Vector3(2.4, 3.6, 2.2), 0.7);
      this.activeGift = null;
      this.spawnGrandSnowglobe();
      return { opened: true, progress: 1, finaleComplete: true };
    }

    const toy = this._launchRewardToy(g.toyType);
    this._detachFlying(g.root, new THREE.Vector3(-1.3, 1.0, -2.0), new THREE.Vector3(2.4, 3.1, -1.8), 0.6);
    this.activeGift = null;
    return { opened: true, progress: 1, toyType: toy };
  }

  // Flick UP to Toss Krampus's Naughty Coal Parcel cleanly off the table!
  triggerCoalToss() {
    const g = this.activeGift;
    if (!g || g.stage !== 'coal') return false;

    this._spawnSparkBurst(new THREE.Vector3(0, 0.55, 0.45), 18, '#ffd974');
    this._detachFlying(g.root, new THREE.Vector3((Math.random() - 0.5) * 1.4, 5.4, -5.6), new THREE.Vector3(-7.5, 4.2, 3.5), 0.85);
    this.activeGift = null;
    return true;
  }

  // Accidentally opened Krampus's Coal Box -> Hilarious Soot Puff + Lumpy Coal!
  triggerCoalTrap() {
    const g = this.activeGift;
    if (!g || g.stage !== 'coal') return false;

    this._spawnSmokeBurst(new THREE.Vector3(0, 0.65, 0.45), 18);
    if (g.lidGroup) {
      this._detachFlying(g.lidGroup, new THREE.Vector3(0.6, 3.2, 1.2), new THREE.Vector3(7, 4, -5));
    }

    // Pop a smoking bumpy black coal lump onto a tabletop slot
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 0), this.mats.coal);
    lump.scale.set(1.18, 0.84, 0.96);
    lump.position.set(0, 0.55, 0.45);
    lump.castShadow = true;
    this.root.add(lump);
    const idx = this.coalLumps.length;
    const target = new THREE.Vector3((idx % 2 === 0 ? -1.08 : 1.08), 0.11, 0.78 + Math.floor(idx / 2) * 0.28);
    this.flyingToys.push({
      mesh: lump,
      start: lump.position.clone(),
      end: target,
      targetRotY: Math.random() * Math.PI,
      t: 0,
      dur: 0.62,
      isCoal: true,
    });
    this.coalLumps.push(lump);

    this._detachFlying(g.root, new THREE.Vector3(0, 0.4, -1.8), new THREE.Vector3(2, -3, 2), 0.55);
    this.activeGift = null;
    return true;
  }

  _launchRewardToy(toyType) {
    const mesh = this.createToyMesh(toyType);
    mesh.position.set(0, 0.52, 0.45);
    mesh.scale.setScalar(0.35);
    this.root.add(mesh);

    const slot = DISPLAY_SLOTS[this.displayToys.length % DISPLAY_SLOTS.length];
    const layerLift = Math.floor(this.displayToys.length / DISPLAY_SLOTS.length) * 0.24;
    const end = new THREE.Vector3(slot.x, 0.02 + layerLift, slot.z);

    this.flyingToys.push({
      mesh,
      start: mesh.position.clone(),
      end,
      targetRotY: slot.ry,
      t: 0,
      dur: 0.72,
      isCoal: false,
    });
    this.displayToys.push(mesh);
    return toyType;
  }

  // ---- GRAND FINALE SHOWSTOPPER: ILLUMINATED CRYSTAL SNOWGLOBE ----
  spawnGrandSnowglobe() {
    if (this.grandSnowglobe) return;

    const g = new THREE.Group();
    g.position.set(0, 0.03, 0.34);
    g.scale.setScalar(0.05);

    // Ornate stepped walnut & brushed-brass music-box pedestal
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.52, 0.16, 28), this.mats.darkWood);
    base1.position.y = 0.08;
    base1.castShadow = true;
    g.add(base1);

    const brassBand = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.024, 10, 32), this.mats.brass);
    brassBand.rotation.x = Math.PI / 2;
    brassBand.position.y = 0.16;
    g.add(brassBand);

    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.44, 0.10, 28), this.mats.crimsonSatin);
    base2.position.y = 0.21;
    g.add(base2);

    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.085, 0.03), this.mats.brass);
    plaque.position.set(0, 0.12, 0.47);
    g.add(plaque);

    // Spinning brass music-box key on pedestal side
    const sideKey = createWindKeyMesh(this.mats.brass, 0.65);
    sideKey.position.set(0.44, 0.11, 0);
    g.add(sideKey);
    g.userData.sideKey = sideKey;

    // Crisp Alpine Holiday Village inside crystal glass dome (tall, high-contrast, zero white blow-out!)
    const snowFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.37, 0.075, 28), this.mats.snow);
    snowFloor.position.y = 0.285;
    g.add(snowFloor);

    // Multi-tiered Decorated Christmas Tree with Ruby & Gold Baubles + Glowing Star Topper
    const tree = new THREE.Group();
    tree.position.set(-0.14, 0.31, -0.05);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.08, 8), this.mats.darkWood);
    trunk.position.y = 0.04;
    tree.add(trunk);
    [
      { r: 0.145, h: 0.21, y: 0.14, mat: this.mats.pine },
      { r: 0.115, h: 0.18, y: 0.27, mat: this.mats.pineFrost },
      { r: 0.078, h: 0.15, y: 0.38, mat: this.mats.pine },
    ].forEach((tier, tIdx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 8), tier.mat);
      cone.position.y = tier.y;
      tree.add(cone);
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2 + tIdx * 0.7;
        const bauble = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 8, 8),
          (b + tIdx) % 2 === 0 ? this.mats.berry : this.mats.brass
        );
        bauble.position.set(Math.cos(ang) * tier.r * 0.84, tier.y - 0.04, Math.sin(ang) * tier.r * 0.84);
        tree.add(bauble);
      }
    });
    const topper = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.042, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe894').multiplyScalar(1.85) })
    );
    topper.position.y = 0.48;
    tree.add(topper);
    g.add(tree);

    // Cozy Miniature Crimson & Timber Alpine Cottage with Snowy Gable Roof & Warm Glowing Windows!
    const cottage = new THREE.Group();
    cottage.position.set(0.14, 0.31, 0.05);
    cottage.rotation.y = -0.32;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.17, 0.17), this.mats.crimsonSatin);
    cabin.position.y = 0.085;
    cottage.add(cabin);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.095, 0.02), this.mats.darkWood);
    door.position.set(-0.04, 0.048, 0.085);
    cottage.add(door);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.165, 0.13, 4), this.mats.snow);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.225;
    cottage.add(roof);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.09, 0.042), this.mats.stone);
    chimney.position.set(0.055, 0.23, -0.02);
    cottage.add(chimney);
    const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd86b').multiplyScalar(1.85) });
    const winFront = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.058), winMat);
    winFront.position.set(0.042, 0.098, 0.088);
    cottage.add(winFront);
    const winSide = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.058), winMat);
    winSide.rotation.y = Math.PI / 2;
    winSide.position.set(0.098, 0.098, 0);
    cottage.add(winSide);
    g.add(cottage);

    // Tiny golden miniature sleigh in front of the tree
    const miniSleigh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.068), this.mats.brass);
    miniSleigh.position.set(-0.02, 0.345, 0.19);
    miniSleigh.rotation.y = 0.35;
    g.add(miniSleigh);

    // 48 Continuously Swirling 3D Snowflakes inside the crystal sphere!
    const flakeCount = 48;
    const flakePos = new Float32Array(flakeCount * 3);
    const flakeData = [];
    for (let i = 0; i < flakeCount; i++) {
      const rad = 0.08 + Math.random() * 0.29;
      const ang = Math.random() * Math.PI * 2;
      const y = 0.36 + Math.random() * 0.50;
      flakePos[i * 3 + 0] = Math.cos(ang) * rad;
      flakePos[i * 3 + 1] = y;
      flakePos[i * 3 + 2] = Math.sin(ang) * rad;
      flakeData.push({ rad, ang, y, spd: 0.7 + Math.random() * 1.1 });
    }
    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
    const flakeMat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 0.036,
      transparent: true,
      opacity: 0.92,
    });
    const flakes = new THREE.Points(flakeGeo, flakeMat);
    flakes.userData.flakeData = flakeData;
    g.add(flakes);
    this.snowglobeFlakes = flakes;

    // Ultra-clear Blown Crystal Glass Dome with subtle specular rim halo
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 24), this.mats.glass);
    dome.position.y = 0.58;
    g.add(dome);

    // Soft warm cottage lantern glow (balanced so snow stays crisp white!)
    const innerLight = new THREE.PointLight('#ffda86', 0.85, 2.4, 1.8);
    innerLight.position.set(0.08, 0.50, 0.12);
    g.add(innerLight);

    this.root.add(g);
    this.grandSnowglobe = g;
    this._updateCueSignifiers('none', false);
    this.ringMat.opacity = 0.55;
    this.ringMat.color.set('#ffe088');
  }

  // ---- COMEDY ENDING: NAUGHTY LIST COAL SHOWCASE ----
  showCoalEnding() {
    this.clearActiveGift();
    if (this.grandSnowglobe) {
      this.root.remove(this.grandSnowglobe);
      this.grandSnowglobe = null;
    }

    const g = new THREE.Group();
    g.position.set(0, 0.03, 0.42);

    // 3 Lumpy smoking black coal chunks stacked playfully
    const chunks = [
      { pos: [-0.22, 0.14, 0.05], s: [1.3, 0.9, 1.1] },
      { pos: [0.20, 0.15, -0.04], s: [1.1, 1.0, 1.25] },
      { pos: [0.0, 0.30, 0.02], s: [1.25, 0.95, 1.0] },
    ];
    chunks.forEach((c) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), this.mats.coal);
      m.position.set(...c.pos);
      m.scale.set(...c.s);
      m.castShadow = true;
      g.add(m);
    });

    // Lonely crooked candy cane leaning on the coal pile
    const cane = new THREE.Mesh(new THREE.TubeGeometry(makeCandyCaneCurve(0.62), 20, 0.026, 10, false), this.mats.candyCane);
    cane.position.set(0.36, 0.02, 0.08);
    cane.rotation.z = 0.55;
    g.add(cane);

    // Wooden "NAUGHTY LIST! Better luck next December!" plaque
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.34, 0.045),
      new THREE.MeshStandardMaterial({ map: this.textures.coalTag, roughness: 0.65 })
    );
    plaque.position.set(0, 0.22, 0.42);
    plaque.rotation.x = -0.22;
    plaque.castShadow = true;
    g.add(plaque);

    this.root.add(g);
    this.coalEndingGroup = g;
    this._spawnSmokeBurst(new THREE.Vector3(0, 0.45, 0.42), 18);
  }

  _detachFlying(obj, vel, angVel, ttl = 0.85) {
    if (!obj || !obj.parent) return;
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();
    obj.getWorldPosition(worldPos);
    obj.getWorldQuaternion(worldQuat);
    obj.getWorldScale(worldScale);
    obj.parent.remove(obj);
    obj.position.copy(worldPos);
    obj.quaternion.copy(worldQuat);
    obj.scale.copy(worldScale);
    this.root.add(obj);
    this.flyingParts.push({ mesh: obj, vel, angVel, t: 0, ttl });
  }

  _spawnSparkBurst(origin, count, colorHex) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.starSpark,
        color: colorHex,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(origin);
      const sz = 0.14 + Math.random() * 0.16;
      sp.scale.set(sz, sz, 1);
      this.root.add(sp);

      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.particles.push({
        sprite: sp,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 1.5 + Math.random() * 2.6, Math.sin(ang) * spd),
        gravity: 5.5,
        t: 0,
        ttl: 0.55 + Math.random() * 0.35,
        isSmoke: false,
      });
    }
  }

  _spawnSmokeBurst(origin, count) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.smoke,
        color: '#464140',
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(origin);
      const sz = 0.24 + Math.random() * 0.24;
      sp.scale.set(sz, sz, 1);
      this.root.add(sp);

      const ang = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.4;
      this.particles.push({
        sprite: sp,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 1.0 + Math.random() * 1.4, Math.sin(ang) * spd),
        gravity: -0.6,
        t: 0,
        ttl: 0.75 + Math.random() * 0.45,
        isSmoke: true,
      });
    }
  }

  clearActiveGift() {
    if (this.activeGift) {
      this.root.remove(this.activeGift.root);
      this.activeGift = null;
    }
    while (this.cueArrowsGroup.children.length > 0) {
      this.cueArrowsGroup.remove(this.cueArrowsGroup.children[0]);
    }
  }

  resetForNewRun() {
    this.clearActiveGift();
    this.displayToys.forEach((m) => this.root.remove(m));
    this.displayToys = [];
    this.coalLumps.forEach((m) => this.root.remove(m));
    this.coalLumps = [];
    this.flyingToys.forEach((ft) => this.root.remove(ft.mesh));
    this.flyingToys = [];
    this.flyingParts.forEach((fp) => this.root.remove(fp.mesh));
    this.flyingParts = [];
    if (this.grandSnowglobe) {
      this.root.remove(this.grandSnowglobe);
      this.grandSnowglobe = null;
      this.snowglobeFlakes = null;
    }
    if (this.coalEndingGroup) {
      this.root.remove(this.coalEndingGroup);
      this.coalEndingGroup = null;
    }
    this.fireBoost = 0;
  }

  update(dt, fever = 0) {
    this.time += dt;
    this.fever = fever;
    this.fireBoost = Math.max(0, this.fireBoost - dt * 1.2);

    // 1. Crackling GLSL fireplace flames + flickering warm firelight
    const flicker = Math.sin(this.time * 13.4) * 0.32 + Math.sin(this.time * 21.7) * 0.18;
    this.fireLight.intensity = 4.6 + flicker + this.fireBoost * 1.8 + fever * 1.1;
    this.fireMats.forEach((fm) => {
      fm.uniforms.uTime.value += dt;
      fm.uniforms.uBoost.value = this.fireBoost + fever * 0.4;
    });

    // 2. Twinkling mantle fairy lights & candlestick flames
    this.fairyLights.forEach((fl) => {
      const pulse = 0.82 + 0.28 * Math.sin(this.time * (3.2 + fever * 2.5) + fl.phase);
      fl.halo.scale.setScalar(fl.baseScale * pulse);
      fl.halo.material.opacity = 0.52 + 0.34 * pulse;
    });
    this.candleFlames.forEach((cf) => {
      const s = 0.92 + 0.14 * Math.sin(this.time * 11 + cf.phase);
      cf.flame.scale.set(1, s, 1);
      cf.glow.scale.setScalar(0.36 * s);
    });

    // 3. Steaming Hot Cocoa wisps
    this.steamPuffs.forEach((sp) => {
      const u = (this.time * 0.24 + sp.phase) % 1;
      sp.sprite.position.y = 0.44 + u * 0.62;
      sp.sprite.position.x = Math.sin(this.time * 1.8 + sp.phase * 6) * 0.05;
      const sc = 0.14 + u * 0.22;
      sp.sprite.scale.set(sc, sc, 1);
      sp.sprite.material.opacity = Math.sin(u * Math.PI) * 0.26;
    });

    // 4. Ambient golden holiday dust sparkles
    if (this.ambientDust) {
      const pos = this.ambientDust.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 0.16;
        if (y < 0.15) y = 3.0;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // 5. Active interactive 3D gift slide-in, idle wobble, shake & coal smoke leaks
    if (this.activeGift) {
      const g = this.activeGift;
      g.enterT = Math.min(1, g.enterT + dt * 4.4);
      const ease = 1 - Math.pow(1 - g.enterT, 3);
      const targetX = 0;
      g.root.position.x = THREE.MathUtils.lerp(2.35, targetX, ease);

      g.wobble = Math.max(0, g.wobble - dt * 2.4);
      g.shakeAmt = Math.max(0, g.shakeAmt - dt * 1.1);

      const rattle = g.stage === 'coal'
        ? Math.sin(this.time * 26) * 0.045
        : Math.sin(this.time * 38) * g.shakeAmt;
      g.root.rotation.z = rattle;
      g.root.rotation.y = Math.sin(this.time * 2.2) * 0.08 + (g.stage === 'musicbox' ? -0.14 : 0);

      const squash = 1 + Math.sin(g.wobble * Math.PI * 2) * 0.11 * g.wobble + g.windProgress * 0.08;
      const inv = 1 / Math.sqrt(squash);
      g.root.scale.set(g.scale * inv, g.scale * squash, g.scale * inv);

      if (g.stage === 'coal') {
        g.smokeTimer += dt;
        if (g.smokeTimer > 0.24) {
          g.smokeTimer = 0;
          this._spawnSmokeBurst(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.72, 0.45), 1);
        }
      }

      // Animate floating diegetic chevrons
      const stage = this.cueArrowsGroup.userData.stage;
      this.cueArrowsGroup.position.y = (g.kind === 'finale' ? 1.56 : 1.24) + Math.sin(this.time * 5.2) * 0.07;
      if (stage === 'ribbon') {
        const spread = 0.42 + Math.abs(Math.sin(this.time * 4.5)) * 0.16;
        if (this.cueArrowsGroup.children[0]) this.cueArrowsGroup.children[0].position.x = -spread;
        if (this.cueArrowsGroup.children[1]) this.cueArrowsGroup.children[1].position.x = spread;
      } else if (stage === 'musicbox' && this.cueArrowsGroup.children[0]) {
        this.cueArrowsGroup.children[0].rotation.z -= dt * 3.8;
      }
    }

    // 6. Pedestal glow pulse
    this.ringMesh.scale.setScalar(1 + Math.sin(this.time * 4.2) * 0.035);

    // 7. Flying unwrapped toys arcing smoothly onto their tabletop display slots!
    for (let i = this.flyingToys.length - 1; i >= 0; i--) {
      const ft = this.flyingToys[i];
      ft.t += dt / ft.dur;
      const u = Math.min(1, ft.t);
      const ease = 1 - Math.pow(1 - u, 3);
      ft.mesh.position.lerpVectors(ft.start, ft.end, ease);
      ft.mesh.position.y += Math.sin(u * Math.PI) * (ft.isCoal ? 0.65 : 1.15);
      ft.mesh.rotation.y = THREE.MathUtils.lerp(0, ft.targetRotY + Math.PI * 2, ease);
      const sc = ft.isCoal ? 1 : THREE.MathUtils.lerp(0.35, 1.0, Math.min(1, u * 1.4));
      ft.mesh.scale.setScalar(sc);
      if (u >= 1) {
        ft.mesh.rotation.y = ft.targetRotY;
        this.flyingToys.splice(i, 1);
      }
    }

    // 8. Grand Crystal Snowglobe reveal bloom & continuous swirling snow!
    if (this.grandSnowglobe) {
      const cur = this.grandSnowglobe.scale.x;
      const next = THREE.MathUtils.lerp(cur, 1.12, Math.min(1, dt * 4.5));
      this.grandSnowglobe.scale.setScalar(next);
      this.grandSnowglobe.rotation.y += dt * 0.32;
      if (this.grandSnowglobe.userData.sideKey) {
        this.grandSnowglobe.userData.sideKey.rotation.x += dt * 2.8;
      }
      if (this.snowglobeFlakes) {
        const pos = this.snowglobeFlakes.geometry.attributes.position;
        const data = this.snowglobeFlakes.userData.flakeData;
        for (let i = 0; i < data.length; i++) {
          const f = data[i];
          f.ang += dt * f.spd;
          f.y -= dt * 0.14;
          if (f.y < 0.30) f.y = 0.84;
          pos.setXYZ(i, Math.cos(f.ang) * f.rad, f.y, Math.sin(f.ang) * f.rad);
        }
        pos.needsUpdate = true;
      }
    }

    // 9. Coal ending gentle smoke trickle
    if (this.coalEndingGroup && Math.random() < dt * 4.5) {
      this._spawnSmokeBurst(new THREE.Vector3((Math.random() - 0.5) * 0.35, 0.38, 0.42), 1);
    }

    // 10. Detached flying lids, ribbons & exploded boxes
    for (let i = this.flyingParts.length - 1; i >= 0; i--) {
      const fp = this.flyingParts[i];
      fp.t += dt;
      fp.vel.y -= 9.2 * dt;
      fp.mesh.position.addScaledVector(fp.vel, dt);
      fp.mesh.rotation.x += fp.angVel.x * dt;
      fp.mesh.rotation.y += fp.angVel.y * dt;
      fp.mesh.rotation.z += fp.angVel.z * dt;
      if (fp.t > fp.ttl * 0.65) {
        const fade = Math.max(0.01, 1 - (fp.t - fp.ttl * 0.65) / (fp.ttl * 0.35));
        fp.mesh.scale.multiplyScalar(Math.pow(fade, 0.12));
      }
      if (fp.t >= fp.ttl) {
        this.root.remove(fp.mesh);
        this.flyingParts.splice(i, 1);
      }
    }

    // 11. Sparkle & chimney-soot smoke particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += dt;
      p.vel.y -= p.gravity * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      const life = 1 - p.t / p.ttl;
      p.sprite.material.opacity = Math.max(0, life * (p.isSmoke ? 0.72 : 1.0));
      if (p.isSmoke) {
        p.sprite.scale.multiplyScalar(1 + dt * 0.75);
      }
      if (p.t >= p.ttl) {
        this.root.remove(p.sprite);
        p.sprite.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }
}
