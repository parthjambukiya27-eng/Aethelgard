// ============================================================================
// WORLD TERRAIN, RIVERS, ROADS, SKY, DYNAMIC CHUNK STREAMING & OBJECT POOLS
// ============================================================================
import { CONFIG, WORLD_REGIONS, WORLD_ROADS } from "./config.js";
import { gameState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { showCombatToast } from "./effects.js";
import { isModalOpen } from "./player.js";

// ============================================================================
// 1. MATH, RIVERS, ROADS & TERRAIN HEIGHT HELPERS
// ============================================================================
export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function distToSegment(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 0.0001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

export function getRoadDistance(x, z) {
  let minD = Infinity;
  for (let i = 0; i < WORLD_ROADS.length; i++) {
    const r = WORLD_ROADS[i];
    const d = distToSegment(x, z, r[0], r[1], r[2], r[3]);
    if (d < minD) minD = d;
  }
  return minD;
}

export function getRiver1Z(x) {
  return 42 - Math.sin(x * 0.012) * 14;
}

export function getRiver2X(z) {
  return 190 + Math.sin(z * 0.016) * 22;
}

export function isNightTime() {
  return gameState.timeOfDay < 0.23 || gameState.timeOfDay > 0.77;
}

export function isBadWeather() {
  return gameState.weather === "storm" || gameState.weather === "blizzard";
}

export function getWeatherLabel() {
  if (gameState.weather === "blizzard") return "BLIZZARD";
  if (gameState.weather === "storm") return "STORM";
  return "CLEAR";
}

export function setWorldWeather(kind, silent) {
  const valid = kind === "storm" || kind === "blizzard" ? kind : "clear";
  gameState.weather = valid;
  gameState.weatherTimer = valid === "clear" ? 90 : 55;
  updateDayNight(0, true);
  if (!silent) {
    if (valid === "blizzard") showCombatToast("A Freezing Blizzard Sweeps the Highlands!", 2.2);
    else if (valid === "storm") showCombatToast("Dark Storm Clouds Gather Across Aethelgard!", 2.2);
    else showCombatToast("The Skies Clear Across Aethelgard.", 1.6);
  }
  return valid;
}

export function updateWeather(dt) {
  if (gameState.inDungeon || isModalOpen() || gameState.isDead || dt <= 0) return;
  gameState.weatherTimer = (typeof gameState.weatherTimer === "number" ? gameState.weatherTimer : 85) - dt;
  if (gameState.weatherTimer <= 0) {
    if (gameState.weather === "clear") {
      const pPos = refs.playerGroup ? refs.playerGroup.position : null;
      const snowy = pPos ? ((pPos.x > 80 && pPos.z < -60) || (pPos.x > 250 && pPos.z < -300)) : false;
      setWorldWeather(snowy ? "blizzard" : "storm", false);
    } else {
      setWorldWeather("clear", false);
    }
  }
}

export function getRegionWeights(x, z) {
  const villageW = 1 - smoothstep(32, 68, Math.hypot(x + 95, z - 85));
  const forestW = 1 - smoothstep(36, 86, Math.hypot(x + 105, z + 85));
  const desertW = 1 - smoothstep(42, 110, Math.hypot(x - 125, z - 105));
  const cityW = 1 - smoothstep(38, 66, Math.hypot(x, z + 135));
  const mountainW = 1 - smoothstep(36, 88, Math.hypot(x - 120, z + 105));
  const highwatchW = 1 - smoothstep(32, 68, Math.hypot(x + 255, z - 165));
  const riverfordW = 1 - smoothstep(26, 56, Math.hypot(x - 225, z - 20));
  const snowMountainsW = 1 - smoothstep(72, 165, Math.hypot(x - 380, z + 450));
  return {
    village: villageW,
    forest: forestW,
    desert: desertW,
    city: cityW,
    mountains: mountainW,
    highwatch: highwatchW,
    riverford: riverfordW,
    snowMountains: snowMountainsW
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

function getBaseTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const w = getRegionWeights(x, z);

  // Level central courtyard around spawn (0, 0)
  const flatFactor = smoothstep(8, 22, dist);
  const baseHills =
    (Math.sin(x * 0.065) * Math.cos(z * 0.065) * 3.1 +
      Math.sin(x * 0.135 + 1.1) * Math.sin(z * 0.12 - 0.5) * 1.35 +
      Math.cos((x + z) * 0.04) * 2.1) *
    flatFactor;

  // Sunlit Village (-95, 85)
  const villageFlat = 1 - smoothstep(18, 42, Math.hypot(x + 95, z - 85));
  let h = baseHills * (1 - villageFlat * 0.88) + 1.35 * villageFlat;

  // Fortified City (0, -135) with southern approach ramp
  const cityDist = Math.hypot(x, z + 135);
  const cityFlat = 1 - smoothstep(28, 50, cityDist);
  const rampMask = (1 - smoothstep(6, 15, Math.abs(x))) * smoothstep(-74, -104, z) * (1 - smoothstep(-104, -120, z));
  const cityLevel = Math.max(cityFlat, rampMask * 0.85);
  h = h * (1 - cityLevel * 0.92) + 3.2 * cityLevel;

  // Scorched Desert + Sun Temple outer dunes
  const dunes =
    Math.sin(x * 0.055 + z * 0.028) * 2.5 +
    Math.cos(z * 0.072 - x * 0.02) * 1.45;
  const pyramidPad = 1 - smoothstep(14, 24, Math.hypot(x - 115, z - 95));
  const oasisPad = 1 - smoothstep(8, 17, Math.hypot(x - 82, z - 68));
  const sunTemplePad = 1 - smoothstep(16, 30, Math.hypot(x - 255, z - 195));
  const desertH = dunes * (1 - pyramidPad * 0.85) * (1 - oasisPad * 0.9) * (1 - sunTemplePad * 0.88) + (oasisPad * -0.5) + (sunTemplePad * 1.6);
  h = h * (1 - w.desert * 0.82) + desertH * (w.desert * 0.82);

  // Forest shrine & Moonlight Temple pads
  const shrinePad = 1 - smoothstep(10, 22, Math.hypot(x + 105, z + 85));
  h = h * (1 - shrinePad * 0.82) + 1.6 * shrinePad;
  const moonTemplePad = 1 - smoothstep(16, 30, Math.hypot(x + 255, z + 210));
  h = h * (1 - moonTemplePad * 0.86) + 1.4 * moonTemplePad;

  // Frostpeak Mountains (120, -105) + outer alpine foothills toward Skywatch Temple (265, -255)
  const mDist = Math.hypot(x - 120, z + 105);
  const mountainDome = (1 - smoothstep(16, 76, mDist)) * 21.5;
  const ridgeDetail =
    (Math.abs(Math.sin(x * 0.085 + 0.4)) * 5.2 +
      Math.abs(Math.cos(z * 0.08 - 0.3)) * 4.4) *
    (1 - smoothstep(24, 68, mDist));
  const summitPad = 1 - smoothstep(8, 17, mDist);
  const mountainHeight = mountainDome + ridgeDetail * (1 - summitPad * 0.88);
  h += mountainHeight;

  // Riverford Town (225, 20), Highwatch Town (-255, 165), Skywatch Temple (265, -255), Caves
  const riverfordPad = 1 - smoothstep(18, 36, Math.hypot(x - 225, z - 20));
  h = h * (1 - riverfordPad * 0.9) + 1.25 * riverfordPad;

  const highwatchPad = 1 - smoothstep(22, 42, Math.hypot(x + 255, z - 165));
  h = h * (1 - highwatchPad * 0.9) + 1.8 * highwatchPad;

  const skyTemplePad = 1 - smoothstep(16, 34, Math.hypot(x - 265, z + 255));
  h = h * (1 - skyTemplePad * 0.88) + 6.5 * skyTemplePad;

  // High Snow Mountains massif at (380, -450): alpine ridges, glacier basin & terraced monastery pad
  if (w.snowMountains > 0.005) {
    const smDist = Math.hypot(x - 380, z + 450);
    const alpineDome = (1 - smoothstep(42, 155, smDist)) * 18.5;
    const glacierRim = Math.exp(-Math.pow((smDist - 88) / 28, 2)) *
      (11.0 + Math.abs(Math.sin(x * 0.055 + z * 0.04)) * 7.5 + Math.abs(Math.cos(z * 0.065 - 0.3)) * 5.0);
    const monPad = 1 - smoothstep(16, 34, smDist);
    const iceBasin = 1 - smoothstep(10, 24, Math.hypot(x - 335, z + 478));
    let smH = alpineDome + glacierRim * (1 - monPad * 0.92);
    smH = smH * (1 - iceBasin * 0.65) + 12.2 * iceBasin;
    smH = smH * (1 - monPad * 0.94) + 18.5 * monPad;
    h = h * (1 - w.snowMountains * 0.92) + smH * (w.snowMountains * 0.92);
  }

  const cavePads = Math.max(
    1 - smoothstep(10, 20, Math.hypot(x + 195, z + 175)),
    1 - smoothstep(10, 20, Math.hypot(x - 205, z + 180)),
    1 - smoothstep(10, 20, Math.hypot(x + 260, z - 225))
  );
  h = h * (1 - cavePads * 0.85) + 1.5 * cavePads;

  // Gently smooth along roads so carts/horses roll cleanly
  const roadD = getRoadDistance(x, z);
  if (roadD < 6.0) {
    const roadFlat = 1 - smoothstep(2.5, 6.0, roadD);
    h = h * (1 - roadFlat * 0.35) + Math.max(0.2, h) * (roadFlat * 0.35);
  }

  // Raised perimeter valley ridge at outer border
  const perimeterRidge = smoothstep(CONFIG.playableRadius - 15, CONFIG.worldHalfSize - 5, dist) * 18.0;
  return h + perimeterRidge;
}

export function getRiverInfo(x, z) {
  // Keep rivers clear of central settlements & temples
  const settleMask = Math.min(
    smoothstep(22, 34, Math.hypot(x, z)),
    smoothstep(24, 38, Math.hypot(x + 95, z - 85)),
    smoothstep(40, 56, Math.hypot(x, z + 135)),
    smoothstep(18, 28, Math.hypot(x - 225, z - 20)),
    smoothstep(24, 38, Math.hypot(x + 255, z - 165)),
    smoothstep(22, 34, Math.hypot(x - 255, z - 195)),
    smoothstep(22, 34, Math.hypot(x + 255, z + 210))
  );

  if (settleMask <= 0.01) {
    return { dist: 999, factor: 0, waterY: -99, bankHeight: 0 };
  }

  const d1 = Math.abs(z - getRiver1Z(x));
  const d2 = z <= 42 ? Math.abs(x - getRiver2X(z)) : 999;
  const dist = Math.min(d1, d2);

  if (dist >= 10.5) {
    return { dist, factor: 0, waterY: -99, bankHeight: 0 };
  }

  const factor = (1 - smoothstep(2.8, 9.2, dist)) * settleMask;
  const bankH = Math.min(2.4, Math.max(0.3, getBaseTerrainHeight(x, z)));
  return {
    dist,
    factor,
    bankHeight: bankH,
    waterY: bankH - 0.55
  };
}

export function getTerrainHeight(x, z) {
  if (gameState.inDungeon) return 0;
  let h = getBaseTerrainHeight(x, z);
  const rInfo = getRiverInfo(x, z);
  if (rInfo.factor > 0.001) {
    const targetBed = rInfo.waterY - 1.35;
    h = h * (1 - rInfo.factor) + targetBed * rInfo.factor;
  }
  return h;
}

export function getTerrainNormal(x, z, outVec) {
  const eps = 1.1;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  const nx = hL - hR;
  const ny = 2.0 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  if (outVec) {
    if (typeof outVec.set === "function") {
      outVec.set(nx / len, ny / len, nz / len);
    } else {
      outVec.x = nx / len;
      outVec.y = ny / len;
      outVec.z = nz / len;
    }
    return outVec;
  }
  return { x: nx / len, y: ny / len, z: nz / len };
}

// ============================================================================
// 2. SCENE, RENDERER, SKY & LIGHTING
// ============================================================================
export function createSceneAndRenderer() {
  const container = document.getElementById("game-container");

  refs.scene = new THREE.Scene();
  refs.scene.fog = new THREE.FogExp2(0xd8c39e, 0.0034);

  refs.camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    620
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
  const skyGeo = new THREE.SphereGeometry(480, 32, 20);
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

  const starCount = 300;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.08 + Math.random() * 0.92);
    const r = 450;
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

  const sunGeo = new THREE.SphereGeometry(15.0, 16, 16);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  refs.scene.add(sunMesh);

  const moonGeo = new THREE.SphereGeometry(11.0, 16, 16);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xd8ebff, fog: false });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  refs.scene.add(moonMesh);

  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xfff6e8,
    transparent: true,
    opacity: 0.85,
    fog: false
  });
  const cloudPuffGeo = new THREE.SphereGeometry(1, 10, 8);
  const cloudSpots = [
    [-145, 86, -160, 1.8],
    [45, 92, -195, 2.1],
    [175, 80, 80, 1.7],
    [-170, 82, 145, 1.9],
    [22, 88, 185, 1.6],
    [155, 96, -135, 2.0]
  ];
  cloudSpots.forEach(function (spot) {
    const cg = new THREE.Group();
    const scale = spot[3];
    const puffs = [
      [0, 0, 0, 6.5],
      [5.2, -0.8, 1.0, 4.8],
      [-5.0, -0.6, -0.5, 5.0],
      [2.2, 1.6, -1.2, 4.5]
    ];
    puffs.forEach(function (p) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.position.set(p[0], p[1], p[2]);
      puff.scale.set(p[3], p[3] * 0.55, p[3]);
      cg.add(puff);
    });
    cg.position.set(spot[0], spot[1], spot[2]);
    cg.scale.setScalar(scale);
    cloudGroup.add(cg);
  });
  refs.scene.add(cloudGroup);

  refs.hemiLight = new THREE.HemisphereLight(0xffe9c7, 0x3b4d2b, 0.72);
  refs.scene.add(refs.hemiLight);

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
    skyDome: skyDome,
    starPoints: starPoints,
    cloudGroup: cloudGroup,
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
  if (!refs.skyData || gameState.inDungeon) return;

  if (!isModalOpen() && !gameState.isDead && dt > 0) {
    gameState.timeOfDay = (gameState.timeOfDay + dt / CONFIG.dayCycleSeconds) % 1;
  }

  const px = refs.playerGroup ? refs.playerGroup.position.x : 0;
  const pz = refs.playerGroup ? refs.playerGroup.position.z : 0;
  refs.skyData.skyDome.position.set(px, 0, pz);
  refs.skyData.starPoints.position.set(px, 0, pz);
  refs.skyData.cloudGroup.position.set(px, 0, pz);

  const sunAngle = (gameState.timeOfDay - 0.25) * Math.PI * 2;
  const sunElev = Math.sin(sunAngle);
  const sunHoriz = Math.cos(sunAngle);

  const sx = sunHoriz * 340;
  const sy = sunElev * 300;
  const sz = -140;

  refs.skyData.sunMesh.position.set(px + sx, sy, pz + sz);
  refs.skyData.sunMesh.visible = sy > -24;

  refs.skyData.moonMesh.position.set(px - sx, -sy, pz - sz);
  refs.skyData.moonMesh.visible = -sy > -24;

  const dayFactor = smoothstep(-0.14, 0.28, sunElev);
  const twilightFactor = Math.max(0, 1 - Math.abs(sunElev) / 0.26);
  const stormDim = isBadWeather() ? 0.72 : 1.0;

  refs.skyData.starMat.opacity = isBadWeather()
    ? 0.08
    : (1 - smoothstep(-0.22, 0.14, sunElev)) * 0.92;
  refs.skyData.cloudMat.color.lerpColors(_dnColors.nightCloud, _dnColors.dayCloud, dayFactor * stormDim);

  if (sunElev >= -0.05) {
    refs.skyData.sunDirX = sunHoriz * 0.72;
    refs.skyData.sunDirY = Math.max(0.24, sunElev);
    refs.skyData.sunDirZ = -0.35;
    refs.sunLight.color.lerpColors(_dnColors.duskSun, _dnColors.daySun, smoothstep(0.0, 0.35, sunElev));
    refs.sunLight.intensity = (0.35 + dayFactor * 0.98) * stormDim;
  } else {
    refs.skyData.sunDirX = -sunHoriz * 0.72;
    refs.skyData.sunDirY = Math.max(0.28, -sunElev);
    refs.skyData.sunDirZ = 0.35;
    refs.sunLight.color.copy(_dnColors.nightMoon);
    refs.sunLight.intensity = 0.28 * stormDim;
  }

  refs.hemiLight.intensity = (0.24 + dayFactor * 0.52) * (isBadWeather() ? 0.84 : 1.0);
  refs.hemiLight.color.lerpColors(_dnColors.nightMoon, _dnColors.daySun, dayFactor);

  _dnColors.zTmp.lerpColors(_dnColors.nightFog, _dnColors.dayFog, dayFactor);
  _dnColors.zTmp.lerp(_dnColors.duskFog, twilightFactor * 0.55);
  if (isBadWeather()) _dnColors.zTmp.lerp(_dnColors.nightFog, 0.38);
  refs.scene.fog.color.copy(_dnColors.zTmp);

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
      const h = Math.max(0, Math.min(1, y / 480));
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
  updateWeather(hours * 10);
  updateDayNight(0, true);
  updateSunShadow();
  const hr = Math.floor(gameState.timeOfDay * 24);
  const label = (hr >= 6 && hr < 19) ? "Daytime" : "Nighttime";
  showCombatToast("Time advanced (" + label + " • " + getWeatherLabel() + ")", 1.2);
}

