// ============================================================================
// WORLD TERRAIN, SKY, DAY/NIGHT, 5 REGIONS, CHUNK STREAMING & COLLISIONS
// ============================================================================
import { CONFIG, WORLD_REGIONS } from "./config.js";
import { gameState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { showCombatToast } from "./effects.js";
import { isModalOpen } from "./player.js";

// 3. MATH & TERRAIN HEIGHT HELPERS
// ============================================================================
export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function isNightTime() {
  return gameState.timeOfDay < 0.23 || gameState.timeOfDay > 0.77;
}

export function getRegionWeights(x, z) {
  const villageW = 1 - smoothstep(32, 68, Math.hypot(x + 95, z - 85));
  const forestW = 1 - smoothstep(36, 74, Math.hypot(x + 105, z + 85));
  const desertW = 1 - smoothstep(38, 76, Math.hypot(x - 105, z - 85));
  const cityW = 1 - smoothstep(38, 66, Math.hypot(x, z + 135));
  const mountainW = 1 - smoothstep(32, 78, Math.hypot(x - 120, z + 105));
  return {
    village: villageW,
    forest: forestW,
    desert: desertW,
    city: cityW,
    mountains: mountainW
  };
}

export function getRegionAt(x, z) {
  let best = null;
  let bestScore = -1;
  for (let i = 0; i < WORLD_REGIONS.length; i++) {
    const reg = WORLD_REGIONS[i];
    const d = Math.hypot(x - reg.x, z - reg.z);
    if (d <= reg.radius) {
      const score = 1 - d / reg.radius;
      if (score > bestScore) {
        bestScore = score;
        best = reg;
      }
    }
  }
  return best ? best.name : "Aethelgard Borderlands";
}

export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const w = getRegionWeights(x, z);

  // Keep central courtyard relatively level around spawn (0, 0)
  const flatFactor = smoothstep(8, 22, dist);
  const baseHills =
    (Math.sin(x * 0.065) * Math.cos(z * 0.065) * 3.1 +
      Math.sin(x * 0.135 + 1.1) * Math.sin(z * 0.12 - 0.5) * 1.35 +
      Math.cos((x + z) * 0.04) * 2.1) *
    flatFactor;

  // 1. Village (-95, 85): gently flattened sunny meadow
  const villageDist = Math.hypot(x + 95, z - 85);
  const villageFlat = 1 - smoothstep(18, 42, villageDist);
  let h = baseHills * (1 - villageFlat * 0.88) + 1.35 * villageFlat;

  // 2. Fortified City (0, -135): smooth plateau with southern approach ramp
  const cityDist = Math.hypot(x, z + 135);
  const cityFlat = 1 - smoothstep(28, 50, cityDist);
  const rampMask = (1 - smoothstep(6, 15, Math.abs(x))) * smoothstep(-74, -104, z) * (1 - smoothstep(-104, -120, z));
  const cityLevel = Math.max(cityFlat, rampMask * 0.85);
  h = h * (1 - cityLevel * 0.92) + 3.2 * cityLevel;

  // 3. Desert (105, 85): rolling sand dunes, level pads for pyramid & oasis
  const dunes =
    Math.sin(x * 0.055 + z * 0.028) * 2.5 +
    Math.cos(z * 0.072 - x * 0.02) * 1.45;
  const pyramidPad = 1 - smoothstep(14, 24, Math.hypot(x - 115, z - 95));
  const oasisPad = 1 - smoothstep(8, 17, Math.hypot(x - 82, z - 68));
  const desertH = dunes * (1 - pyramidPad * 0.85) * (1 - oasisPad * 0.9) + (oasisPad * -0.5);
  h = h * (1 - w.desert * 0.82) + desertH * (w.desert * 0.82);

  // 4. Forest (-105, -85): rolling woodland slopes with level shrine glade
  const shrinePad = 1 - smoothstep(10, 22, Math.hypot(x + 105, z + 85));
  h = h * (1 - shrinePad * 0.82) + 1.6 * shrinePad;

  // 5. Mountains (120, -105): tall alpine massif with flat summit terrace
  const mDist = Math.hypot(x - 120, z + 105);
  const mountainDome = (1 - smoothstep(16, 76, mDist)) * 21.5;
  const ridgeDetail =
    (Math.abs(Math.sin(x * 0.085 + 0.4)) * 5.2 +
      Math.abs(Math.cos(z * 0.08 - 0.3)) * 4.4) *
    (1 - smoothstep(24, 68, mDist));
  const summitPad = 1 - smoothstep(8, 17, mDist);
  const mountainHeight = mountainDome + ridgeDetail * (1 - summitPad * 0.88);
  h += mountainHeight;

  // Raised perimeter valley ridge at outer border
  const perimeterRidge = smoothstep(192, 218, dist) * 14.0;
  return h + perimeterRidge;
}

// ============================================================================
// 4. SCENE, RENDERER, SKY & LIGHTING
// ============================================================================
export function createSceneAndRenderer() {
  const container = document.getElementById("game-container");

  refs.scene = new THREE.Scene();
  refs.scene.fog = new THREE.FogExp2(0xd8c39e, 0.0046);

  refs.camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    540
  );

  refs.renderer = new THREE.WebGLRenderer({ antialias: true });
  refs.renderer.setSize(window.innerWidth, window.innerHeight);
  refs.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  refs.renderer.shadowMap.enabled = true;
  refs.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  refs.renderer.outputEncoding = THREE.sRGBEncoding;

  container.appendChild(refs.renderer.domElement);
  refs.clock = new THREE.Clock();

  window.addEventListener("resize", function () {
    refs.camera.aspect = window.innerWidth / window.innerHeight;
    refs.camera.updateProjectionMatrix();
    refs.renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

export function createSkyAndLighting() {
  // Procedural gradient sky dome (dynamic colors for Day & Night)
  const skyGeo = new THREE.SphereGeometry(420, 32, 20);
  const posAttr = skyGeo.attributes.position;
  const colorArr = new Float32Array(posAttr.count * 3);
  skyGeo.setAttribute("color", new THREE.BufferAttribute(colorArr, 3));

  const skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  refs.scene.add(skyDome);

  // Starfield dome (visible at dusk & night)
  const starCount = 280;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.08 + Math.random() * 0.92); // upper hemisphere
    const r = 395;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xeef6ff,
    size: 2.3,
    transparent: true,
    opacity: 0.0,
    fog: false,
    depthWrite: false
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  refs.scene.add(starPoints);

  // Glowing sun disc & moon disc in the sky
  const sunGeo = new THREE.SphereGeometry(14.0, 16, 16);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  refs.scene.add(sunMesh);

  const moonGeo = new THREE.SphereGeometry(10.5, 16, 16);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xd8ebff, fog: false });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  refs.scene.add(moonMesh);

  // Procedural stylized clouds made of clustered translucent spheres
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xfff6e8,
    transparent: true,
    opacity: 0.85,
    fog: false
  });
  const cloudSpots = [
    [-125, 78, -140, 1.8],
    [35, 86, -175, 2.1],
    [155, 74, 70, 1.7],
    [-150, 76, 125, 1.9],
    [18, 82, 165, 1.6],
    [135, 92, -120, 2.0]
  ];
  cloudSpots.forEach(function (spot) {
    const group = new THREE.Group();
    const scale = spot[3];
    const puffs = [
      [0, 0, 0, 6.5],
      [5.2, -0.8, 1.0, 4.8],
      [-5.0, -0.6, -0.5, 5.0],
      [2.2, 1.6, -1.2, 4.5]
    ];
    puffs.forEach(function (p) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(p[3], 10, 8), cloudMat);
      puff.position.set(p[0], p[1], p[2]);
      puff.scale.y = 0.55;
      group.add(puff);
    });
    group.position.set(spot[0], spot[1], spot[2]);
    group.scale.setScalar(scale);
    refs.scene.add(group);
  });

  // Hemisphere ambient light
  refs.hemiLight = new THREE.HemisphereLight(0xffe9c7, 0x3b4d2b, 0.72);
  refs.scene.add(refs.hemiLight);

  // Main directional sunlight / moonlight with shadows (follows player)
  refs.sunLight = new THREE.DirectionalLight(0xfff0d4, 1.25);
  refs.sunLight.position.set(48, 68, -45);
  refs.sunLight.castShadow = true;
  refs.sunLight.shadow.mapSize.width = 2048;
  refs.sunLight.shadow.mapSize.height = 2048;
  refs.sunLight.shadow.camera.near = 5;
  refs.sunLight.shadow.camera.far = 210;
  const d = 75;
  refs.sunLight.shadow.camera.left = -d;
  refs.sunLight.shadow.camera.right = d;
  refs.sunLight.shadow.camera.top = d;
  refs.sunLight.shadow.camera.bottom = -d;
  refs.sunLight.shadow.bias = -0.0005;
  refs.scene.add(refs.sunLight);
  refs.scene.add(refs.sunLight.target);

  refs.skyData = {
    skyGeo: skyGeo,
    posAttr: posAttr,
    sunMesh: sunMesh,
    moonMesh: moonMesh,
    starMat: starMat,
    cloudMat: cloudMat,
    skyRefreshTimer: 0,
    sunDirX: 0.6,
    sunDirY: 0.8,
    sunDirZ: -0.45
  };

  updateDayNight(0, true);
}