// ============================================================================
// 3. SHARED ASSETS & REUSABLE OBJECT POOLS (TERRAIN, WATER, PROPS, GROUPS)
// ============================================================================
let _sharedAssets = null;
const _meshPool = {};
const _groupPool = [];

export function getSharedAssets() {
  if (_sharedAssets) return _sharedAssets;
  _sharedAssets = {
    geo: {
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
      cyl12: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
      cylInv: new THREE.CylinderGeometry(0.62, 0.42, 1, 12),
      cyl4: new THREE.CylinderGeometry(0.45, 0.95, 1, 4),
      cone: new THREE.ConeGeometry(0.5, 1, 7),
      cone4: new THREE.ConeGeometry(0.7, 1, 4),
      rock: new THREE.DodecahedronGeometry(1, 1),
      rockLow: new THREE.DodecahedronGeometry(1, 0),
      octa: new THREE.OctahedronGeometry(1, 0),
      sphere: new THREE.SphereGeometry(1, 8, 8),
      circle: new THREE.CircleGeometry(1, 20)
    },
    mat: {
      stone: new THREE.MeshLambertMaterial({ color: 0x8b8579 }),
      darkStone: new THREE.MeshLambertMaterial({ color: 0x625d54 }),
      mossStone: new THREE.MeshLambertMaterial({ color: 0x6b7760 }),
      rune: new THREE.MeshStandardMaterial({ color: 0x55e6d8, emissive: 0x1aa89c, emissiveIntensity: 0.95, roughness: 0.35 }),
      trunk: new THREE.MeshLambertMaterial({ color: 0x5e422c }),
      leaf: new THREE.MeshLambertMaterial({ color: 0x3b6e38 }),
      leafLight: new THREE.MeshLambertMaterial({ color: 0x4f8742 }),
      oakLeaf: new THREE.MeshLambertMaterial({ color: 0x2f632e }),
      plaster: new THREE.MeshLambertMaterial({ color: 0xe3d5ba }),
      timber: new THREE.MeshLambertMaterial({ color: 0x5c3a21 }),
      thatch: new THREE.MeshLambertMaterial({ color: 0xb68844 }),
      tileRoof: new THREE.MeshLambertMaterial({ color: 0x9c402c }),
      lantern: new THREE.MeshStandardMaterial({ color: 0xffdf8c, emissive: 0xffa630, emissiveIntensity: 1.1, roughness: 0.3 }),
      water: new THREE.MeshLambertMaterial({ color: 0x2ba8b8, transparent: true, opacity: 0.84 }),
      sandStone: new THREE.MeshLambertMaterial({ color: 0xd6b06d }),
      sandDark: new THREE.MeshLambertMaterial({ color: 0xb48647 }),
      cactus: new THREE.MeshLambertMaterial({ color: 0x3f7d3a }),
      goldTrim: new THREE.MeshLambertMaterial({ color: 0xdfb14b }),
      banner: new THREE.MeshLambertMaterial({ color: 0x9c2222 }),
      bannerBlue: new THREE.MeshLambertMaterial({ color: 0x2f6fa3 }),
      snow: new THREE.MeshLambertMaterial({ color: 0xedf4f8 }),
      glacierIce: new THREE.MeshStandardMaterial({ color: 0x9ce2ff, emissive: 0x164a66, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.1 }),
      snowPine: new THREE.MeshLambertMaterial({ color: 0xcfe3eb }),
      monasteryRed: new THREE.MeshLambertMaterial({ color: 0x8f2c22 }),
      slate: new THREE.MeshLambertMaterial({ color: 0x676b73 }),
      terracotta: new THREE.MeshLambertMaterial({ color: 0xa84b36 }),
      caveRock: new THREE.MeshLambertMaterial({ color: 0x46484e }),
      amberCrystal: new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xd96b18, emissiveIntensity: 1.0, roughness: 0.25 }),
      terrainMat: new THREE.MeshLambertMaterial({ vertexColors: true }),
      waterTileMat: new THREE.MeshLambertMaterial({
        color: 0x2ca4c9,
        transparent: true,
        opacity: 0.78
      })
    }
  };
  return _sharedAssets;
}