const _dnColors = {
  dayZenith: new THREE.Color(0x285680),
  dayMid: new THREE.Color(0x74a3c4),
  dayHorizon: new THREE.Color(0xf0cfa0),
  duskZenith: new THREE.Color(0x252447),
  duskMid: new THREE.Color(0x9a5663),
  duskHorizon: new THREE.Color(0xf09254),
  nightZenith: new THREE.Color(0x060b18),
  nightMid: new THREE.Color(0x101c34),
  nightHorizon: new THREE.Color(0x1e2c48),
  zTmp: new THREE.Color(),
  mTmp: new THREE.Color(),
  hTmp: new THREE.Color(),
  vTmp: new THREE.Color(),
  dayFog: new THREE.Color(0xd8c39e),
  duskFog: new THREE.Color(0xc48262),
  nightFog: new THREE.Color(0x131d33),
  daySun: new THREE.Color(0xfff0d4),
  duskSun: new THREE.Color(0xff9c5a),
  nightMoon: new THREE.Color(0x88b4e8),
  dayCloud: new THREE.Color(0xfff6e8),
  nightCloud: new THREE.Color(0x2c3a54)
};

export function updateDayNight(dt, forceSkyRefresh) {
  if (!refs.skyData) return;

  if (!isModalOpen() && !gameState.isDead && dt > 0) {
    gameState.timeOfDay = (gameState.timeOfDay + dt / CONFIG.dayCycleSeconds) % 1;
  }

  const sunAngle = (gameState.timeOfDay - 0.25) * Math.PI * 2;
  const sunElev = Math.sin(sunAngle);
  const sunHoriz = Math.cos(sunAngle);

  const sx = sunHoriz * 300;
  const sy = sunElev * 280;
  const sz = -135;

  refs.skyData.sunMesh.position.set(sx, sy, sz);
  refs.skyData.sunMesh.visible = sy > -22;

  refs.skyData.moonMesh.position.set(-sx, -sy, -sz);
  refs.skyData.moonMesh.visible = -sy > -22;

  // Compute day / twilight / night blend factors
  const dayFactor = smoothstep(-0.14, 0.28, sunElev);
  const twilightFactor = Math.max(0, 1 - Math.abs(sunElev) / 0.26);

  // Stars & clouds
  refs.skyData.starMat.opacity = (1 - smoothstep(-0.22, 0.14, sunElev)) * 0.92;
  refs.skyData.cloudMat.color.lerpColors(_dnColors.nightCloud, _dnColors.dayCloud, dayFactor);

  // Lighting & fog
  if (sunElev >= -0.05) {
    refs.skyData.sunDirX = sunHoriz * 0.72;
    refs.skyData.sunDirY = Math.max(0.24, sunElev);
    refs.skyData.sunDirZ = -0.35;
    refs.sunLight.color.lerpColors(_dnColors.duskSun, _dnColors.daySun, smoothstep(0.0, 0.35, sunElev));
    refs.sunLight.intensity = 0.35 + dayFactor * 0.98;
  } else {
    refs.skyData.sunDirX = -sunHoriz * 0.72;
    refs.skyData.sunDirY = Math.max(0.28, -sunElev);
    refs.skyData.sunDirZ = 0.35;
    refs.sunLight.color.copy(_dnColors.nightMoon);
    refs.sunLight.intensity = 0.28;
  }

  refs.hemiLight.intensity = 0.24 + dayFactor * 0.52;
  refs.hemiLight.color.lerpColors(_dnColors.nightMoon, _dnColors.daySun, dayFactor);

  _dnColors.zTmp.lerpColors(_dnColors.nightFog, _dnColors.dayFog, dayFactor);
  _dnColors.zTmp.lerp(_dnColors.duskFog, twilightFactor * 0.55);
  refs.scene.fog.color.copy(_dnColors.zTmp);

  // Refresh sky dome vertex colors every ~0.18s (smooth & near-zero CPU cost)
  refs.skyData.skyRefreshTimer -= dt;
  if (forceSkyRefresh || refs.skyData.skyRefreshTimer <= 0) {
    refs.skyData.skyRefreshTimer = 0.18;
    _dnColors.zTmp.lerpColors(_dnColors.nightZenith, _dnColors.dayZenith, dayFactor);
    _dnColors.mTmp.lerpColors(_dnColors.nightMid, _dnColors.dayMid, dayFactor);
    _dnColors.hTmp.lerpColors(_dnColors.nightHorizon, _dnColors.dayHorizon, dayFactor);

    if (twilightFactor > 0.01) {
      _dnColors.zTmp.lerp(_dnColors.duskZenith, twilightFactor * 0.65);
      _dnColors.mTmp.lerp(_dnColors.duskMid, twilightFactor * 0.75);
      _dnColors.hTmp.lerp(_dnColors.duskHorizon, twilightFactor * 0.85);
    }

    const posAttr = refs.skyData.posAttr;
    const colAttr = refs.skyData.skyGeo.attributes.color;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const h = Math.max(0, Math.min(1, y / 420));
      if (h < 0.35) {
        _dnColors.vTmp.lerpColors(_dnColors.hTmp, _dnColors.mTmp, h / 0.35);
      } else {
        _dnColors.vTmp.lerpColors(_dnColors.mTmp, _dnColors.zTmp, (h - 0.35) / 0.65);
      }
      colAttr.setXYZ(i, _dnColors.vTmp.r, _dnColors.vTmp.g, _dnColors.vTmp.b);
    }
    colAttr.needsUpdate = true;
  }
}

export function advanceTimeOfDay(hours) {
  gameState.timeOfDay = (gameState.timeOfDay + hours / 24) % 1;
  updateDayNight(0, true);
  updateSunShadow();
  const hr = Math.floor(gameState.timeOfDay * 24);
  const label = (hr >= 6 && hr < 19) ? "Daytime" : "Nighttime";
  showCombatToast("Time advanced (" + label + ")", 1.2);
}