export function acquirePooledMesh(geoKey, matKey, castShadow, receiveShadow) {
  const assets = getSharedAssets();
  const poolKey = geoKey + "|" + matKey;
  let mesh = null;
  if (_meshPool[poolKey] && _meshPool[poolKey].length > 0) {
    mesh = _meshPool[poolKey].pop();
  } else {
    mesh = new THREE.Mesh(assets.geo[geoKey], assets.mat[matKey]);
    mesh.userData.poolKey = poolKey;
  }
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  mesh.scale.set(1, 1, 1);
  mesh.visible = true;
  mesh.castShadow = Boolean(castShadow);
  mesh.receiveShadow = Boolean(receiveShadow);
  return mesh;
}

export function acquirePooledGroup() {
  if (_groupPool.length > 0) {
    const g = _groupPool.pop();
    g.position.set(0, 0, 0);
    g.rotation.set(0, 0, 0);
    g.scale.set(1, 1, 1);
    g.visible = true;
    return g;
  }
  return new THREE.Group();
}

function recycleObjectRecursive(obj) {
  if (!obj) return;
  while (obj.children && obj.children.length > 0) {
    const child = obj.children[obj.children.length - 1];
    obj.remove(child);
    recycleObjectRecursive(child);
  }
  if (obj.isMesh && obj.userData && obj.userData.poolKey) {
    const key = obj.userData.poolKey;
    if (!_meshPool[key]) _meshPool[key] = [];
    _meshPool[key].push(obj);
  } else if (obj.isGroup && !obj.userData.noPool) {
    _groupPool.push(obj);
  }
}

// Terrain & Water Tile Pools
function createPooledTerrainTile() {
  const size = CONFIG.chunkSize;
  const segs = CONFIG.terrainSegments;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const count = geo.attributes.position.count;
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const mesh = new THREE.Mesh(geo, getSharedAssets().mat.terrainMat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

function createPooledWaterTile() {
  const size = CONFIG.chunkSize;
  const segs = CONFIG.terrainSegments;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, getSharedAssets().mat.waterTileMat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

const _tcColors = {
  grassLow: new THREE.Color(0x4b7740),
  grassHigh: new THREE.Color(0x6e8c45),
  villageGrass: new THREE.Color(0x639848),
  forestMoss: new THREE.Color(0x2f5a2b),
  desertSand: new THREE.Color(0xdcb86a),
  cityCobble: new THREE.Color(0x9b9488),
  pathSand: new THREE.Color(0x9a8966),
  riverBank: new THREE.Color(0x8c8164),
  stoneColor: new THREE.Color(0x736d64),
  snowColor: new THREE.Color(0xeef4f8),
  glacierIceColor: new THREE.Color(0x9bdcf5),
  tmp: new THREE.Color()
};

function populateTerrainAndWaterTile(gx, gz) {
  const size = CONFIG.chunkSize;
  const cx = (gx + 0.5) * size;
  const cz = (gz + 0.5) * size;

  const tMesh = refs.terrainTilePool.length > 0 ? refs.terrainTilePool.pop() : createPooledTerrainTile();
  tMesh.position.set(cx, 0, cz);
  const geo = tMesh.geometry;
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const col = geo.attributes.color;

  let hasWater = false;
  const normTmp = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = cx + lx;
    const wz = cz + lz;
    const wy = getTerrainHeight(wx, wz);
    pos.setY(i, wy);

    getTerrainNormal(wx, wz, normTmp);
    norm.setXYZ(i, normTmp.x, normTmp.y, normTmp.z);
    const ny = normTmp.y;

    const dist = Math.hypot(wx, wz);
    const w = getRegionWeights(wx, wz);
    const c = _tcColors.tmp;

    const heightBlend = smoothstep(-2, 4, wy);
    c.lerpColors(_tcColors.grassLow, _tcColors.grassHigh, heightBlend);

    if (w.village > 0.01) c.lerp(_tcColors.villageGrass, w.village * 0.72);
    if (w.forest > 0.01) c.lerp(_tcColors.forestMoss, w.forest * 0.85);
    if (w.desert > 0.01) c.lerp(_tcColors.desertSand, Math.min(1, w.desert * 1.15));
    if (w.city > 0.01) c.lerp(_tcColors.cityCobble, Math.min(1, w.city * 1.05));
    if (w.highwatch > 0.01) c.lerp(_tcColors.villageGrass, w.highwatch * 0.6);
    if (w.riverford > 0.01) c.lerp(_tcColors.villageGrass, w.riverford * 0.5);

    const courtyardBlend = 1 - smoothstep(7.5, 13.5, dist);
    c.lerp(_tcColors.pathSand, courtyardBlend * 0.82);

    const roadD = getRoadDistance(wx, wz);
    const roadBlend = 1 - smoothstep(2.2, 5.2, roadD);
    if (roadBlend > 0.02 && w.mountains < 0.45) {
      c.lerp(_tcColors.pathSand, roadBlend * 0.7);
    }

    const rInfo = getRiverInfo(wx, wz);
    if (rInfo.dist < 10.0 && rInfo.waterY > -50) {
      if (rInfo.dist < 7.8) hasWater = true;
      c.lerp(_tcColors.riverBank, (1 - smoothstep(4.5, 10.0, rInfo.dist)) * 0.75);
    }

    const slopeRock = smoothstep(0.91, 0.70, ny);
    const elevationRock = smoothstep(5.5, 11.5, wy) * (1 - w.city * 0.9);
    const rockBlend = Math.min(1, Math.max(slopeRock, elevationRock));
    c.lerp(_tcColors.stoneColor, rockBlend);

    if (w.snowMountains > 0.02 || w.mountains > 0.1 || wy > 13) {
      const snowThreshold = w.snowMountains > 0.25 ? 7.0 : 13.5;
      const snowTop = w.snowMountains > 0.25 ? 14.5 : 21.5;
      const snowBlend = smoothstep(snowThreshold, snowTop, wy) * smoothstep(0.45, 0.85, ny);
      c.lerp(_tcColors.snowColor, Math.min(1, Math.max(snowBlend, w.snowMountains * 0.72)));
      const iceDist = Math.hypot(wx - 335, wz + 478);
      if (iceDist < 22) {
        c.lerp(_tcColors.glacierIceColor, (1 - smoothstep(10, 22, iceDist)) * 0.85);
      }
    }

    col.setXYZ(i, c.r, c.g, c.b);
  }

  pos.needsUpdate = true;
  norm.needsUpdate = true;
  col.needsUpdate = true;
  geo.computeBoundingSphere();

  let wMesh = null;
  if (hasWater) {
    wMesh = refs.waterTilePool.length > 0 ? refs.waterTilePool.pop() : createPooledWaterTile();
    wMesh.position.set(cx, 0, cz);
    const wPos = wMesh.geometry.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = cx + wPos.getX(i);
      const wz = cz + wPos.getZ(i);
      const rInfo = getRiverInfo(wx, wz);
      wPos.setY(i, rInfo.dist < 9.2 && rInfo.waterY > -50 ? rInfo.waterY : -12);
    }
    wPos.needsUpdate = true;
    wMesh.geometry.computeVertexNormals();
    wMesh.geometry.computeBoundingSphere();
  }

  return { terrainMesh: tMesh, waterMesh: wMesh };
}

export function createTerrain() {
  getSharedAssets();
  refs.terrainTilePool = [];
  refs.waterTilePool = [];
  refs.loadedChunkMap = {};
  refs.chunkDescriptors = {};
  refs.chunkBuildQueue = [];
  refs.worldChunks = [];

  // Pre-warm terrain & water pools cleanly so runtime allocation stays flat
  for (let i = 0; i < 36; i++) {
    refs.terrainTilePool.push(createPooledTerrainTile());
  }
  for (let i = 0; i < 12; i++) {
    refs.waterTilePool.push(createPooledWaterTile());
  }
}

// ============================================================================
// 4. SPATIAL COLLIDER GRID + CHUNK LOAD / UNLOAD STREAMING
// ============================================================================
export function registerColliderInGrid(col, minX, maxX, minZ, maxZ) {
  const cell = CONFIG.colliderCellSize;
  const gx0 = Math.floor(minX / cell);
  const gx1 = Math.floor(maxX / cell);
  const gz0 = Math.floor(minZ / cell);
  const gz1 = Math.floor(maxZ / cell);
  col._gridCells = [];
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const key = gx + "," + gz;
      if (!refs.colliderGrid[key]) refs.colliderGrid[key] = [];
      refs.colliderGrid[key].push(col);
      col._gridCells.push(key);
    }
  }
}

function detachColliderFromGrid(col) {
  if (!col || !col._gridCells) return;
  for (let i = 0; i < col._gridCells.length; i++) {
    const list = refs.colliderGrid[col._gridCells[i]];
    if (!list) continue;
    const idx = list.indexOf(col);
    if (idx !== -1) list.splice(idx, 1);
  }
  col._gridCells.length = 0;
}

export function removeColliderFromGrid(col) {
  if (!col) return;
  col._removed = true;
  detachColliderFromGrid(col);
}

export function moveBoxCollider(col, cx, cz, width, depth, bottomY, topY) {
  if (!col) return addBoxCollider(cx, cz, width, depth, bottomY, topY, { isDungeonCollider: true });
  detachColliderFromGrid(col);
  col._removed = false;
  col.minX = cx - width / 2;
  col.maxX = cx + width / 2;
  col.minZ = cz - depth / 2;
  col.maxZ = cz + depth / 2;
  col.bottomY = bottomY;
  col.topY = topY;
  registerColliderInGrid(col, col.minX, col.maxX, col.minZ, col.maxZ);
  return col;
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
        if (!col._removed && col._stamp !== refs.colliderStamp) {
          col._stamp = refs.colliderStamp;
          out.push(col);
        }
      }
    }
  }
  return out;
}

export function addCylinderCollider(x, z, radius, bottomY, topY, extra) {
  const col = Object.assign({
    type: "cylinder",
    x: x,
    z: z,
    radius: radius,
    bottomY: bottomY,
    topY: topY,
    _stamp: 0
  }, extra || {});
  refs.colliders.push(col);
  registerColliderInGrid(col, x - radius, x + radius, z - radius, z + radius);
  return col;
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
  return addCylinderCollider(x, z, radius, bottomY, topY, { isCampCollider: true });
}

export function clearCampColliders() {
  refs.colliders = refs.colliders.filter(function (c) {
    if (c.isCampCollider) {
      removeColliderFromGrid(c);
      return false;
    }
    return !c._removed;
  });
}

export function clearDungeonColliders() {
  refs.colliders = refs.colliders.filter(function (c) {
    if (c.isDungeonCollider) {
      removeColliderFromGrid(c);
      return false;
    }
    return !c._removed;
  });
}

export function unloadAllWorldChunks() {
  const chunkKeys = Object.keys(refs.loadedChunkMap);
  for (let i = 0; i < chunkKeys.length; i++) {
    unloadChunkByKey(chunkKeys[i]);
  }
  refs.chunkBuildQueue.length = 0;
  refs.lastStreamChunkKey = "";
}

export function registerChunkBuilder(x, z, builderFn) {
  const gx = Math.floor(x / CONFIG.chunkSize);
  const gz = Math.floor(z / CONFIG.chunkSize);
  const key = gx + "," + gz;
  if (!refs.chunkDescriptors[key]) {
    refs.chunkDescriptors[key] = [];
  }
  refs.chunkDescriptors[key].push(builderFn);
}

let _wildernessFallbackBuilder = null;
export function setWildernessChunkBuilder(fn) {
  _wildernessFallbackBuilder = fn;
}

function buildChunkAt(gx, gz) {
  const key = gx + "," + gz;
  if (refs.loadedChunkMap[key]) return;

  const size = CONFIG.chunkSize;
  const cx = (gx + 0.5) * size;
  const cz = (gz + 0.5) * size;
  const group = acquirePooledGroup();

  const { terrainMesh, waterMesh } = populateTerrainAndWaterTile(gx, gz);
  group.add(terrainMesh);
  if (waterMesh) group.add(waterMesh);

  const chunk = {
    key: key,
    gx: gx,
    gz: gz,
    cx: cx,
    cz: cz,
    group: group,
    terrainMesh: terrainMesh,
    waterMesh: waterMesh,
    colliders: []
  };

  const ctx = {
    addObj: function (obj) { group.add(obj); },
    addCylCol: function (x, z, r, by, ty) {
      const col = addCylinderCollider(x, z, r, by, ty, { chunkKey: key });
      chunk.colliders.push(col);
      return col;
    },
    addBoxCol: function (cxp, czp, w, d, by, ty) {
      const col = addBoxCollider(cxp, czp, w, d, by, ty, { chunkKey: key });
      chunk.colliders.push(col);
      return col;
    }
  };

  const builders = refs.chunkDescriptors[key];
  if (builders && builders.length > 0) {
    for (let i = 0; i < builders.length; i++) {
      builders[i](ctx);
    }
  }
  if (_wildernessFallbackBuilder) {
    _wildernessFallbackBuilder(chunk, ctx);
  }

  refs.scene.add(group);
  refs.loadedChunkMap[key] = chunk;
}