// ============================================================================
// 5. TERRAIN GENERATION (GROUND WITH HILLS)
// ============================================================================
export function createTerrain() {
  const size = CONFIG.worldHalfSize * 2;
  const segs = CONFIG.terrainSegments;

  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  // Rotate first so X and Z match world coordinates directly
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));
  }
  geo.computeVertexNormals();

  // Color terrain vertices by elevation, slope, biome region & ancient roads
  const normals = geo.attributes.normal;
  const colors = [];
  const grassLow = new THREE.Color(0x4b7740);
  const grassHigh = new THREE.Color(0x6e8c45);
  const villageGrass = new THREE.Color(0x639848);
  const forestMoss = new THREE.Color(0x2f5a2b);
  const desertSand = new THREE.Color(0xdcb86a);
  const cityCobble = new THREE.Color(0x9b9488);
  const pathSand = new THREE.Color(0x9a8966);
  const stoneColor = new THREE.Color(0x736d64);
  const snowColor = new THREE.Color(0xeef4f8);

  function distToSegment(px, pz, ax, az, bx, bz) {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 0.0001) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = normals.getY(i); // 1 = flat, lower = steeper slope

    const dist = Math.hypot(x, z);
    const w = getRegionWeights(x, z);
    const c = new THREE.Color();

    // Base grass gradient
    const heightBlend = smoothstep(-2, 4, y);
    c.lerpColors(grassLow, grassHigh, heightBlend);

    // Biome tinting
    if (w.village > 0.01) c.lerp(villageGrass, w.village * 0.72);
    if (w.forest > 0.01) c.lerp(forestMoss, w.forest * 0.85);
    if (w.desert > 0.01) c.lerp(desertSand, Math.min(1, w.desert * 1.15));
    if (w.city > 0.01) c.lerp(cityCobble, Math.min(1, w.city * 1.05));

    // Ancient sandy stone courtyard near spawn & radiating dirt/stone roads to regions
    const courtyardBlend = 1 - smoothstep(7.5, 13.5, dist);
    c.lerp(pathSand, courtyardBlend * 0.82);

    const roadD = Math.min(
      distToSegment(x, z, 0, -14, 0, -104),
      distToSegment(x, z, -8, 8, -95, 85),
      distToSegment(x, z, -8, -8, -105, -85),
      distToSegment(x, z, 8, 8, 95, 78)
    );
    const roadBlend = 1 - smoothstep(2.2, 4.8, roadD);
    if (roadBlend > 0.02 && w.mountains < 0.45) {
      c.lerp(pathSand, roadBlend * 0.68);
    }

    // Rocky slopes & snow-capped Frostpeak Mountains
    const slopeRock = smoothstep(0.91, 0.70, ny);
    const elevationRock = smoothstep(5.5, 11.5, y) * (1 - w.city * 0.9);
    const rockBlend = Math.min(1, Math.max(slopeRock, elevationRock));
    c.lerp(stoneColor, rockBlend);

    if (w.mountains > 0.1 || y > 13) {
      const snowBlend = smoothstep(13.5, 21.5, y) * smoothstep(0.55, 0.85, ny);
      c.lerp(snowColor, Math.min(1, snowBlend));
    }

    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true
  });
  const terrainMesh = new THREE.Mesh(geo, mat);
  terrainMesh.receiveShadow = true;
  refs.scene.add(terrainMesh);
}

// ============================================================================
// 6. OBSTACLES, FIVE WORLD AREAS & SPATIAL CHUNK STREAMING
// ============================================================================
const _chunkMap = {};

export function addPropToWorld(obj, x, z, isLandmark) {
  const size = CONFIG.chunkSize;
  const gx = Math.floor(x / size);
  const gz = Math.floor(z / size);
  const key = (isLandmark ? "L:" : "P:") + gx + "," + gz;

  let chunk = _chunkMap[key];
  if (!chunk) {
    const group = new THREE.Group();
    refs.scene.add(group);
    chunk = {
      cx: (gx + 0.5) * size,
      cz: (gz + 0.5) * size,
      group: group,
      isLandmark: Boolean(isLandmark)
    };
    _chunkMap[key] = chunk;
    refs.worldChunks.push(chunk);
  }
  chunk.group.add(obj);
}

export function registerColliderInGrid(col, minX, maxX, minZ, maxZ) {
  const cell = CONFIG.colliderCellSize;
  const gx0 = Math.floor(minX / cell);
  const gx1 = Math.floor(maxX / cell);
  const gz0 = Math.floor(minZ / cell);
  const gz1 = Math.floor(maxZ / cell);
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const key = gx + "," + gz;
      if (!refs.colliderGrid[key]) refs.colliderGrid[key] = [];
      refs.colliderGrid[key].push(col);
    }
  }
}

refs.colliderStamp = 0;
export function getNearbyColliders(x, z) {
  refs.colliderStamp++;
  const out = [];
  const cell = CONFIG.colliderCellSize;
  const gx = Math.floor(x / cell);
  const gz = Math.floor(z / cell);
  for (let ix = gx - 1; ix <= gx + 1; ix++) {
    for (let iz = gz - 1; iz <= gz + 1; iz++) {
      const list = refs.colliderGrid[ix + "," + iz];
      if (!list) continue;
      for (let k = 0; k < list.length; k++) {
        const col = list[k];
        if (col._stamp !== refs.colliderStamp) {
          col._stamp = refs.colliderStamp;
          out.push(col);
        }
      }
    }
  }
  return out;
}

export function updateWorldStreaming() {
  if (!refs.playerGroup || refs.worldChunks.length === 0) return;
  const px = refs.playerGroup.position.x;
  const pz = refs.playerGroup.position.z;
  const flyBoost = gameState.isOnBird && refs.birdState && refs.birdState.isFlying ? CONFIG.birdDrawBoost : 0;
  const propSq = Math.pow(CONFIG.propDrawRadius + flyBoost, 2);
  const landmarkSq = Math.pow(CONFIG.landmarkDrawRadius + flyBoost, 2);

  for (let i = 0; i < refs.worldChunks.length; i++) {
    const ch = refs.worldChunks[i];
    const dx = ch.cx - px;
    const dz = ch.cz - pz;
    const distSq = dx * dx + dz * dz;
    const maxSq = ch.isLandmark ? landmarkSq : propSq;
    const shouldShow = distSq <= maxSq;
    if (ch.group.visible !== shouldShow) {
      ch.group.visible = shouldShow;
    }
  }
}

export function addCylinderCollider(x, z, radius, bottomY, topY) {
  const col = {
    type: "cylinder",
    x: x,
    z: z,
    radius: radius,
    bottomY: bottomY,
    topY: topY,
    _stamp: 0
  };
  refs.colliders.push(col);
  registerColliderInGrid(col, x - radius, x + radius, z - radius, z + radius);
}

export function addBoxCollider(cx, cz, width, depth, bottomY, topY, extra) {
  const col = Object.assign({
    type: "box",
    minX: cx - width / 2,
    maxX: cx + width / 2,
    minZ: cz - depth / 2,
    maxZ: cz + depth / 2,
    bottomY: bottomY,
    topY: topY,
    _stamp: 0
  }, extra || {});
  refs.colliders.push(col);
  registerColliderInGrid(col, col.minX, col.maxX, col.minZ, col.maxZ);
  return col;
}

export function addCampCylinderCollider(x, z, radius, bottomY, topY) {
  const col = {
    type: "cylinder",
    x: x,
    z: z,
    radius: radius,
    bottomY: bottomY,
    topY: topY,
    isCampCollider: true,
    _stamp: 0
  };
  refs.colliders.push(col);
  registerColliderInGrid(col, x - radius, x + radius, z - radius, z + radius);
  return col;
}

export function clearCampColliders() {
  refs.colliders = refs.colliders.filter(function (c) { return !c.isCampCollider; });
  for (const key in refs.colliderGrid) {
    refs.colliderGrid[key] = refs.colliderGrid[key].filter(function (c) { return !c.isCampCollider; });
  }
}

export function createObstacles() {
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8b8579 });
  const darkStoneMat = new THREE.MeshLambertMaterial({ color: 0x625d54 });
  const mossStoneMat = new THREE.MeshLambertMaterial({ color: 0x6b7760 });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x55e6d8,
    emissive: 0x1aa89c,
    emissiveIntensity: 0.9,
    roughness: 0.4
  });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5e422c });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x3b6e38 });
  const leafLightMat = new THREE.MeshLambertMaterial({ color: 0x4f8742 });
  const plasterMat = new THREE.MeshLambertMaterial({ color: 0xe3d5ba });
  const timberMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
  const thatchMat = new THREE.MeshLambertMaterial({ color: 0xb68844 });
  const tileRoofMat = new THREE.MeshLambertMaterial({ color: 0x9c402c });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffdf8c,
    emissive: 0xffa630,
    emissiveIntensity: 1.1,
    roughness: 0.3
  });
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x2ba8b8 });
  const sandStoneMat = new THREE.MeshLambertMaterial({ color: 0xd6b06d });
  const sandDarkMat = new THREE.MeshLambertMaterial({ color: 0xb48647 });
  const cactusMat = new THREE.MeshLambertMaterial({ color: 0x3f7d3a });
  const goldTrimMat = new THREE.MeshLambertMaterial({ color: 0xdfb14b });
  const bannerMat = new THREE.MeshLambertMaterial({ color: 0x9c2222 });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xedf4f8 });
  const slateMat = new THREE.MeshLambertMaterial({ color: 0x676b73 });
  const oakLeafMat = new THREE.MeshLambertMaterial({ color: 0x2f632e });

  // Helper: Ancient Stone Pillar (walkable top if short, obstacle if tall)
  function buildPillar(x, z, height, radius) {
    const baseY = getTerrainHeight(x, z) - 0.3;
    const group = new THREE.Group();

    // Square plinth
    const plinthH = 0.6;
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 2.5, plinthH, radius * 2.5),
      darkStoneMat
    );
    plinth.position.y = baseY + plinthH / 2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Column shaft
    const shaftH = height - plinthH;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.9, radius, shaftH, 12),
      stoneMat
    );
    shaft.position.y = baseY + plinthH + shaftH / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    // Carved base & top collar moldings
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.12, radius * 1.16, 0.2, 12), darkStoneMat);
    baseRing.position.y = baseY + plinthH + 0.1;
    group.add(baseRing);

    const topRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.1, radius * 0.96, 0.22, 12), darkStoneMat);
    topRing.position.y = baseY + height - 0.1;
    group.add(topRing);

    // Capital crown
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 2.3, 0.45, radius * 2.3),
      darkStoneMat
    );
    cap.position.y = baseY + height + 0.225;
    cap.castShadow = true;
    cap.receiveShadow = true;
    group.add(cap);

    addPropToWorld(group, x, z, height >= 6.0);
    addCylinderCollider(x, z, radius * 1.15, baseY, baseY + height + 0.45);
  }

  // Helper: Ruined Stone Wall / Jumpable Platform Block
  function buildStoneBlock(x, z, width, height, depth, customMat, isLandmark) {
    const baseY = getTerrainHeight(x, z) - 0.35;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      customMat || stoneMat
    );
    mesh.position.set(x, baseY + height / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addPropToWorld(mesh, x, z, Boolean(isLandmark));

    addBoxCollider(x, z, width, depth, baseY, baseY + height);
  }

  // Helper: Ancient Archway (walk under it, collide with its two side pillars & lintel)
  function buildArchway(x, z, isLandmark) {
    const baseY = getTerrainHeight(x, z) - 0.3;
    const group = new THREE.Group();
    const span = 5.4;
    const pillarW = 1.4;
    const pillarH = 4.6;

    // Left & Right columns
    [-span / 2, span / 2].forEach(function (offsetX) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(pillarW, pillarH, 1.6),
        darkStoneMat
      );
      col.position.set(x + offsetX, baseY + pillarH / 2, z);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
      addBoxCollider(x + offsetX, z, pillarW, 1.6, baseY, baseY + pillarH);
    });

    // Top lintel
    const lintelH = 1.1;
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(span + pillarW + 0.8, lintelH, 1.9),
      stoneMat
    );
    lintel.position.set(x, baseY + pillarH + lintelH / 2, z);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    group.add(lintel);
    addBoxCollider(x, z, span + pillarW + 0.8, 1.9, baseY + pillarH, baseY + pillarH + lintelH);

    // Glowing ancient keystone
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 2.02), runeMat);
    rune.position.set(x, baseY + pillarH + lintelH / 2, z);
    group.add(rune);
    addPropToWorld(group, x, z, Boolean(isLandmark));
  }

  // Helper: Glowing Ancient Obelisk
  function buildObelisk(x, z, height) {
    const baseY = getTerrainHeight(x, z) - 0.3;
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.95, height, 4),
      darkStoneMat
    );
    body.rotation.y = Math.PI / 4;
    body.position.set(x, baseY + height / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Glowing rune band
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.74, 0.35, 4),
      runeMat
    );
    band.rotation.y = Math.PI / 4;
    band.position.set(x, baseY + height * 0.55, z);
    group.add(band);

    // Pyramid tip
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.9, 4),
      runeMat
    );
    tip.rotation.y = Math.PI / 4;
    tip.position.set(x, baseY + height + 0.45, z);
    group.add(tip);

    addPropToWorld(group, x, z, true);
    addCylinderCollider(x, z, 0.9, baseY, baseY + height + 0.9);
  }

  // Helper: Mossy Boulder with embedded rock cluster
  function buildBoulder(x, z, radius, customMat) {
    const baseY = getTerrainHeight(x, z);
    const group = new THREE.Group();
    const mat = customMat || mossStoneMat;
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 1), mat);
    boulder.position.set(x, baseY + radius * 0.55, z);
    boulder.rotation.set(x * 0.3, z * 0.5, 0.2);
    boulder.scale.set(1.15, 0.82, 1.0);
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    group.add(boulder);

    const subRock = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.46, 0), mat);
    subRock.position.set(x + radius * 0.65, baseY + radius * 0.22, z - radius * 0.35);
    subRock.rotation.set(0.4, x * 0.2, 0.3);
    subRock.castShadow = true;
    subRock.receiveShadow = true;
    group.add(subRock);

    addPropToWorld(group, x, z, false);
    addCylinderCollider(x, z, radius * 0.95, baseY - 0.5, baseY + radius * 1.15);
  }

  // Helper: Ancient Stylized Pine Tree (3-tier silhouette + root flare)
  function buildTree(x, z, scale, snowCap) {
    const baseY = getTerrainHeight(x, z) - 0.2;
    const group = new THREE.Group();
    const trunkH = 3.2 * scale;
    const trunkR = 0.38 * scale;

    const rootFlare = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkR * 0.95, trunkR * 1.55, 0.65 * scale, 7),
      trunkMat
    );
    rootFlare.position.set(x, baseY + 0.32 * scale, z);
    rootFlare.receiveShadow = true;
    group.add(rootFlare);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkR * 0.55, trunkR, trunkH, 8),
      trunkMat
    );
    trunk.position.set(x, baseY + trunkH / 2, z);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.15 * scale, 2.5 * scale, 8), leafMat);
    c1.position.set(x, baseY + trunkH + 0.65 * scale, z);
    c1.castShadow = true;
    c1.receiveShadow = true;
    group.add(c1);

    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.65 * scale, 2.15 * scale, 8), snowCap ? snowMat : leafLightMat);
    c2.position.set(x, baseY + trunkH + 1.85 * scale, z);
    c2.castShadow = true;
    c2.receiveShadow = true;
    group.add(c2);

    const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.05 * scale, 1.65 * scale, 7), snowCap ? snowMat : leafMat);
    c3.position.set(x, baseY + trunkH + 2.9 * scale, z);
    c3.castShadow = true;
    group.add(c3);

    addPropToWorld(group, x, z, false);
    addCylinderCollider(x, z, trunkR * 1.15, baseY, baseY + trunkH + 3.4 * scale);
  }

  // Helper: Broad-canopy Forest Oak Tree
  function buildOakTree(x, z, scale) {
    const baseY = getTerrainHeight(x, z) - 0.2;
    const group = new THREE.Group();
    const trunkH = 3.4 * scale;
    const trunkR = 0.44 * scale;

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkR * 0.7, trunkR * 1.1, trunkH, 8),
      trunkMat
    );
    trunk.position.set(x, baseY + trunkH / 2, z);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const puffs = [
      [0, trunkH + 1.1 * scale, 0, 1.9 * scale],
      [-1.0 * scale, trunkH + 0.5 * scale, 0.5 * scale, 1.4 * scale],
      [1.0 * scale, trunkH + 0.6 * scale, -0.4 * scale, 1.45 * scale],
      [0.2 * scale, trunkH + 2.1 * scale, 0.2 * scale, 1.3 * scale]
    ];
    puffs.forEach(function (p, idx) {
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(p[3], 1),
        idx % 2 === 0 ? oakLeafMat : leafLightMat
      );
      crown.position.set(x + p[0], baseY + p[1], z + p[2]);
      crown.castShadow = true;
      crown.receiveShadow = true;
      group.add(crown);
    });

    addPropToWorld(group, x, z, false);
    addCylinderCollider(x, z, trunkR * 1.25, baseY, baseY + trunkH + 2.8 * scale);
  }

  // Helper: Village Cottage (cardinal yaw 0, PI/2, PI, -PI/2 for clean box collision)
  function buildCottage(x, z, yaw, width, depth, useTileRoof) {
    const baseY = getTerrainHeight(x, z) - 0.2;
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    group.rotation.y = yaw;

    const wallH = 3.2;
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.35, 0.45, depth + 0.35),
      darkStoneMat
    );
    plinth.position.y = 0.22;
    plinth.receiveShadow = true;
    group.add(plinth);

    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(width, wallH, depth),
      plasterMat
    );
    walls.position.y = 0.4 + wallH / 2;
    walls.castShadow = true;
    walls.receiveShadow = true;
    group.add(walls);

    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH + 0.1, 0.24), timberMat);
      beam.position.set(c[0] * (width / 2 - 0.08), 0.4 + wallH / 2, c[1] * (depth / 2 - 0.08));
      group.add(beam);
    });

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.14), timberMat);
    door.position.set(0, 1.4, depth / 2 + 0.04);
    group.add(door);

    [-width * 0.28, width * 0.28].forEach(function (wx) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.12), lanternMat);
      win.position.set(wx, 2.1, depth / 2 + 0.04);
      group.add(win);
    });

    const roofRadius = Math.max(width, depth) * 0.8;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(roofRadius, 2.4, 4),
      useTileRoof ? tileRoofMat : thatchMat
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.4 + wallH + 1.15;
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.65), darkStoneMat);
    chimney.position.set(width * 0.24, 0.4 + wallH + 1.5, -depth * 0.18);
    chimney.castShadow = true;
    group.add(chimney);

    addPropToWorld(group, x, z, true);
    const swap = Math.abs(Math.sin(yaw)) > 0.7;
    addBoxCollider(x, z, swap ? depth : width, swap ? width : depth, baseY, baseY + wallH + 2.6);
  }

  // Helper: Village Stone Well
  function buildVillageWell(x, z) {
    const baseY = getTerrainHeight(x, z) - 0.15;
    const group = new THREE.Group();
    group.position.set(x, baseY, z);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 1.0, 12), stoneMat);
    rim.position.y = 0.5;
    rim.castShadow = true;
    rim.receiveShadow = true;
    group.add(rim);

    const water = new THREE.Mesh(new THREE.CircleGeometry(1.2, 12), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.88;
    group.add(water);

    [-1.25, 1.25].forEach(function (px) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.3, 0.18), timberMat);
      post.position.set(px, 1.6, 0);
      post.castShadow = true;
      group.add(post);
    });

    const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.2, 4), thatchMat);
    canopy.rotation.y = Math.PI / 4;
    canopy.position.y = 3.2;
    canopy.castShadow = true;
    group.add(canopy);

    addPropToWorld(group, x, z, false);
    addCylinderCollider(x, z, 1.65, baseY, baseY + 3.6);
  }

  // Helper: Market Stall & Village Lantern Post
  function buildMarketStall(x, z, yaw, awningColor) {
    const baseY = getTerrainHeight(x, z) - 0.15;
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    group.rotation.y = yaw;

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 1.5), timberMat);
    counter.position.y = 0.5;
    counter.castShadow = true;
    counter.receiveShadow = true;
    group.add(counter);

    [-1.4, 1.4].forEach(function (px) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), timberMat);
      post.position.set(px, 1.3, -0.6);
      group.add(post);
    });

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.14, 2.0),
      new THREE.MeshLambertMaterial({ color: awningColor })
    );
    awning.position.set(0, 2.6, 0.1);
    awning.rotation.x = 0.18;
    awning.castShadow = true;
    group.add(awning);

    addPropToWorld(group, x, z, false);
    const swap = Math.abs(Math.sin(yaw)) > 0.7;
    addBoxCollider(x, z, swap ? 1.6 : 3.3, swap ? 3.3 : 1.6, baseY, baseY + 2.7);
  }

  function buildLanternPost(x, z) {
    const baseY = getTerrainHeight(x, z) - 0.1;
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.2, 6), timberMat);
    post.position.y = 1.6;
    post.castShadow = true;
    group.add(post);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.32), lanternMat);
    lamp.position.y = 3.25;
    group.add(lamp);
    addPropToWorld(group, x, z, false);
    addCylinderCollider(x, z, 0.25, baseY, baseY + 3.5);
  }

  // Helper: Desert Grand Stepped Pyramid
  function buildPyramid(x, z, baseWidth, height) {
    const baseY = getTerrainHeight(x, z) - 0.5;
    const group = new THREE.Group();
    const tiers = 5;
    const tierH = height / tiers;

    for (let t = 0; t < tiers; t++) {
      const frac = 1 - t / tiers;
      const w = baseWidth * frac;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(w, tierH + 0.1, w),
        t % 2 === 0 ? sandStoneMat : sandDarkMat
      );
      block.position.set(x, baseY + t * tierH + tierH / 2, z);
      block.castShadow = true;
      block.receiveShadow = true;
      group.add(block);
      addBoxCollider(x, z, w, w, baseY + t * tierH, baseY + (t + 1) * tierH);
    }

    const cap = new THREE.Mesh(new THREE.ConeGeometry(baseWidth * 0.16, tierH * 1.35, 4), goldTrimMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(x, baseY + height + tierH * 0.6, z);
    group.add(cap);

    addPropToWorld(group, x, z, true);
  }

  // Helper: Desert Saguaro Cactus & Oasis Palm
  function buildCactus(x, z, h) {
    const baseY = getTerrainHeight(x, z) - 0.15;
    const group = new THREE.Group();
    group.position.set(x, baseY, z);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, h, 8), cactusMat);
    trunk.position.y = h / 2;
    trunk.castShadow = true;
    group.add(trunk);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, h * 0.45, 7), cactusMat);
    armL.position.set(-0.42, h * 0.56, 0);
    armL.rotation.z = 0.25;
    group.add(armL);

    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, h * 0.38, 7), cactusMat);
    armR.position.set(0.4, h * 0.44, 0);
    armR.rotation.z = -0.25;
    group.add(armR);

    addPropToWorld(group, x, z, false);
    addCylinderCollider(x, z, 0.4, baseY, baseY + h);
  }

  function buildPalmTree(x, z, scale) {
    const baseY = getTerrainHeight(x, z) - 0.15;
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    const trunkH = 4.6 * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.36 * scale, trunkH, 7), timberMat);
    trunk.position.y = trunkH / 2;
    trunk.rotation.z = 0.08;
    trunk.castShadow = true;
    group.add(trunk);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.55 * scale, 0.08 * scale, 2.4 * scale), leafLightMat);
      frond.position.set(
        -trunkH * 0.06 + Math.sin(ang) * 1.05 * scale,
        trunkH - 0.1,
        Math.cos(ang) * 1.05 * scale
      );
      frond.rotation.y = ang;
      frond.rotation.x = 0.32;
      frond.castShadow = true;
      group.add(frond);
    }

    addPropToWorld(group, x, z, false);
    addCylinderCollider(x, z, 0.42 * scale, baseY, baseY + trunkH);
  }

  // Helper: Fortified City Watchtower, Gatehouse & Citadel Keep
  function buildWatchtower(x, z, height) {
    const baseY = getTerrainHeight(x, z) - 0.4;
    const group = new THREE.Group();
    const w = 5.2;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, height, w), darkStoneMat);
    body.position.set(x, baseY + height / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 1.1, w + 0.9), stoneMat);
    crown.position.set(x, baseY + height + 0.4, z);
    crown.castShadow = true;
    group.add(crown);

    const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), lanternMat);
    brazier.position.set(x, baseY + height + 1.5, z);
    group.add(brazier);

    addPropToWorld(group, x, z, true);
    addBoxCollider(x, z, w + 0.4, w + 0.4, baseY, baseY + height + 0.95);
  }

  function buildCityGatehouse(x, z) {
    const baseY = getTerrainHeight(x, z) - 0.4;
    const group = new THREE.Group();
    const gateHalfSpan = 4.6;
    const towerW = 4.2;
    const towerH = 10.5;

    [-gateHalfSpan - towerW / 2, gateHalfSpan + towerW / 2].forEach(function (ox) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(towerW, towerH, 5.2), darkStoneMat);
      tower.position.set(x + ox, baseY + towerH / 2, z);
      tower.castShadow = true;
      tower.receiveShadow = true;
      group.add(tower);

      const top = new THREE.Mesh(new THREE.BoxGeometry(towerW + 0.7, 1.0, 5.8), stoneMat);
      top.position.set(x + ox, baseY + towerH + 0.5, z);
      group.add(top);

      const torch = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), lanternMat);
      torch.position.set(x + ox, baseY + 4.8, z + 2.8);
      group.add(torch);

      addBoxCollider(x + ox, z, towerW, 5.2, baseY, baseY + towerH + 1.0);
    });

    const lintelY = 6.2;
    const lintelH = 2.6;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(gateHalfSpan * 2 + 1.0, lintelH, 4.4), stoneMat);
    bridge.position.set(x, baseY + lintelY + lintelH / 2, z);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    group.add(bridge);
    addBoxCollider(x, z, gateHalfSpan * 2 + 0.6, 4.4, baseY + lintelY, baseY + lintelY + lintelH);

    const banner = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.2), bannerMat);
    banner.position.set(x, baseY + lintelY + 1.3, z + 2.3);
    group.add(banner);

    addPropToWorld(group, x, z, true);
  }

  function buildCitadelKeep(x, z) {
    const baseY = getTerrainHeight(x, z) - 0.5;
    const group = new THREE.Group();

    const baseKeep = new THREE.Mesh(new THREE.BoxGeometry(14, 11, 12), stoneMat);
    baseKeep.position.set(x, baseY + 5.5, z);
    baseKeep.castShadow = true;
    baseKeep.receiveShadow = true;
    group.add(baseKeep);
    addBoxCollider(x, z, 14, 12, baseY, baseY + 11);

    const upperKeep = new THREE.Mesh(new THREE.BoxGeometry(8.5, 8, 8.5), darkStoneMat);
    upperKeep.position.set(x, baseY + 11 + 4, z);
    upperKeep.castShadow = true;
    group.add(upperKeep);
    addBoxCollider(x, z, 8.5, 8.5, baseY + 11, baseY + 19);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.8, 7.5, 4), tileRoofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(x, baseY + 19 + 3.7, z);
    spire.castShadow = true;
    group.add(spire);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), runeMat);
    beacon.position.set(x, baseY + 27.3, z);
    group.add(beacon);

    addPropToWorld(group, x, z, true);
  }

  // Helper: Jagged Mountain Spire
  function buildMountainSpire(x, z, radius, height) {
    const baseY = getTerrainHeight(x, z) - 0.6;
    const group = new THREE.Group();

    const spire = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), slateMat);
    spire.position.set(x, baseY + height / 2, z);
    spire.rotation.y = x * 0.2;
    spire.castShadow = true;
    spire.receiveShadow = true;
    group.add(spire);

    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.48, height * 0.36, 6), snowMat);
    snowCap.position.set(x, baseY + height * 0.84, z);
    snowCap.rotation.y = x * 0.2;
    group.add(snowCap);

    addPropToWorld(group, x, z, height >= 9);
    addCylinderCollider(x, z, radius * 0.72, baseY, baseY + height * 0.7);
  }

  // =========================================================================
  // AREA 0: CENTRAL ANCIENT COURTYARD (ORIGINAL PHASE 1 LANDMARKS)
  // =========================================================================
  buildArchway(0, -14, true);
  buildPillar(-8, -8, 5.2, 0.75);
  buildPillar(8, -8, 5.2, 0.75);
  buildPillar(-10, 4, 2.1, 0.75);   // Short broken pillar you can jump onto!
  buildPillar(10, 4, 3.6, 0.75);

  buildStoneBlock(-6, 7, 3.2, 1.0, 3.2);
  buildStoneBlock(-9.5, 7, 3.0, 2.0, 3.0);
  buildStoneBlock(14, -4, 6.5, 2.8, 1.6);   // Ruined wall segment
  buildStoneBlock(-16, -2, 1.8, 3.2, 7.0);  // West ruin wall

  buildObelisk(0, -34, 7.0);
  buildObelisk(-28, 18, 6.2);
  buildObelisk(30, 20, 6.4);

  const boulders = [
    [13, 12, 1.4],
    [-14, 15, 1.8],
    [21, -18, 2.1],
    [-24, -16, 1.6],
    [6, -24, 1.2],
    [-8, -28, 1.5],
    [32, -5, 2.2],
    [-34, 6, 1.9],
    [18, 32, 2.0],
    [-20, 34, 1.7]
  ];
  boulders.forEach(function (b) { buildBoulder(b[0], b[1], b[2]); });

  const courtyardTrees = [
    [-18, -12, 1.1],
    [18, -14, 1.25],
    [-22, 8, 1.0],
    [22, 9, 1.15],
    [-12, 24, 1.3],
    [14, 25, 1.05],
    [-30, -26, 1.4],
    [28, -28, 1.2],
    [36, 12, 1.35],
    [-38, -8, 1.2],
    [-6, 38, 1.3],
    [8, -42, 1.25],
    [-42, 28, 1.4],
    [42, -24, 1.3]
  ];
  courtyardTrees.forEach(function (t) { buildTree(t[0], t[1], t[2]); });

  // =========================================================================
  // AREA 1: SUNLIT VILLAGE (Southwest around -95, 85)
  // =========================================================================
  buildVillageWell(-95, 85);
  buildCottage(-112, 75, 0, 6.4, 5.2, false);
  buildCottage(-79, 73, 0, 6.0, 5.0, true);
  buildCottage(-114, 96, Math.PI / 2, 6.8, 5.2, true);
  buildCottage(-77, 98, -Math.PI / 2, 6.2, 5.0, false);
  buildCottage(-95, 109, Math.PI, 7.2, 5.4, true);
  buildCottage(-100, 61, 0, 5.6, 4.8, false);
  buildMarketStall(-87, 86, -Math.PI / 2, 0xb83a2d);
  buildMarketStall(-103, 84, Math.PI / 2, 0x2f6fa3);
  buildLanternPost(-90, 79);
  buildLanternPost(-100, 91);
  buildLanternPost(-72, 66);
  buildLanternPost(-84, 58);
  buildOakTree(-122, 84, 1.2);
  buildOakTree(-88, 118, 1.15);
  buildOakTree(-68, 86, 1.1);
  buildTree(-108, 114, 1.2);

  // =========================================================================
  // AREA 2: WHISPERING FOREST (Northwest around -105, -85)
  // =========================================================================
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    buildPillar(-105 + Math.cos(ang) * 9.5, -85 + Math.sin(ang) * 9.5, 3.6 + (i % 2) * 1.1, 0.6);
  }
  buildObelisk(-105, -85, 5.6);

  const forestGroves = [
    [-82, -62, 1.35, true], [-92, -68, 1.2, false], [-76, -84, 1.45, true],
    [-86, -104, 1.3, false], [-98, -112, 1.5, true], [-118, -108, 1.35, true],
    [-126, -92, 1.4, false], [-128, -72, 1.25, true], [-116, -60, 1.45, false],
    [-96, -54, 1.2, true], [-70, -96, 1.35, false], [-134, -82, 1.5, true],
    [-112, -124, 1.3, false], [-90, -126, 1.4, true], [-68, -70, 1.15, true],
    [-136, -104, 1.35, false], [-102, -46, 1.25, false], [-62, -112, 1.3, true],
    [-142, -64, 1.4, true], [-124, -50, 1.2, false], [-78, -48, 1.15, true],
    [-118, -72, 1.2, false], [-90, -96, 1.15, true], [-114, -96, 1.25, false]
  ];
  forestGroves.forEach(function (g) {
    if (g[3]) buildOakTree(g[0], g[1], g[2]);
    else buildTree(g[0], g[1], g[2]);
  });
  [[-96, -74, 1.6], [-115, -80, 1.9], [-88, -90, 1.5], [-104, -102, 2.1]].forEach(function (b) {
    buildBoulder(b[0], b[1], b[2]);
  });

  // =========================================================================
  // AREA 3: SCORCHED DESERT (Southeast around 105, 85)
  // =========================================================================
  buildPyramid(115, 95, 18, 13.5);

  const oasisY = getTerrainHeight(82, 68) + 0.12;
  const oasisWater = new THREE.Mesh(new THREE.CircleGeometry(7.2, 20), waterMat);
  oasisWater.rotation.x = -Math.PI / 2;
  oasisWater.position.set(82, oasisY, 68);
  oasisWater.receiveShadow = true;
  addPropToWorld(oasisWater, 82, 68, false);
  buildPalmTree(75, 65, 1.15);
  buildPalmTree(88, 63, 1.05);
  buildPalmTree(87, 75, 1.2);
  buildPalmTree(76, 73, 0.95);

  buildStoneBlock(94, 95, 1.4, 3.8, 1.4, sandStoneMat, false);
  buildStoneBlock(94, 102, 1.4, 2.4, 1.4, sandStoneMat, false);
  buildStoneBlock(102, 72, 4.8, 2.2, 1.3, sandDarkMat, false);
  buildObelisk(134, 72, 6.6);
  [
    [70, 88, 2.8], [95, 58, 3.2], [122, 64, 2.6], [136, 98, 3.4],
    [104, 118, 2.9], [84, 108, 3.1], [142, 82, 2.7], [66, 56, 2.5]
  ].forEach(function (c) { buildCactus(c[0], c[1], c[2]); });
  [[96, 80, 1.5], [130, 114, 2.0], [72, 98, 1.4]].forEach(function (b) {
    buildBoulder(b[0], b[1], b[2], sandDarkMat);
  });

  // =========================================================================
  // AREA 4: FORTIFIED CITY (North around 0, -135)
  // =========================================================================
  buildCityGatehouse(0, -104);
  buildCitadelKeep(0, -148);
  buildWatchtower(-36, -104, 12.0);
  buildWatchtower(36, -104, 12.0);
  buildWatchtower(-36, -166, 12.0);
  buildWatchtower(36, -166, 12.0);

  buildStoneBlock(-20.5, -104, 25.0, 6.2, 3.2, darkStoneMat, true);
  buildStoneBlock(20.5, -104, 25.0, 6.2, 3.2, darkStoneMat, true);
  buildStoneBlock(-36, -135, 3.2, 6.2, 56.0, darkStoneMat, true);
  buildStoneBlock(36, -135, 3.2, 6.2, 56.0, darkStoneMat, true);
  buildStoneBlock(0, -166, 66.0, 6.5, 3.4, darkStoneMat, true);

  [-12, 12].forEach(function (cx) {
    [-116, -128].forEach(function (cz) {
      buildPillar(cx, cz, 4.8, 0.72);
    });
  });
  buildLanternPost(-6, -110);
  buildLanternPost(6, -110);
  buildLanternPost(-16, -136);
  buildLanternPost(16, -136);

  // =========================================================================
  // AREA 5: FROSTPEAK MOUNTAINS (Northeast around 120, -105)
  // =========================================================================
  buildArchway(120, -105, true);
  buildObelisk(120, -114, 6.4);

  [
    [102, -88, 3.6, 11.5], [138, -90, 4.2, 14.0], [104, -122, 4.0, 13.0],
    [136, -122, 4.5, 15.0], [120, -134, 4.8, 16.5], [148, -106, 3.8, 12.0],
    [94, -106, 3.4, 10.0], [116, -78, 3.0, 8.5], [146, -76, 3.4, 10.5]
  ].forEach(function (sp) { buildMountainSpire(sp[0], sp[1], sp[2], sp[3]); });

  [
    [82, -74, 1.2], [90, -64, 1.1], [76, -92, 1.3], [92, -132, 1.25],
    [146, -136, 1.35], [156, -92, 1.2]
  ].forEach(function (t) { buildTree(t[0], t[1], t[2], true); });
  [[106, -98, 1.8], [132, -98, 2.0], [112, -122, 1.7]].forEach(function (b) {
    buildBoulder(b[0], b[1], b[2], slateMat);
  });
}