function unloadChunkByKey(key) {
  const chunk = refs.loadedChunkMap[key];
  if (!chunk) return;

  if (refs.scene && chunk.group) {
    refs.scene.remove(chunk.group);
  }

  // Return terrain and water tiles directly to pools
  if (chunk.terrainMesh) {
    if (chunk.group) chunk.group.remove(chunk.terrainMesh);
    refs.terrainTilePool.push(chunk.terrainMesh);
    chunk.terrainMesh = null;
  }
  if (chunk.waterMesh) {
    if (chunk.group) chunk.group.remove(chunk.waterMesh);
    refs.waterTilePool.push(chunk.waterMesh);
    chunk.waterMesh = null;
  }

  // Recycle remaining prop meshes & groups
  recycleObjectRecursive(chunk.group);

  // Remove chunk colliders from spatial grid
  for (let i = 0; i < chunk.colliders.length; i++) {
    removeColliderFromGrid(chunk.colliders[i]);
  }
  chunk.colliders.length = 0;

  delete refs.loadedChunkMap[key];
}

export function updateWorldStreaming(immediate) {
  if (!refs.playerGroup || gameState.inDungeon) return;
  const px = refs.playerGroup.position.x;
  const pz = refs.playerGroup.position.z;
  const flyBoost = gameState.isOnBird && refs.birdState && refs.birdState.isFlying ? CONFIG.birdDrawBoost : 0;
  const loadR = CONFIG.chunkLoadRadius + flyBoost;
  const unloadR = CONFIG.chunkUnloadRadius + flyBoost;
  const loadSq = loadR * loadR;
  const unloadSq = unloadR * unloadR;

  // 1. Unload distant chunks (true unload + object reuse!)
  const loadedKeys = Object.keys(refs.loadedChunkMap);
  for (let i = 0; i < loadedKeys.length; i++) {
    const key = loadedKeys[i];
    const ch = refs.loadedChunkMap[key];
    const dx = ch.cx - px;
    const dz = ch.cz - pz;
    if (dx * dx + dz * dz > unloadSq) {
      unloadChunkByKey(key);
    }
  }

  // Periodically prune dead colliders from flat refs.colliders list
  if (refs.colliders.length > 900) {
    refs.colliders = refs.colliders.filter(function (c) { return !c._removed; });
  }

  // 2. Collect missing chunks within load radius when chunk or mode changes
  const size = CONFIG.chunkSize;
  const minGrid = -Math.floor(CONFIG.worldHalfSize / size);
  const maxGrid = Math.floor(CONFIG.worldHalfSize / size) - 1;
  const span = Math.ceil(loadR / size) + 1;
  const pgx = Math.floor(px / size);
  const pgz = Math.floor(pz / size);
  const streamKey = pgx + "," + pgz + ":" + Math.round(loadR);

  if (immediate || streamKey !== refs.lastStreamChunkKey) {
    refs.lastStreamChunkKey = streamKey;
    refs.chunkBuildQueue.length = 0;
    for (let gx = Math.max(minGrid, pgx - span); gx <= Math.min(maxGrid, pgx + span); gx++) {
      for (let gz = Math.max(minGrid, pgz - span); gz <= Math.min(maxGrid, pgz + span); gz++) {
        const key = gx + "," + gz;
        if (refs.loadedChunkMap[key]) continue;
        const cx = (gx + 0.5) * size;
        const cz = (gz + 0.5) * size;
        const distSq = (cx - px) * (cx - px) + (cz - pz) * (cz - pz);
        if (distSq <= loadSq) {
          refs.chunkBuildQueue.push({ gx: gx, gz: gz, distSq: distSq });
        }
      }
    }
    refs.chunkBuildQueue.sort(function (a, b) { return a.distSq - b.distSq; });
  }

  // 3. Build queued chunks within per-frame budget (smooth 60 FPS) or immediately on teleport/init
  const budget = immediate ? refs.chunkBuildQueue.length : 2;
  let built = 0;
  while (refs.chunkBuildQueue.length > 0 && built < budget) {
    const next = refs.chunkBuildQueue.shift();
    if (!refs.loadedChunkMap[next.gx + "," + next.gz]) {
      buildChunkAt(next.gx, next.gz);
      built++;
    }
  }
}

// ============================================================================
// 5. CORE LANDMARK BUILDERS (USING SHARED GEOMETRIES, MATERIALS & POOLS)
// ============================================================================
export const WorldBuilders = {};