export function resolveEntityCollisions(pos, prevY, velocity, r, h) {
  const nearCols = getNearbyColliders(pos.x, pos.z);

  // Horizontal push-out from cylinders and boxes
  for (let i = 0; i < nearCols.length; i++) {
    const col = nearCols[i];

    // Skip horizontal push if entity is clearly standing above or well below obstacle
    if (pos.y >= col.topY - 0.18 || pos.y + h <= col.bottomY + 0.05) {
      continue;
    }

    if (col.type === "cylinder") {
      const dx = pos.x - col.x;
      const dz = pos.z - col.z;
      const dist = Math.hypot(dx, dz);
      const minDist = col.radius + r;
      if (dist < minDist) {
        if (dist > 0.0001) {
          const push = (minDist - dist) / dist;
          pos.x += dx * push;
          pos.z += dz * push;
        } else {
          pos.x += minDist;
        }
      }
    } else if (col.type === "box") {
      const closestX = Math.max(col.minX, Math.min(pos.x, col.maxX));
      const closestZ = Math.max(col.minZ, Math.min(pos.z, col.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = r - dist;
          pos.x += (dx / dist) * overlap;
          pos.z += (dz / dist) * overlap;
        } else {
          const dLeft = Math.abs(pos.x - col.minX);
          const dRight = Math.abs(col.maxX - pos.x);
          const dBack = Math.abs(pos.z - col.minZ);
          const dFront = Math.abs(col.maxZ - pos.z);
          const minEdge = Math.min(dLeft, dRight, dBack, dFront);
          if (minEdge === dLeft) pos.x = col.minX - r;
          else if (minEdge === dRight) pos.x = col.maxX + r;
          else if (minEdge === dBack) pos.z = col.minZ - r;
          else pos.z = col.maxZ + r;
        }
      }
    }
  }

  // Keep entity within playable valley border
  const distFromCenter = Math.hypot(pos.x, pos.z);
  if (distFromCenter > CONFIG.playableRadius) {
    const scale = CONFIG.playableRadius / distFromCenter;
    pos.x *= scale;
    pos.z *= scale;
  }

  // Ceiling check (e.g. archway lintel)
  if (velocity.y > 0) {
    for (let i = 0; i < nearCols.length; i++) {
      const col = nearCols[i];
      if (col.type !== "box") continue;
      const insideXZ =
        pos.x + r * 0.7 > col.minX && pos.x - r * 0.7 < col.maxX &&
        pos.z + r * 0.7 > col.minZ && pos.z - r * 0.7 < col.maxZ;
      if (insideXZ && prevY + h <= col.bottomY + 0.15 && pos.y + h > col.bottomY) {
        pos.y = col.bottomY - h;
        velocity.y = 0;
      }
    }
  }

  // Ground + obstacle top surface support height
  let supportY = getTerrainHeight(pos.x, pos.z);
  const footR = r * 0.8;

  for (let i = 0; i < nearCols.length; i++) {
    const col = nearCols[i];
    let overlapsTop = false;
    if (col.type === "cylinder") {
      overlapsTop = Math.hypot(pos.x - col.x, pos.z - col.z) < col.radius + footR;
    } else if (col.type === "box") {
      overlapsTop =
        pos.x + footR > col.minX && pos.x - footR < col.maxX &&
        pos.z + footR > col.minZ && pos.z - footR < col.maxZ;
    }

    if (overlapsTop && prevY >= col.topY - 0.28) {
      if (col.topY > supportY) supportY = col.topY;
    }
  }

  return supportY;
}