export function createObstacles() {
  getSharedAssets();

  function buildPillar(x, z, height, radius) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.3;
      const g = acquirePooledGroup();
      const plinthH = 0.6;
      const plinth = acquirePooledMesh("box", "darkStone", true, true);
      plinth.position.set(x, baseY + plinthH / 2, z);
      plinth.scale.set(radius * 2.5, plinthH, radius * 2.5);
      g.add(plinth);

      const shaftH = height - plinthH;
      const shaft = acquirePooledMesh("cyl12", "stone", true, true);
      shaft.position.set(x, baseY + plinthH + shaftH / 2, z);
      shaft.scale.set(radius * 2, shaftH, radius * 2);
      g.add(shaft);

      const cap = acquirePooledMesh("box", "darkStone", true, true);
      cap.position.set(x, baseY + height + 0.225, z);
      cap.scale.set(radius * 2.3, 0.45, radius * 2.3);
      g.add(cap);

      ctx.addObj(g);
      ctx.addCylCol(x, z, radius * 1.15, baseY, baseY + height + 0.45);
    });
  }

  function buildStoneBlock(x, z, width, height, depth, customMatKey) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.35;
      const mesh = acquirePooledMesh("box", customMatKey || "stone", true, true);
      mesh.position.set(x, baseY + height / 2, z);
      mesh.scale.set(width, height, depth);
      ctx.addObj(mesh);
      ctx.addBoxCol(x, z, width, depth, baseY, baseY + height);
    });
  }

  function buildArchway(x, z) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.3;
      const g = acquirePooledGroup();
      const span = 5.4;
      const pillarW = 1.4;
      const pillarH = 4.6;

      [-span / 2, span / 2].forEach(function (offsetX) {
        const col = acquirePooledMesh("box", "darkStone", true, true);
        col.position.set(x + offsetX, baseY + pillarH / 2, z);
        col.scale.set(pillarW, pillarH, 1.6);
        g.add(col);
        ctx.addBoxCol(x + offsetX, z, pillarW, 1.6, baseY, baseY + pillarH);
      });

      const lintelH = 1.1;
      const lintel = acquirePooledMesh("box", "stone", true, true);
      lintel.position.set(x, baseY + pillarH + lintelH / 2, z);
      lintel.scale.set(span + pillarW + 0.8, lintelH, 1.9);
      g.add(lintel);
      ctx.addBoxCol(x, z, span + pillarW + 0.8, 1.9, baseY + pillarH, baseY + pillarH + lintelH);

      const rune = acquirePooledMesh("box", "rune", false, false);
      rune.position.set(x, baseY + pillarH + lintelH / 2, z);
      rune.scale.set(0.7, 0.7, 2.02);
      g.add(rune);

      ctx.addObj(g);
    });
  }

  function buildObelisk(x, z, height) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.3;
      const g = acquirePooledGroup();
      const body = acquirePooledMesh("cyl4", "darkStone", true, true);
      body.rotation.y = Math.PI / 4;
      body.position.set(x, baseY + height / 2, z);
      body.scale.set(1, height, 1);
      g.add(body);

      const tip = acquirePooledMesh("cone4", "rune", false, false);
      tip.rotation.y = Math.PI / 4;
      tip.position.set(x, baseY + height + 0.45, z);
      tip.scale.set(0.65, 0.9, 0.65);
      g.add(tip);

      ctx.addObj(g);
      ctx.addCylCol(x, z, 0.95, baseY, baseY + height + 0.9);
    });
  }

  function buildBoulder(x, z, radius, customMatKey) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z);
      const mk = customMatKey || "mossStone";
      const g = acquirePooledGroup();
      const b = acquirePooledMesh("rock", mk, true, true);
      b.position.set(x, baseY + radius * 0.55, z);
      b.rotation.set(x * 0.3, z * 0.5, 0.2);
      b.scale.set(radius * 1.15, radius * 0.82, radius);
      g.add(b);

      const sub = acquirePooledMesh("rockLow", mk, true, true);
      sub.position.set(x + radius * 0.65, baseY + radius * 0.22, z - radius * 0.35);
      sub.rotation.set(0.4, x * 0.2, 0.3);
      sub.scale.setScalar(radius * 0.46);
      g.add(sub);

      ctx.addObj(g);
      ctx.addCylCol(x, z, radius * 0.95, baseY - 0.5, baseY + radius * 1.15);
    });
  }

  function buildTree(x, z, scale, snowCap) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.2;
      const g = acquirePooledGroup();
      const trunkH = 3.2 * scale;
      const trunkR = 0.38 * scale;

      const root = acquirePooledMesh("cyl", "trunk", false, true);
      root.position.set(x, baseY + 0.32 * scale, z);
      root.scale.set(trunkR * 2.4, 0.65 * scale, trunkR * 2.4);
      g.add(root);

      const trunk = acquirePooledMesh("cyl", "trunk", true, true);
      trunk.position.set(x, baseY + trunkH / 2, z);
      trunk.scale.set(trunkR * 1.6, trunkH, trunkR * 1.6);
      g.add(trunk);

      const c1 = acquirePooledMesh("cone", "leaf", true, true);
      c1.position.set(x, baseY + trunkH + 0.65 * scale, z);
      c1.scale.set(4.3 * scale, 2.5 * scale, 4.3 * scale);
      g.add(c1);

      const c2 = acquirePooledMesh("cone", snowCap ? "snow" : "leafLight", true, true);
      c2.position.set(x, baseY + trunkH + 1.85 * scale, z);
      c2.scale.set(3.3 * scale, 2.15 * scale, 3.3 * scale);
      g.add(c2);

      const c3 = acquirePooledMesh("cone", snowCap ? "snow" : "leaf", true, false);
      c3.position.set(x, baseY + trunkH + 2.9 * scale, z);
      c3.scale.set(2.1 * scale, 1.65 * scale, 2.1 * scale);
      g.add(c3);

      ctx.addObj(g);
      ctx.addCylCol(x, z, trunkR * 1.15, baseY, baseY + trunkH + 3.4 * scale);
    });
  }

  function buildOakTree(x, z, scale) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.2;
      const g = acquirePooledGroup();
      const trunkH = 3.4 * scale;
      const trunkR = 0.44 * scale;

      const trunk = acquirePooledMesh("cyl", "trunk", true, true);
      trunk.position.set(x, baseY + trunkH / 2, z);
      trunk.scale.set(trunkR * 1.8, trunkH, trunkR * 1.8);
      g.add(trunk);

      const puffs = [
        [0, trunkH + 1.1 * scale, 0, 1.9 * scale, "oakLeaf"],
        [-1.0 * scale, trunkH + 0.5 * scale, 0.5 * scale, 1.4 * scale, "leafLight"],
        [1.0 * scale, trunkH + 0.6 * scale, -0.4 * scale, 1.45 * scale, "oakLeaf"],
        [0.2 * scale, trunkH + 2.1 * scale, 0.2 * scale, 1.3 * scale, "leafLight"]
      ];
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const crown = acquirePooledMesh("rock", p[4], true, true);
        crown.position.set(x + p[0], baseY + p[1], z + p[2]);
        crown.scale.setScalar(p[3]);
        g.add(crown);
      }

      ctx.addObj(g);
      ctx.addCylCol(x, z, trunkR * 1.25, baseY, baseY + trunkH + 2.8 * scale);
    });
  }

  function buildCottage(x, z, yaw, width, depth, useTileRoof) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.2;
      const g = acquirePooledGroup();
      g.position.set(x, baseY, z);
      g.rotation.y = yaw;

      const wallH = 3.2;
      const plinth = acquirePooledMesh("box", "darkStone", false, true);
      plinth.position.y = 0.22;
      plinth.scale.set(width + 0.35, 0.45, depth + 0.35);
      g.add(plinth);

      const walls = acquirePooledMesh("box", "plaster", true, true);
      walls.position.y = 0.4 + wallH / 2;
      walls.scale.set(width, wallH, depth);
      g.add(walls);

      const door = acquirePooledMesh("box", "timber", false, false);
      door.position.set(0, 1.4, depth / 2 + 0.04);
      door.scale.set(1.1, 2.0, 0.14);
      g.add(door);

      [-width * 0.28, width * 0.28].forEach(function (wx) {
        const win = acquirePooledMesh("box", "lantern", false, false);
        win.position.set(wx, 2.1, depth / 2 + 0.04);
        win.scale.set(0.68, 0.68, 0.12);
        g.add(win);
      });

      const roofRadius = Math.max(width, depth) * 0.8;
      const roof = acquirePooledMesh("cone4", useTileRoof ? "tileRoof" : "thatch", true, true);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 0.4 + wallH + 1.15;
      roof.scale.set(roofRadius * 1.45, 2.4, roofRadius * 1.45);
      g.add(roof);

      const chimney = acquirePooledMesh("box", "darkStone", true, false);
      chimney.position.set(width * 0.24, 0.4 + wallH + 1.5, -depth * 0.18);
      chimney.scale.set(0.65, 1.8, 0.65);
      g.add(chimney);

      ctx.addObj(g);
      const swap = Math.abs(Math.sin(yaw)) > 0.7;
      ctx.addBoxCol(x, z, swap ? depth : width, swap ? width : depth, baseY, baseY + wallH + 2.6);
    });
  }

  function buildVillageWell(x, z) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.15;
      const g = acquirePooledGroup();
      g.position.set(x, baseY, z);

      const rim = acquirePooledMesh("cyl12", "stone", true, true);
      rim.position.y = 0.5;
      rim.scale.set(3.15, 1.0, 3.15);
      g.add(rim);

      const water = acquirePooledMesh("circle", "water", false, false);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.92;
      water.scale.setScalar(1.2);
      g.add(water);

      [-1.25, 1.25].forEach(function (px) {
        const post = acquirePooledMesh("box", "timber", true, false);
        post.position.set(px, 1.6, 0);
        post.scale.set(0.18, 2.3, 0.18);
        g.add(post);
      });

      const canopy = acquirePooledMesh("cone4", "thatch", true, false);
      canopy.rotation.y = Math.PI / 4;
      canopy.position.y = 3.2;
      canopy.scale.set(3.0, 1.2, 3.0);
      g.add(canopy);

      ctx.addObj(g);
      ctx.addCylCol(x, z, 1.65, baseY, baseY + 3.6);
    });
  }

  function buildMarketStall(x, z, yaw, useBlue) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.15;
      const g = acquirePooledGroup();
      g.position.set(x, baseY, z);
      g.rotation.y = yaw;

      const counter = acquirePooledMesh("box", "timber", true, true);
      counter.position.y = 0.5;
      counter.scale.set(3.2, 1.0, 1.5);
      g.add(counter);

      [-1.4, 1.4].forEach(function (px) {
        const post = acquirePooledMesh("box", "timber", false, false);
        post.position.set(px, 1.3, -0.6);
        post.scale.set(0.14, 2.6, 0.14);
        g.add(post);
      });

      const awning = acquirePooledMesh("box", useBlue ? "bannerBlue" : "banner", true, false);
      awning.position.set(0, 2.6, 0.1);
      awning.rotation.x = 0.18;
      awning.scale.set(3.5, 0.14, 2.0);
      g.add(awning);

      ctx.addObj(g);
      const swap = Math.abs(Math.sin(yaw)) > 0.7;
      ctx.addBoxCol(x, z, swap ? 1.6 : 3.3, swap ? 3.3 : 1.6, baseY, baseY + 2.7);
    });
  }

  function buildLanternPost(x, z) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.1;
      const g = acquirePooledGroup();
      g.position.set(x, baseY, z);
      const post = acquirePooledMesh("cyl", "timber", true, false);
      post.position.y = 1.6;
      post.scale.set(0.2, 3.2, 0.2);
      g.add(post);
      const lamp = acquirePooledMesh("box", "lantern", false, false);
      lamp.position.y = 3.25;
      lamp.scale.set(0.32, 0.4, 0.32);
      g.add(lamp);
      ctx.addObj(g);
      ctx.addCylCol(x, z, 0.25, baseY, baseY + 3.5);
    });
  }

  function buildPyramid(x, z, baseWidth, height) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.5;
      const g = acquirePooledGroup();
      const tiers = 5;
      const tierH = height / tiers;
      for (let t = 0; t < tiers; t++) {
        const w = baseWidth * (1 - t / tiers);
        const block = acquirePooledMesh("box", t % 2 === 0 ? "sandStone" : "sandDark", true, true);
        block.position.set(x, baseY + t * tierH + tierH / 2, z);
        block.scale.set(w, tierH + 0.1, w);
        g.add(block);
        ctx.addBoxCol(x, z, w, w, baseY + t * tierH, baseY + (t + 1) * tierH);
      }
      const cap = acquirePooledMesh("cone4", "goldTrim", false, false);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(x, baseY + height + tierH * 0.6, z);
      cap.scale.set(baseWidth * 0.24, tierH * 1.35, baseWidth * 0.24);
      g.add(cap);
      ctx.addObj(g);
    });
  }

  function buildCactus(x, z, h) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.15;
      const g = acquirePooledGroup();
      g.position.set(x, baseY, z);
      const trunk = acquirePooledMesh("cyl", "cactus", true, false);
      trunk.position.y = h / 2;
      trunk.scale.set(0.52, h, 0.52);
      g.add(trunk);
      const armL = acquirePooledMesh("cyl", "cactus", false, false);
      armL.position.set(-0.42, h * 0.56, 0);
      armL.rotation.z = 0.25;
      armL.scale.set(0.34, h * 0.45, 0.34);
      g.add(armL);
      const armR = acquirePooledMesh("cyl", "cactus", false, false);
      armR.position.set(0.4, h * 0.44, 0);
      armR.rotation.z = -0.25;
      armR.scale.set(0.32, h * 0.38, 0.32);
      g.add(armR);
      ctx.addObj(g);
      ctx.addCylCol(x, z, 0.4, baseY, baseY + h);
    });
  }

  function buildPalmTree(x, z, scale) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.15;
      const g = acquirePooledGroup();
      g.position.set(x, baseY, z);
      const trunkH = 4.6 * scale;
      const trunk = acquirePooledMesh("cyl", "timber", true, false);
      trunk.position.y = trunkH / 2;
      trunk.rotation.z = 0.08;
      trunk.scale.set(0.58 * scale, trunkH, 0.58 * scale);
      g.add(trunk);

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const frond = acquirePooledMesh("box", "leafLight", true, false);
        frond.position.set(-trunkH * 0.06 + Math.sin(ang) * 1.05 * scale, trunkH - 0.1, Math.cos(ang) * 1.05 * scale);
        frond.rotation.y = ang;
        frond.rotation.x = 0.32;
        frond.scale.set(0.55 * scale, 0.08 * scale, 2.4 * scale);
        g.add(frond);
      }
      ctx.addObj(g);
      ctx.addCylCol(x, z, 0.42 * scale, baseY, baseY + trunkH);
    });
  }

  function buildWatchtower(x, z, height) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.4;
      const g = acquirePooledGroup();
      const w = 5.2;
      const body = acquirePooledMesh("box", "darkStone", true, true);
      body.position.set(x, baseY + height / 2, z);
      body.scale.set(w, height, w);
      g.add(body);
      const crown = acquirePooledMesh("box", "stone", true, false);
      crown.position.set(x, baseY + height + 0.4, z);
      crown.scale.set(w + 0.9, 1.1, w + 0.9);
      g.add(crown);
      const brazier = acquirePooledMesh("octa", "lantern", false, false);
      brazier.position.set(x, baseY + height + 1.5, z);
      brazier.scale.setScalar(0.55);
      g.add(brazier);
      ctx.addObj(g);
      ctx.addBoxCol(x, z, w + 0.4, w + 0.4, baseY, baseY + height + 0.95);
    });
  }

  function buildCityGatehouse(x, z) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.4;
      const g = acquirePooledGroup();
      const gateHalfSpan = 4.6;
      const towerW = 4.2;
      const towerH = 10.5;

      [-gateHalfSpan - towerW / 2, gateHalfSpan + towerW / 2].forEach(function (ox) {
        const tower = acquirePooledMesh("box", "darkStone", true, true);
        tower.position.set(x + ox, baseY + towerH / 2, z);
        tower.scale.set(towerW, towerH, 5.2);
        g.add(tower);
        const top = acquirePooledMesh("box", "stone", false, false);
        top.position.set(x + ox, baseY + towerH + 0.5, z);
        top.scale.set(towerW + 0.7, 1.0, 5.8);
        g.add(top);
        const torch = acquirePooledMesh("sphere", "lantern", false, false);
        torch.position.set(x + ox, baseY + 4.8, z + 2.8);
        torch.scale.setScalar(0.4);
        g.add(torch);
        ctx.addBoxCol(x + ox, z, towerW, 5.2, baseY, baseY + towerH + 1.0);
      });

      const lintelY = 6.2;
      const lintelH = 2.6;
      const bridge = acquirePooledMesh("box", "stone", true, true);
      bridge.position.set(x, baseY + lintelY + lintelH / 2, z);
      bridge.scale.set(gateHalfSpan * 2 + 1.0, lintelH, 4.4);
      g.add(bridge);
      ctx.addBoxCol(x, z, gateHalfSpan * 2 + 0.6, 4.4, baseY + lintelY, baseY + lintelY + lintelH);

      const banner = acquirePooledMesh("box", "banner", false, false);
      banner.position.set(x, baseY + lintelY + 1.3, z + 2.3);
      banner.scale.set(2.2, 2.2, 0.2);
      g.add(banner);
      ctx.addObj(g);
    });
  }

  function buildCitadelKeep(x, z) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.5;
      const g = acquirePooledGroup();
      const baseKeep = acquirePooledMesh("box", "stone", true, true);
      baseKeep.position.set(x, baseY + 5.5, z);
      baseKeep.scale.set(14, 11, 12);
      g.add(baseKeep);
      ctx.addBoxCol(x, z, 14, 12, baseY, baseY + 11);

      const upperKeep = acquirePooledMesh("box", "darkStone", true, false);
      upperKeep.position.set(x, baseY + 15, z);
      upperKeep.scale.set(8.5, 8, 8.5);
      g.add(upperKeep);
      ctx.addBoxCol(x, z, 8.5, 8.5, baseY + 11, baseY + 19);

      const spire = acquirePooledMesh("cone4", "tileRoof", true, false);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(x, baseY + 22.7, z);
      spire.scale.set(6.8, 7.5, 6.8);
      g.add(spire);

      const beacon = acquirePooledMesh("octa", "rune", false, false);
      beacon.position.set(x, baseY + 27.3, z);
      beacon.scale.setScalar(0.9);
      g.add(beacon);

      ctx.addObj(g);
    });
  }

  function buildMountainSpire(x, z, radius, height) {
    registerChunkBuilder(x, z, function (ctx) {
      const baseY = getTerrainHeight(x, z) - 0.6;
      const g = acquirePooledGroup();
      const spire = acquirePooledMesh("cone", "slate", true, true);
      spire.position.set(x, baseY + height / 2, z);
      spire.rotation.y = x * 0.2;
      spire.scale.set(radius * 2, height, radius * 2);
      g.add(spire);

      const snowCap = acquirePooledMesh("cone", "snow", false, false);
      snowCap.position.set(x, baseY + height * 0.84, z);
      snowCap.rotation.y = x * 0.2;
      snowCap.scale.set(radius * 0.96, height * 0.36, radius * 0.96);
      g.add(snowCap);

      ctx.addObj(g);
      ctx.addCylCol(x, z, radius * 0.72, baseY, baseY + height * 0.7);
    });
  }

  // Expose builders for worldExtras.js so towns/temples/ruins reuse exact same pooled builders
  WorldBuilders.buildPillar = buildPillar;
  WorldBuilders.buildStoneBlock = buildStoneBlock;
  WorldBuilders.buildArchway = buildArchway;
  WorldBuilders.buildObelisk = buildObelisk;
  WorldBuilders.buildBoulder = buildBoulder;
  WorldBuilders.buildTree = buildTree;
  WorldBuilders.buildOakTree = buildOakTree;
  WorldBuilders.buildCottage = buildCottage;
  WorldBuilders.buildVillageWell = buildVillageWell;
  WorldBuilders.buildMarketStall = buildMarketStall;
  WorldBuilders.buildLanternPost = buildLanternPost;
  WorldBuilders.buildPyramid = buildPyramid;
  WorldBuilders.buildCactus = buildCactus;
  WorldBuilders.buildPalmTree = buildPalmTree;
  WorldBuilders.buildWatchtower = buildWatchtower;
  WorldBuilders.buildMountainSpire = buildMountainSpire;

  // AREA 0: CENTRAL ANCIENT COURTYARD
  buildArchway(0, -14);
  buildPillar(-8, -8, 5.2, 0.75);
  buildPillar(8, -8, 5.2, 0.75);
  buildPillar(-10, 4, 2.1, 0.75);
  buildPillar(10, 4, 3.6, 0.75);
  buildStoneBlock(-6, 7, 3.2, 1.0, 3.2);
  buildStoneBlock(-9.5, 7, 3.0, 2.0, 3.0);
  buildStoneBlock(14, -4, 6.5, 2.8, 1.6);
  buildStoneBlock(-16, -2, 1.8, 3.2, 7.0);
  buildObelisk(0, -34, 7.0);
  buildObelisk(-28, 18, 6.2);
  buildObelisk(30, 20, 6.4);

  [
    [13, 12, 1.4], [-14, 15, 1.8], [21, -18, 2.1], [-24, -16, 1.6],
    [6, -24, 1.2], [-8, -28, 1.5], [32, -5, 2.2], [-34, 6, 1.9],
    [18, 32, 2.0], [-20, 34, 1.7]
  ].forEach(function (b) { buildBoulder(b[0], b[1], b[2]); });

  [
    [-18, -12, 1.1], [18, -14, 1.25], [-22, 8, 1.0], [22, 9, 1.15],
    [-12, 24, 1.3], [14, 25, 1.05], [-30, -26, 1.4], [28, -28, 1.2],
    [36, 12, 1.35], [-38, -8, 1.2], [-6, 38, 1.3], [8, -42, 1.25],
    [-42, 28, 1.4], [42, -24, 1.3]
  ].forEach(function (t) { buildTree(t[0], t[1], t[2]); });

  // AREA 1: SUNLIT VILLAGE (-95, 85)
  buildVillageWell(-95, 85);
  buildCottage(-112, 75, 0, 6.4, 5.2, false);
  buildCottage(-79, 73, 0, 6.0, 5.0, true);
  buildCottage(-114, 96, Math.PI / 2, 6.8, 5.2, true);
  buildCottage(-77, 98, -Math.PI / 2, 6.2, 5.0, false);
  buildCottage(-95, 109, Math.PI, 7.2, 5.4, true);
  buildCottage(-100, 61, 0, 5.6, 4.8, false);
  buildMarketStall(-87, 86, -Math.PI / 2, false);
  buildMarketStall(-103, 84, Math.PI / 2, true);
  buildLanternPost(-90, 79);
  buildLanternPost(-100, 91);
  buildLanternPost(-72, 66);
  buildLanternPost(-84, 58);
  buildOakTree(-122, 84, 1.2);
  buildOakTree(-88, 118, 1.15);
  buildOakTree(-68, 86, 1.1);
  buildTree(-108, 114, 1.2);

  // AREA 2: WHISPERING FOREST (-105, -85)
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    buildPillar(-105 + Math.cos(ang) * 9.5, -85 + Math.sin(ang) * 9.5, 3.6 + (i % 2) * 1.1, 0.6);
  }
  buildObelisk(-105, -85, 5.6);
  [
    [-82, -62, 1.35, true], [-92, -68, 1.2, false], [-76, -84, 1.45, true],
    [-86, -104, 1.3, false], [-98, -112, 1.5, true], [-118, -108, 1.35, true],
    [-126, -92, 1.4, false], [-128, -72, 1.25, true], [-116, -60, 1.45, false],
    [-96, -54, 1.2, true], [-70, -96, 1.35, false], [-134, -82, 1.5, true],
    [-112, -124, 1.3, false], [-90, -126, 1.4, true], [-68, -70, 1.15, true],
    [-136, -104, 1.35, false], [-102, -46, 1.25, false], [-62, -112, 1.3, true],
    [-142, -64, 1.4, true], [-124, -50, 1.2, false], [-78, -48, 1.15, true],
    [-118, -72, 1.2, false], [-90, -96, 1.15, true], [-114, -96, 1.25, false]
  ].forEach(function (g) {
    if (g[3]) buildOakTree(g[0], g[1], g[2]);
    else buildTree(g[0], g[1], g[2]);
  });
  [[-96, -74, 1.6], [-115, -80, 1.9], [-88, -90, 1.5], [-104, -102, 2.1]].forEach(function (b) {
    buildBoulder(b[0], b[1], b[2]);
  });

  // AREA 3: SCORCHED DESERT (105, 85)
  buildPyramid(115, 95, 18, 13.5);
  registerChunkBuilder(82, 68, function (ctx) {
    const oasisY = getTerrainHeight(82, 68) + 0.12;
    const oasisWater = acquirePooledMesh("circle", "water", false, true);
    oasisWater.rotation.x = -Math.PI / 2;
    oasisWater.position.set(82, oasisY, 68);
    oasisWater.scale.setScalar(7.2);
    ctx.addObj(oasisWater);
  });
  buildPalmTree(75, 65, 1.15);
  buildPalmTree(88, 63, 1.05);
  buildPalmTree(87, 75, 1.2);
  buildPalmTree(76, 73, 0.95);
  buildStoneBlock(94, 95, 1.4, 3.8, 1.4, "sandStone");
  buildStoneBlock(94, 102, 1.4, 2.4, 1.4, "sandStone");
  buildStoneBlock(102, 72, 4.8, 2.2, 1.3, "sandDark");
  buildObelisk(134, 72, 6.6);
  [
    [70, 88, 2.8], [95, 58, 3.2], [122, 64, 2.6], [136, 98, 3.4],
    [104, 118, 2.9], [84, 108, 3.1], [142, 82, 2.7], [66, 56, 2.5]
  ].forEach(function (c) { buildCactus(c[0], c[1], c[2]); });
  [[96, 80, 1.5], [130, 114, 2.0], [72, 98, 1.4]].forEach(function (b) {
    buildBoulder(b[0], b[1], b[2], "sandDark");
  });

  // AREA 4: FORTIFIED CITY (0, -135)
  buildCityGatehouse(0, -104);
  buildCitadelKeep(0, -148);
  buildWatchtower(-36, -104, 12.0);
  buildWatchtower(36, -104, 12.0);
  buildWatchtower(-36, -166, 12.0);
  buildWatchtower(36, -166, 12.0);
  buildStoneBlock(-20.5, -104, 25.0, 6.2, 3.2, "darkStone");
  buildStoneBlock(20.5, -104, 25.0, 6.2, 3.2, "darkStone");
  buildStoneBlock(-36, -135, 3.2, 6.2, 56.0, "darkStone");
  buildStoneBlock(36, -135, 3.2, 6.2, 56.0, "darkStone");
  buildStoneBlock(0, -166, 66.0, 6.5, 3.4, "darkStone");
  // Crenellated battlement merlons & cyclopean footing boulders on Fortified City walls
  [-29, -23, -17, -11, 11, 17, 23, 29].forEach(function (mx) {
    buildStoneBlock(mx, -104, 2.2, 7.6, 2.6, "stone");
  });
  [-28, -20, -12, -4, 4, 12, 20, 28].forEach(function (mx) {
    buildStoneBlock(mx, -166, 2.4, 7.9, 2.8, "stone");
  });
  [-40, 40].forEach(function (bx) {
    [-108, -162].forEach(function (bz) {
      buildBoulder(bx, bz, 2.4, "slate");
    });
  });
  [-12, 12].forEach(function (cx) {
    [-116, -128].forEach(function (cz) {
      buildPillar(cx, cz, 4.8, 0.72);
    });
  });
  buildLanternPost(-6, -110);
  buildLanternPost(6, -110);
  buildLanternPost(-16, -136);
  buildLanternPost(16, -136);

  // AREA 5: FROSTPEAK MOUNTAINS (120, -105)
  buildArchway(120, -105);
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
    buildBoulder(b[0], b[1], b[2], "slate");
  });
}