export function separateCharacters() {
  if (gameState.isDead) return;

  if (refs.chariotGroup) {
    const yaw = refs.chariotGroup.rotation.y;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const hullParts = [
      [refs.chariotGroup.position.x + fx * 1.45, refs.chariotGroup.position.z + fz * 1.45, 1.05],
      [refs.chariotGroup.position.x - fx * 0.45, refs.chariotGroup.position.z - fz * 0.45, 1.15]
    ];

    for (let i = 0; i < refs.enemies.length; i++) {
      const en = refs.enemies[i];
      if (en.state === "DEAD" || !en.group.visible) continue;
      const ePos = en.group.position;
      if (Math.abs(refs.chariotGroup.position.y - ePos.y) > 2.5) continue;

      for (let h = 0; h < hullParts.length; h++) {
        const part = hullParts[h];
        const dx = ePos.x - part[0];
        const dz = ePos.z - part[1];
        const dist = Math.hypot(dx, dz);
        const minDist = part[2] + en.radius;
        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const nz = dist > 0.001 ? dz / dist : 0;
          const overlap = minDist - dist;
          ePos.x += nx * overlap;
          ePos.z += nz * overlap;
        }
      }
    }

    if (!gameState.isInChariot) {
      const riderPos = gameState.isMounted && refs.horseGroup ? refs.horseGroup.position : refs.playerGroup.position;
      const riderRad = gameState.isMounted ? CONFIG.horseRadius : CONFIG.playerRadius;
      if (Math.abs(refs.chariotGroup.position.y - riderPos.y) <= 2.4) {
        for (let h = 0; h < hullParts.length; h++) {
          const part = hullParts[h];
          const dx = riderPos.x - part[0];
          const dz = riderPos.z - part[1];
          const dist = Math.hypot(dx, dz);
          const minDist = part[2] + riderRad;
          if (dist < minDist) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const nz = dist > 0.001 ? dz / dist : 0;
            const overlap = minDist - dist;
            riderPos.x += nx * overlap;
            riderPos.z += nz * overlap;
          }
        }
      }
    }
  }

  if (gameState.isInChariot) return;

  const pPos = gameState.isMounted && refs.horseGroup ? refs.horseGroup.position : refs.playerGroup.position;
  const pRad = gameState.isMounted ? CONFIG.horseRadius : CONFIG.playerRadius;

  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    if (en.state === "DEAD" || !en.group.visible) continue;
    const ePos = en.group.position;
    if (Math.abs(pPos.y - ePos.y) > 2.3) continue;

    const dx = pPos.x - ePos.x;
    const dz = pPos.z - ePos.z;
    const dist = Math.hypot(dx, dz);
    const minDist = pRad + en.radius;
    if (dist < minDist) {
      const nx = dist > 0.001 ? dx / dist : 1;
      const nz = dist > 0.001 ? dz / dist : 0;
      const push = (minDist - dist) * 0.5;
      pPos.x += nx * push;
      pPos.z += nz * push;
      ePos.x -= nx * push;
      ePos.z -= nz * push;
    }
  }
}

export function updateSunShadow() {
  if (!refs.sunLight || !refs.playerGroup) return;
  const snap = 4;
  const sx = Math.round(refs.playerGroup.position.x / snap) * snap;
  const sz = Math.round(refs.playerGroup.position.z / snap) * snap;
  const dirX = refs.skyData ? refs.skyData.sunDirX : 0.6;
  const dirY = refs.skyData ? refs.skyData.sunDirY : 0.85;
  const dirZ = refs.skyData ? refs.skyData.sunDirZ : -0.45;
  refs.sunLight.position.set(sx + dirX * 80, dirY * 85, sz + dirZ * 80);
  refs.sunLight.target.position.set(sx, 0, sz);
  refs.sunLight.target.updateMatrixWorld();
}