// ============================================================================
// 6. COLLISION RESOLUTION & SHADOW UPDATE
// ============================================================================
export function resolveEntityCollisions(pos, prevY, velocity, r, h) {
  const nearCols = getNearbyColliders(pos.x, pos.z);

  for (let i = 0; i < nearCols.length; i++) {
    const col = nearCols[i];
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
          const dTop = Math.abs(pos.z - col.minZ);
          const dBot = Math.abs(col.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) pos.x = col.minX - r;
          else if (m === dRight) pos.x = col.maxX + r;
          else if (m === dTop) pos.z = col.minZ - r;
          else pos.z = col.maxZ + r;
        }
      }
    } else if (col.type === "boxCeiling") {
      const insideXZ =
        pos.x + r * 0.7 > col.minX && pos.x - r * 0.7 < col.maxX &&
        pos.z + r * 0.7 > col.minZ && pos.z - r * 0.7 < col.maxZ;
      if (insideXZ && prevY + h <= col.bottomY + 0.15 && pos.y + h > col.bottomY) {
        pos.y = col.bottomY - h;
        velocity.y = 0;
      }
    }
  }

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
      const riderPos = (gameState.isOnElephant && refs.elephantGroup)
        ? refs.elephantGroup.position
        : ((gameState.isOnCamel && refs.camelGroup)
            ? refs.camelGroup.position
            : (gameState.isMounted && refs.horseGroup ? refs.horseGroup.position : refs.playerGroup.position));
      const riderRad = gameState.isOnElephant
        ? CONFIG.elephantRadius
        : (gameState.isOnCamel ? CONFIG.camelRadius : (gameState.isMounted ? CONFIG.horseRadius : CONFIG.playerRadius));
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

  const pPos = (gameState.isOnElephant && refs.elephantGroup)
    ? refs.elephantGroup.position
    : ((gameState.isOnCamel && refs.camelGroup)
        ? refs.camelGroup.position
        : (gameState.isMounted && refs.horseGroup ? refs.horseGroup.position : refs.playerGroup.position));
  const pRad = gameState.isOnElephant
    ? CONFIG.elephantRadius
    : (gameState.isOnCamel ? CONFIG.camelRadius : (gameState.isMounted ? CONFIG.horseRadius : CONFIG.playerRadius));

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
