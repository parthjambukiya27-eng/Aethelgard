// ============================================================================
// PROCEDURAL 5-SECTION DUNGEON FLOORPLAN GENERATOR (/client/js/dungeonGenerator.js)
// Generates randomized connected dungeon layouts scaled by Rank (E -> S):
//   1. Entrance Cave (winding tunnel, 1-2 weak enemies, small pickups, dim lights)
//   2. Branching Tunnels (dead-end loot chests & cracked-wall secret passages)
//   3. Middle Chamber (mini-challenge / traps / puzzle + mid checkpoint crystal)
//   4. Deeper Section (harder enemies, better items, denser traps)
//   5. Boss Room (grand arena, boss fight, reward chest & return exit portal)
// ============================================================================
import { addBoxCollider, addCylinderCollider } from "./world.js";

export const RANK_LAYOUT_CONFIG = {
  E: { tunnelCount: 3, segLen: 26, tunnelW: 8.2, branchCount: 1, secretCount: 1, deeperCount: 1, midW: 20, midL: 18, bossW: 24, bossL: 24, trapCount: 2, pickupCount: 4 },
  D: { tunnelCount: 4, segLen: 28, tunnelW: 8.4, branchCount: 2, secretCount: 1, deeperCount: 1, midW: 22, midL: 20, bossW: 28, bossL: 26, trapCount: 3, pickupCount: 5 },
  C: { tunnelCount: 4, segLen: 32, tunnelW: 8.6, branchCount: 2, secretCount: 1, deeperCount: 2, midW: 24, midL: 22, bossW: 32, bossL: 28, trapCount: 4, pickupCount: 5 },
  B: { tunnelCount: 5, segLen: 34, tunnelW: 8.8, branchCount: 3, secretCount: 1, deeperCount: 2, midW: 26, midL: 24, bossW: 36, bossL: 32, trapCount: 5, pickupCount: 6 },
  A: { tunnelCount: 5, segLen: 38, tunnelW: 9.0, branchCount: 3, secretCount: 2, deeperCount: 2, midW: 28, midL: 26, bossW: 40, bossL: 34, trapCount: 6, pickupCount: 7 },
  S: { tunnelCount: 6, segLen: 40, tunnelW: 9.2, branchCount: 4, secretCount: 2, deeperCount: 3, midW: 30, midL: 28, bossW: 44, bossL: 38, trapCount: 8, pickupCount: 8 }
};

export function makeDungeonRng(seed) {
  let s = (Number(seed) || Date.now()) >>> 0;
  if (s === 0) s = 135792468;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getBiomePalette(type, rankSpec) {
  const accent = (rankSpec && rankSpec.colorHex) || 0x5ef7ea;
  const map = {
    trial: { floor: 0x242832, path: 0x313847, wall: 0x1a1e28, ceil: 0x10131a, trim: 0x56647a, accent: accent, torch: 0xffb84d, crystal: 0x5ef7ea, water: 0x19384a, hemiSky: 0x6ea0b8, hemiGround: 0x181520, hemiInt: 0.18 },
    stone_crypt: { floor: 0x24292b, path: 0x333a3d, wall: 0x1c2023, ceil: 0x101315, trim: 0x2f4538, accent: 0x5ef7b4, torch: 0xffb347, crystal: 0x5ef7b4, water: 0x152d2a, hemiSky: 0x63c7a6, hemiGround: 0x14131c, hemiInt: 0.17 },
    spider_cave: { floor: 0x1e2422, path: 0x2b332e, wall: 0x171b1c, ceil: 0x0e1112, trim: 0x3b483d, accent: 0x52f2a8, torch: 0xffa83c, crystal: 0x62f4b8, water: 0x142622, hemiSky: 0x6fd8b2, hemiGround: 0x121614, hemiInt: 0.16 },
    flooded_temple: { floor: 0x1e3536, path: 0x2d4a4c, wall: 0x182628, ceil: 0x0e181a, trim: 0x706444, accent: 0x45f5e6, torch: 0xffb858, crystal: 0x45f5e6, water: 0x164c58, hemiSky: 0x70d8d8, hemiGround: 0x0f2024, hemiInt: 0.21 },
    fire_forge: { floor: 0x2b2220, path: 0x3c2e28, wall: 0x1f1816, ceil: 0x140d0c, trim: 0x9c642a, accent: 0xff6b28, torch: 0xff7b28, crystal: 0xff9a3c, water: 0x382018, hemiSky: 0xff924a, hemiGround: 0x21100a, hemiInt: 0.22 },
    ice_fortress: { floor: 0x344454, path: 0x455a6e, wall: 0x243240, ceil: 0x16202a, trim: 0x6ea6c4, accent: 0x72f2ff, torch: 0xff9638, crystal: 0x84f5ff, water: 0x24546b, hemiSky: 0x9ce2ff, hemiGround: 0x172634, hemiInt: 0.24 },
    sky_ruins: { floor: 0xd8cfbc, path: 0xe8e0cf, wall: 0x9a8f7a, ceil: 0x6f98c4, trim: 0xd4a448, accent: 0xffe066, torch: 0xffe066, crystal: 0x7eeeff, water: 0x4580a8, hemiSky: 0xeef6ff, hemiGround: 0x6e95bf, hemiInt: 0.62 },
    mirror_maze: { floor: 0x202636, path: 0x303a52, wall: 0x151a26, ceil: 0x0d1018, trim: 0xb8c8e8, accent: 0xc078ff, torch: 0xc078ff, crystal: 0xd29bff, water: 0x1d2b48, hemiSky: 0xb0c8ff, hemiGround: 0x141828, hemiInt: 0.20 },
    shadow_realm: { floor: 0x120f18, path: 0x1b1526, wall: 0x0b0810, ceil: 0x06040a, trim: 0x543878, accent: 0xc05cff, torch: 0xa662ff, crystal: 0xc678ff, water: 0x160f28, hemiSky: 0x523678, hemiGround: 0x07040c, hemiInt: 0.11 },
    boss_tower: { floor: 0x26232e, path: 0x383244, wall: 0x1a1822, ceil: 0x110f17, trim: 0xd9a438, accent: 0xffe066, torch: 0xffe066, crystal: 0x7ce4ff, water: 0x1f283d, hemiSky: 0xffd588, hemiGround: 0x14121a, hemiInt: 0.22 },
    endless_trial: { floor: 0x212730, path: 0x2e3744, wall: 0x161b22, ceil: 0x0f1218, trim: 0x5c8ab0, accent: 0x70d6ff, torch: 0xffb347, crystal: 0x70d6ff, water: 0x1a3040, hemiSky: 0x8ad8ff, hemiGround: 0x12141a, hemiInt: 0.22 }
  };
  return map[type] || map.trial;
}

/**
 * Generates a tileable procedural stone/rock CanvasTexture for dungeon surfaces.
 * Safely returns null in headless Node verification environments.
 */
function createDungeonRockTexture(baseHex, accentHex, mode, seed) {
  if (typeof document === "undefined" || typeof THREE.CanvasTexture !== "function") return null;
  try {
    const canvas = document.createElement("canvas");
    if (!canvas || typeof canvas.getContext !== "function") return null;
    canvas.width = 128;
    canvas.height = 128;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return null;

    const toRgb = function (hex) {
      return { r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255 };
    };
    const bRgb = toRgb(baseHex);
    const aRgb = toRgb(accentHex);
    const texRng = makeDungeonRng(seed ^ (mode === "wall" ? 0x1f3a : 0x7c91));

    ctx2d.fillStyle = "rgb(" + bRgb.r + "," + bRgb.g + "," + bRgb.b + ")";
    ctx2d.fillRect(0, 0, 128, 128);

    // Mottled stone patches & rock grain
    const patchCount = mode === "wall" ? 72 : 56;
    for (let i = 0; i < patchCount; i++) {
      const shade = (texRng() - 0.5) * 44;
      const mixA = texRng() < 0.24 ? 0.28 : 0.08;
      const r = Math.max(0, Math.min(255, Math.round(bRgb.r * (1 - mixA) + aRgb.r * mixA + shade)));
      const g = Math.max(0, Math.min(255, Math.round(bRgb.g * (1 - mixA) + aRgb.g * mixA + shade)));
      const b = Math.max(0, Math.min(255, Math.round(bRgb.b * (1 - mixA) + aRgb.b * mixA + shade)));
      ctx2d.fillStyle = "rgba(" + r + "," + g + "," + b + "," + (0.28 + texRng() * 0.4).toFixed(2) + ")";
      const px = texRng() * 128;
      const py = texRng() * 128;
      const rw = mode === "wall" ? (8 + texRng() * 24) : (6 + texRng() * 18);
      const rh = mode === "wall" ? (5 + texRng() * 14) : (6 + texRng() * 18);
      ctx2d.fillRect(px, py, rw, rh);
    }

    // Subtle stone strata / masonry fracture lines
    ctx2d.strokeStyle = "rgba(6, 8, 12, 0.34)";
    ctx2d.lineWidth = mode === "wall" ? 1.6 : 1.1;
    const crackCount = mode === "wall" ? 14 : 10;
    for (let c = 0; c < crackCount; c++) {
      ctx2d.beginPath();
      let cx = texRng() * 128;
      let cy = texRng() * 128;
      ctx2d.moveTo(cx, cy);
      for (let s = 0; s < 3; s++) {
        cx += (texRng() - 0.5) * 28;
        cy += (texRng() - 0.35) * 18;
        ctx2d.lineTo(cx, cy);
      }
      ctx2d.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    if (typeof THREE.RepeatWrapping !== "undefined") {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    if (tex.repeat && typeof tex.repeat.set === "function") {
      tex.repeat.set(mode === "floor" ? 3 : 2, mode === "floor" ? 3 : 2);
    }
    tex.needsUpdate = true;
    return tex;
  } catch (_) {
    return null;
  }
}

/**
 * Generates an abstract 5-section dungeon floorplan with randomized turns,
 * side branches (chests + cracked-wall secret rooms), middle chamber,
 * deeper gauntlet corridor, and boss room.
 */
export function generateMultiSectionPlan(def, rankSpec, seed) {
  const rng = makeDungeonRng(seed);
  const rank = (rankSpec && rankSpec.rank) || "E";
  const cfg = RANK_LAYOUT_CONFIG[rank] || RANK_LAYOUT_CONFIG.E;
  const type = (def && def.type) || "trial";
  const isCompactTrial = type === "endless_trial";
  const isTower = type === "boss_tower";

  const sections = [];
  const openings = []; // { aIdx, bIdx, axis: 'Z'|'X', coord, min, max }

  function addSection(spec) {
    const s = Object.assign({
      id: "sec_" + sections.length,
      idx: sections.length,
      floorY: 0,
      cx: (spec.x0 + spec.x1) * 0.5,
      cz: (spec.z0 + spec.z1) * 0.5,
      w: spec.x1 - spec.x0,
      l: spec.z1 - spec.z0
    }, spec);
    sections.push(s);
    return s;
  }

  function linkNS(northIdx, southIdx, doorHalfW) {
    const north = sections[northIdx];
    const south = sections[southIdx];
    const overlapMin = Math.max(north.x0, south.x0) + 0.6;
    const overlapMax = Math.min(north.x1, south.x1) - 0.6;
    const midX = (overlapMin + overlapMax) * 0.5;
    const minX = Math.max(overlapMin, midX - doorHalfW);
    const maxX = Math.min(overlapMax, midX + doorHalfW);
    openings.push({ aIdx: northIdx, bIdx: southIdx, axis: "Z", coord: north.z1, min: minX, max: maxX });
  }

  function linkEW(westIdx, eastIdx, doorHalfL) {
    const west = sections[westIdx];
    const east = sections[eastIdx];
    const overlapMin = Math.max(west.z0, east.z0) + 0.6;
    const overlapMax = Math.min(west.z1, east.z1) - 0.6;
    const midZ = (overlapMin + overlapMax) * 0.5;
    const minZ = Math.max(overlapMin, midZ - doorHalfL);
    const maxZ = Math.min(overlapMax, midZ + doorHalfL);
    openings.push({ aIdx: westIdx, bIdx: eastIdx, axis: "X", coord: west.x1, min: minZ, max: maxZ });
  }

  // 1. ENTRANCE VESTIBULE (south-most entry)
  const vestW = 12;
  const vestL = 12;
  const vest = addSection({
    kind: "entrance_vestibule",
    label: "Entrance Cave",
    x0: -vestW * 0.5, x1: vestW * 0.5,
    z0: -vestL * 0.5, z1: vestL * 0.5
  });

  let curIdx = vest.idx;
  let curX = 0;
  let curZ = vest.z0;
  const entranceIds = [];

  if (isCompactTrial) {
    // Quick entry corridor leading straight into the large Endless Trial arena
    const entryCorr = addSection({
      kind: "entrance_tunnel",
      label: "Trial Approach",
      x0: -4.2, x1: 4.2,
      z0: curZ - 18, z1: curZ
    });
    linkNS(entryCorr.idx, curIdx, 3.2);
    entranceIds.push(entryCorr.idx);
    curIdx = entryCorr.idx;
    curZ = entryCorr.z0;
  } else {
    // Winding multi-segment Entrance Cave (~1-2 mins exploring across turns & scouts)
    const segCount = isTower ? 2 : cfg.tunnelCount;
    const segLen = isTower ? 20 : cfg.segLen;
    const tw = cfg.tunnelW;
    const turnPattern = [];
    for (let i = 0; i < segCount; i++) {
      // Alternate winding East/West elbows so path genuinely zig-zags smoothly
      const dir = (i % 2 === 0 ? 1 : -1) * (rng() < 0.5 ? 1 : -1);
      turnPattern.push(dir);
    }

    for (let i = 0; i < segCount; i++) {
      // North-running tunnel segment
      const nSeg = addSection({
        kind: "entrance_tunnel",
        label: "Entrance Cave",
        x0: curX - tw * 0.5, x1: curX + tw * 0.5,
        z0: curZ - segLen, z1: curZ
      });
      linkNS(nSeg.idx, curIdx, tw * 0.38);
      entranceIds.push(nSeg.idx);
      curIdx = nSeg.idx;
      curZ = nSeg.z0;

      // Winding horizontal elbow before next North tunnel (except after last segment)
      if (i < segCount - 1) {
        const elbowW = 14 + Math.round(rng() * 8);
        const dir = (i % 2 === 0 ? 1 : -1) * (rng() < 0.7 ? 1 : -1);
        const xMin = dir > 0 ? curX - tw * 0.5 : curX + tw * 0.5 - elbowW;
        const xMax = xMin + elbowW;
        const elbow = addSection({
          kind: "entrance_tunnel",
          label: "Winding Tunnel",
          x0: xMin, x1: xMax,
          z0: curZ - tw, z1: curZ
        });
        linkNS(elbow.idx, curIdx, tw * 0.36);
        entranceIds.push(elbow.idx);
        curIdx = elbow.idx;
        curX = dir > 0 ? (xMax - tw * 0.5) : (xMin + tw * 0.5);
        curZ = elbow.z0;
      }
    }
  }

  // 2. BRANCHING TUNNELS (Dead-end loot spurs + Secret cracked-wall rooms)
  const branchChests = [];
  const secretRooms = [];
  if (!isCompactTrial) {
    const branchCount = isTower ? 2 : cfg.branchCount;
    for (let b = 0; b < branchCount; b++) {
      const hostIdx = entranceIds[Math.min(entranceIds.length - 1, Math.floor(((b + 0.5) / branchCount) * entranceIds.length))];
      const host = sections[hostIdx];
      // Attach on East or West side of a vertical entrance segment where host.l >= 14
      const attachHost = host.l >= 14 ? host : sections[entranceIds[0]];
      const side = (b % 2 === 0 ? 1 : -1) * (rng() < 0.75 ? 1 : -1);
      const spurLen = 14 + Math.round(rng() * 6);
      const spurW = 7.4;
      const midZ = attachHost.cz + (rng() - 0.5) * Math.max(0, attachHost.l - 12);
      const bx0 = side > 0 ? attachHost.x1 : attachHost.x0 - spurLen;
      const bx1 = side > 0 ? attachHost.x1 + spurLen : attachHost.x0;
      const bz0 = midZ - spurW * 0.5;
      const bz1 = midZ + spurW * 0.5;

      // Avoid intersecting an adjacent horizontal elbow by checking simple bounding boxes
      const overlaps = sections.some(function (existing) {
        return !(bx1 <= existing.x0 - 0.5 || bx0 >= existing.x1 + 0.5 || bz1 <= existing.z0 - 0.5 || bz0 >= existing.z1 + 0.5);
      });
      if (overlaps) continue;

      const isSecret = b < cfg.secretCount;
      const spur = addSection({
        kind: isSecret ? "secret_branch" : "branch_deadend",
        label: isSecret ? "Hidden Tunnel" : "Side Tunnel",
        x0: bx0, x1: bx1, z0: bz0, z1: bz1,
        branchSide: side
      });
      if (side > 0) linkEW(attachHost.idx, spur.idx, 2.8);
      else linkEW(spur.idx, attachHost.idx, 2.8);

      if (isSecret) {
        const wallX = side > 0 ? bx1 - 4.8 : bx0 + 4.8;
        const rewardX = side > 0 ? bx1 - 1.9 : bx0 + 1.9;
        secretRooms.push({
          sectionIdx: spur.idx,
          wallX: wallX,
          wallZ: midZ,
          bw: 1.0,
          bd: spurW - 0.8,
          chestX: rewardX,
          chestZ: midZ,
          side: side
        });
      } else {
        branchChests.push({
          sectionIdx: spur.idx,
          x: side > 0 ? bx1 - 2.4 : bx0 + 2.4,
          z: midZ,
          tier: "branch"
        });
      }
    }
  }

  // 3. MIDDLE AREA (Larger Challenge Chamber + Checkpoint)
  const midW = isCompactTrial ? 18 : cfg.midW;
  const midL = isCompactTrial ? 14 : cfg.midL;
  const midRoom = addSection({
    kind: "middle_chamber",
    label: "Middle Sanctum",
    x0: curX - midW * 0.5, x1: curX + midW * 0.5,
    z0: curZ - midL, z1: curZ
  });
  linkNS(midRoom.idx, curIdx, 3.4);
  curIdx = midRoom.idx;
  curZ = midRoom.z0;

  // 4. DEEPER SECTION (Harder Enemies, More Traps, Better Items)
  const deeperIds = [];
  if (!isCompactTrial) {
    const dCount = isTower ? 1 : cfg.deeperCount;
    const dLen = isTower ? 18 : 24;
    const dw = Math.max(8.4, cfg.tunnelW);
    for (let d = 0; d < dCount; d++) {
      const shiftX = (d % 2 === 0 ? 1 : -1) * (rng() < 0.5 ? 2.5 : -2.5);
      const dSeg = addSection({
        kind: "deeper_corridor",
        label: "Deeper Vault",
        x0: curX + shiftX - dw * 0.5, x1: curX + shiftX + dw * 0.5,
        z0: curZ - dLen, z1: curZ
      });
      linkNS(dSeg.idx, curIdx, 3.2);
      deeperIds.push(dSeg.idx);
      curIdx = dSeg.idx;
      curX += shiftX;
      curZ = dSeg.z0;
    }

    // Add 1 deep treasure alcove off Deeper Section on Rank C+ if space allows
    if (deeperIds.length > 0 && (rank === "C" || rank === "B" || rank === "A" || rank === "S")) {
      const dHost = sections[deeperIds[0]];
      const side = rng() < 0.5 ? 1 : -1;
      const sx0 = side > 0 ? dHost.x1 : dHost.x0 - 12;
      const sx1 = side > 0 ? dHost.x1 + 12 : dHost.x0;
      const sz0 = dHost.cz - 3.6;
      const sz1 = dHost.cz + 3.6;
      const overlaps = sections.some(function (ex) {
        return !(sx1 <= ex.x0 - 0.5 || sx0 >= ex.x1 + 0.5 || sz1 <= ex.z0 - 0.5 || sz0 >= ex.z1 + 0.5);
      });
      if (!overlaps) {
        const dSpur = addSection({
          kind: "deeper_alcove",
          label: "Deep Reliquary",
          x0: sx0, x1: sx1, z0: sz0, z1: sz1
        });
        if (side > 0) linkEW(dHost.idx, dSpur.idx, 2.6);
        else linkEW(dSpur.idx, dHost.idx, 2.6);
        branchChests.push({
          sectionIdx: dSpur.idx,
          x: side > 0 ? sx1 - 2.3 : sx0 + 2.3,
          z: dHost.cz,
          tier: "deep"
        });
      }
    }
  }

  // 5. BOSS ROOM (Grand Arena + Boss Reward Chest + Return Portal)
  const bossW = isCompactTrial ? Math.max(36, cfg.bossW) : cfg.bossW;
  const bossL = isCompactTrial ? Math.max(34, cfg.bossL) : cfg.bossL;
  const bossRoom = addSection({
    kind: "boss_room",
    label: isCompactTrial ? "Endless Trial Arena" : "Boss Sanctum",
    x0: curX - bossW * 0.5, x1: curX + bossW * 0.5,
    z0: curZ - bossL, z1: curZ
  });
  linkNS(bossRoom.idx, curIdx, 4.2);

  // Compute exact open wall intervals per section
  sections.forEach(function (s) {
    s.openN = [];
    s.openS = [];
    s.openW = [];
    s.openE = [];
  });
  openings.forEach(function (op) {
    if (op.axis === "Z") {
      // aIdx is North of bIdx (a.z1 == b.z0)
      sections[op.aIdx].openS.push([op.min, op.max]);
      sections[op.bIdx].openN.push([op.min, op.max]);
    } else {
      // aIdx is West of bIdx (a.x1 == b.x0)
      sections[op.aIdx].openE.push([op.min, op.max]);
      sections[op.bIdx].openW.push([op.min, op.max]);
    }
  });

  // Compute total path distance for display/timing
  let totalPathMeters = 0;
  sections.forEach(function (s) {
    totalPathMeters += Math.max(s.w, s.l);
  });

  return {
    seed: seed,
    rank: rank,
    cfg: cfg,
    palette: getBiomePalette(type, rankSpec),
    sections: sections,
    openings: openings,
    vestibule: vest,
    entranceIndices: entranceIds,
    middleRoom: midRoom,
    deeperIndices: deeperIds,
    bossRoom: bossRoom,
    branchChests: branchChests,
    secretRooms: secretRooms,
    spawnPos: { x: vest.cx, y: 0, z: vest.cz + 1.5 },
    entranceSavePos: { x: vest.cx - 3.6, z: vest.cz + 1.8 },
    entranceExitPos: { x: vest.cx, z: vest.z1 - 1.6 },
    checkpointPos: { x: midRoom.x0 + 2.8, z: midRoom.z1 - 2.4 },
    bossPos: { x: bossRoom.cx, z: bossRoom.cz - 2.0 },
    bossRewardChestPos: { x: bossRoom.cx - 3.2, z: bossRoom.z0 + 4.4 },
    bossExitPos: { x: bossRoom.cx, z: bossRoom.z0 + 2.4 },
    totalPathMeters: Math.round(totalPathMeters)
  };
}

function subtractIntervals(minVal, maxVal, gaps) {
  if (!gaps || gaps.length === 0) return [[minVal, maxVal]];
  const sorted = gaps.slice().sort(function (a, b) { return a[0] - b[0]; });
  const out = [];
  let cursor = minVal;
  for (let i = 0; i < sorted.length; i++) {
    const gs = Math.max(minVal, sorted[i][0]);
    const ge = Math.min(maxVal, sorted[i][1]);
    if (gs > cursor + 0.25) out.push([cursor, gs]);
    if (ge > cursor) cursor = ge;
  }
  if (maxVal > cursor + 0.25) out.push([cursor, maxVal]);
  return out;
}

/**
 * Builds Three.js floor, ceiling, walls (with doorway cutouts), torches,
 * pillars, entrance items (herbs, coins, torch, weapon), dead-end chests,
 * secret cracked walls, middle checkpoint, and boss reward chest + exit arch.
 */
export function buildMultiSectionGeometry(plan, def, rankSpec, ctx) {
  const mapGroup = new THREE.Group();
  const pal = plan.palette;
  const wallH = 7.6;
  const wallThick = 1.1;

  const floorTex = createDungeonRockTexture(pal.floor, pal.path, "floor", plan.seed);
  const wallTex = createDungeonRockTexture(pal.wall, pal.trim, "wall", plan.seed + 17);
  const ceilTex = createDungeonRockTexture(pal.ceil, pal.wall, "ceil", plan.seed + 31);

  const floorMat = new THREE.MeshLambertMaterial(Object.assign({ color: floorTex ? 0xffffff : pal.floor }, floorTex ? { map: floorTex } : {}));
  const pathMat = new THREE.MeshLambertMaterial({ color: pal.path });
  const wallMat = new THREE.MeshLambertMaterial(Object.assign({ color: wallTex ? 0xffffff : pal.wall }, wallTex ? { map: wallTex } : {}));
  const cragMat = new THREE.MeshLambertMaterial({ color: pal.wall });
  const ceilMat = new THREE.MeshLambertMaterial(Object.assign({ color: ceilTex ? 0xffffff : pal.ceil }, ceilTex ? { map: ceilTex } : {}));
  const trimMat = new THREE.MeshLambertMaterial({ color: pal.trim });
  const torchFlameMat = new THREE.MeshBasicMaterial({ color: pal.torch });
  const torchCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff2c2 });
  const crystalGlowMat = new THREE.MeshBasicMaterial({ color: pal.crystal || pal.accent });
  const crystalBaseMat = new THREE.MeshLambertMaterial({ color: pal.wall });
  const puddleMat = new THREE.MeshStandardMaterial({
    color: pal.water || 0x163846,
    roughness: 0.08,
    metalness: 0.72,
    transparent: true,
    opacity: 0.72
  });
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xd9d0bd });
  const cartWoodMat = new THREE.MeshLambertMaterial({ color: 0x5c3c24 });
  const cartIronMat = new THREE.MeshLambertMaterial({ color: 0x464f59 });
  const cobwebMat = new THREE.MeshBasicMaterial({
    color: 0xd4dcd6,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide
  });

  const wallSections = [];
  const sectionChunks = [];
  const lightSources = [];
  const torchFlames = [];
  const glowCrystals = [];
  const floorPickups = [];
  const chests = [];
  const traps = [];
  const rng = makeDungeonRng(plan.seed ^ 0x55aa55);

  function setScale(obj, sx, sy, sz) {
    if (!obj || !obj.scale) return;
    if (typeof obj.scale.set === "function") obj.scale.set(sx, sy, sz);
    else { obj.scale.x = sx; obj.scale.y = sy; obj.scale.z = sz; }
  }

  function addWallSegment(parent, wx, wz, bw, bd) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, wallH, bd), wallMat);
    mesh.position.set(wx, wallH * 0.5, wz);
    mesh.receiveShadow = true;
    parent.add(mesh);
    addBoxCollider(wx, wz, bw, bd, 0, wallH, { isDungeonCollider: true });
    wallSections.push({ x: wx, z: wz, bw: bw, bd: bd });

    // Break up long flat stone walls with embedded rock ledges & jagged buttresses
    const isHorizontal = bw > bd;
    const span = isHorizontal ? bw : bd;
    if (span >= 7.5 && typeof THREE.DodecahedronGeometry === "function") {
      const cragCount = Math.min(3, Math.floor(span / 8));
      for (let c = 0; c < cragCount; c++) {
        const t = ((c + 0.5) / cragCount) - 0.5;
        const jitter = (rng() - 0.5) * 1.4;
        const cx = isHorizontal ? wx + t * (span - 3.0) + jitter : wx + (rng() < 0.5 ? -0.35 : 0.35);
        const cz = isHorizontal ? wz + (rng() < 0.5 ? -0.35 : 0.35) : wz + t * (span - 3.0) + jitter;
        const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85 + rng() * 0.55, 0), cragMat);
        setScale(crag, isHorizontal ? 1.5 : 0.72, 2.4 + rng() * 1.8, isHorizontal ? 0.72 : 1.5);
        crag.position.set(cx, 1.3 + rng() * 2.2, cz);
        crag.rotation.y = rng() * Math.PI;
        parent.add(crag);
      }
    }
  }

  function addTorchSconce(parent, sectionIdx, tx, tz) {
    const sconce = new THREE.Group();
    sconce.position.set(tx, 0, tz);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.24), trimMat);
    bracket.position.y = 2.32;
    sconce.add(bracket);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.2, 6), cartIronMat);
    bowl.position.y = 2.62;
    sconce.add(bowl);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), torchFlameMat);
    setScale(flame, 0.9, 1.45, 0.9);
    flame.position.y = 2.88;
    sconce.add(flame);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), torchCoreMat);
    core.position.y = 2.84;
    sconce.add(core);
    parent.add(sconce);
    torchFlames.push({ flame: flame, core: core, sectionIdx: sectionIdx, phase: rng() * Math.PI * 2 });
    lightSources.push({
      x: tx,
      y: 2.95,
      z: tz,
      color: pal.torch,
      baseIntensity: 1.55,
      distance: 23,
      sectionIdx: sectionIdx,
      kind: "torch"
    });
  }

  function addStalactite(parent, sx, sz, lengthScale) {
    const h = (1.35 + rng() * 1.45) * (lengthScale || 1);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26 + rng() * 0.24, h, 6), cragMat);
    cone.rotation.x = Math.PI;
    cone.position.set(sx, wallH - h * 0.5 + 0.05, sz);
    parent.add(cone);
  }

  function addGlowingCrystalCluster(parent, sectionIdx, cx, cz) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const BaseGeo = typeof THREE.DodecahedronGeometry === "function" ? THREE.DodecahedronGeometry : THREE.BoxGeometry;
    const baseRock = new THREE.Mesh(
      BaseGeo === THREE.BoxGeometry ? new THREE.BoxGeometry(0.95, 0.45, 0.95) : new BaseGeo(0.52, 0),
      crystalBaseMat
    );
    if (BaseGeo !== THREE.BoxGeometry) setScale(baseRock, 1.2, 0.55, 1.2);
    baseRock.position.y = 0.2;
    grp.add(baseRock);
    for (let k = 0; k < 3; k++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + k * 0.04, 0), crystalGlowMat);
      setScale(shard, 0.68, 2.2 - k * 0.35, 0.68);
      shard.position.set((k - 1) * 0.22, 0.68 + (k === 1 ? 0.2 : 0), (k % 2 === 0 ? 0.12 : -0.14));
      shard.rotation.z = (k - 1) * 0.32;
      shard.rotation.x = (rng() - 0.5) * 0.28;
      grp.add(shard);
    }
    parent.add(grp);
    glowCrystals.push({ group: grp, sectionIdx: sectionIdx, phase: rng() * Math.PI * 2 });
    lightSources.push({
      x: cx,
      y: 1.35,
      z: cz,
      color: pal.crystal || pal.accent,
      baseIntensity: 1.3,
      distance: 20,
      sectionIdx: sectionIdx,
      kind: "crystal"
    });
  }

  function addFloorPuddle(parent, px, pz, radius) {
    const pDisc = new THREE.Mesh(new THREE.CircleGeometry(radius, 14), puddleMat);
    pDisc.rotation.x = -Math.PI / 2;
    pDisc.position.set(px, 0.024, pz);
    parent.add(pDisc);
    const ripple = new THREE.Mesh(new THREE.RingGeometry(radius * 0.42, radius * 0.52, 12), puddleMat);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(px, 0.028, pz);
    parent.add(ripple);
  }

  function addBonePile(parent, bx, bz) {
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);
    grp.rotation.y = rng() * Math.PI * 2;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), boneMat);
    setScale(skull, 0.95, 0.85, 1.1);
    skull.position.set(0.18, 0.18, 0.1);
    grp.add(skull);
    for (let b = 0; b < 3; b++) {
      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.72, 6), boneMat);
      bone.rotation.z = Math.PI / 2;
      bone.rotation.y = (b - 1) * 0.75 + rng() * 0.4;
      bone.position.set((rng() - 0.5) * 0.45, 0.05 + b * 0.015, (rng() - 0.5) * 0.45);
      grp.add(bone);
    }
    parent.add(grp);
  }

  function addBrokenCart(parent, cx, cz, rotY) {
    const cart = new THREE.Group();
    cart.position.set(cx, 0, cz);
    cart.rotation.y = rotY;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.15), cartWoodMat);
    bed.position.set(0, 0.48, 0);
    bed.rotation.z = 0.24;
    cart.add(bed);
    [-0.52, 0.52].forEach(function (rz) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.36, 0.1), cartWoodMat);
      rail.position.set(0, 0.68, rz);
      rail.rotation.z = 0.24;
      cart.add(rail);
    });
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.55, 6), cartIronMat);
    axle.rotation.x = Math.PI / 2;
    axle.rotation.z = 0.18;
    axle.position.set(0.15, 0.34, 0);
    cart.add(axle);
    const wheelIntact = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 6, 12), cartWoodMat);
    wheelIntact.position.set(0.2, 0.38, 0.74);
    cart.add(wheelIntact);
    const wheelBroken = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 6, 10), cartWoodMat);
    wheelBroken.rotation.x = Math.PI / 2 - 0.18;
    wheelBroken.position.set(-0.65, 0.1, -0.82);
    cart.add(wheelBroken);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.22), cartWoodMat);
    plank.position.set(-0.75, 0.06, 0.55);
    plank.rotation.y = 0.55;
    cart.add(plank);
    parent.add(cart);
  }

  function addCornerCobweb(parent, wx, wy, wz, rotY, size) {
    const web = new THREE.Group();
    web.position.set(wx, wy, wz);
    web.rotation.y = rotY;
    const s = size || 1.5;
    for (let i = 0; i < 4; i++) {
      const ang = (i / 3) * (Math.PI * 0.48);
      const strand = new THREE.Mesh(new THREE.BoxGeometry(s, 0.03, 0.03), cobwebMat);
      strand.position.set(Math.cos(ang) * s * 0.45, -Math.sin(ang) * s * 0.4, 0);
      strand.rotation.z = -ang;
      web.add(strand);
    }
    const arc1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, s * 0.72, 0.03), cobwebMat);
    arc1.position.set(s * 0.46, -s * 0.46, 0);
    arc1.rotation.z = Math.PI * 0.25;
    web.add(arc1);
    parent.add(web);
  }

  function buildChestObj(x, z, colorHex) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x4b2f1d });
    const lidMat = new THREE.MeshLambertMaterial({ color: colorHex || 0xffd54f });
    const gemMat = new THREE.MeshBasicMaterial({ color: colorHex || 0xffd54f });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.68, 0.9), woodMat);
    base.position.y = 0.34;
    grp.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 0.96), lidMat);
    lid.position.y = 0.79;
    grp.add(lid);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), gemMat);
    gem.position.y = 1.38;
    grp.add(gem);
    mapGroup.add(grp);
    return { group: grp, gem: gem };
  }

  function addPickupItem(kind, x, z, label, colorHex) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const geo = kind === "coin"
      ? new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10)
      : (kind === "torch"
        ? new THREE.ConeGeometry(0.18, 0.65, 6)
        : (kind === "weapon" ? new THREE.BoxGeometry(0.16, 0.9, 0.16) : new THREE.OctahedronGeometry(0.26, 0)));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.72;
    grp.add(mesh);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.45, 14),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    grp.add(ring);
    mapGroup.add(grp);
    floorPickups.push({ kind: kind, x: x, z: z, label: label, mesh: grp, spinMesh: mesh, collected: false });
  }

  const isSky = def && def.type === "sky_ruins";
  const isCrypt = def && def.type === "stone_crypt";
  plan.sections.forEach(function (sec, idx) {
    const secGroup = new THREE.Group();
    mapGroup.add(secGroup);
    sectionChunks.push({
      idx: idx,
      kind: sec.kind,
      group: secGroup,
      cx: sec.cx,
      cz: sec.cz,
      halfSpan: Math.max(sec.w, sec.l) * 0.5 + 4
    });

    // Floor slab + subtle center path strip
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(sec.w, sec.l), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(sec.cx, 0, sec.cz);
    floor.receiveShadow = true;
    secGroup.add(floor);

    if (sec.kind === "entrance_tunnel" || sec.kind === "deeper_corridor") {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3.4, sec.w * 0.45), 0.05, sec.l - 0.8), pathMat);
      strip.position.set(sec.cx, 0.025, sec.cz);
      secGroup.add(strip);
    }

    // Ceiling (omit open sky above Sky Ruins boss/middle)
    const hasRoof = !isSky || sec.kind === "entrance_tunnel";
    if (hasRoof) {
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(sec.w + 1.2, sec.l + 1.2), ceilMat);
      roof.rotation.x = Math.PI / 2;
      roof.position.set(sec.cx, wallH, sec.cz);
      secGroup.add(roof);
    }

    // Carve North, South, West, East perimeter walls with doorway openings
    subtractIntervals(sec.x0, sec.x1, sec.openN).forEach(function (seg) {
      addWallSegment(secGroup, (seg[0] + seg[1]) * 0.5, sec.z0 - wallThick * 0.5, seg[1] - seg[0], wallThick);
    });
    subtractIntervals(sec.x0, sec.x1, sec.openS).forEach(function (seg) {
      addWallSegment(secGroup, (seg[0] + seg[1]) * 0.5, sec.z1 + wallThick * 0.5, seg[1] - seg[0], wallThick);
    });
    subtractIntervals(sec.z0, sec.z1, sec.openW).forEach(function (seg) {
      addWallSegment(secGroup, sec.x0 - wallThick * 0.5, (seg[0] + seg[1]) * 0.5, wallThick, seg[1] - seg[0]);
    });
    subtractIntervals(sec.z0, sec.z1, sec.openE).forEach(function (seg) {
      addWallSegment(secGroup, sec.x1 + wallThick * 0.5, (seg[0] + seg[1]) * 0.5, wallThick, seg[1] - seg[0]);
    });

    // Decorative cave/dungeon pillars inside larger chambers (Middle & Boss rooms)
    if (sec.kind === "middle_chamber" || sec.kind === "boss_room") {
      const pxOff = sec.w * 0.34;
      const pzOff = sec.l * 0.28;
      [[-pxOff, -pzOff], [pxOff, -pzOff], [-pxOff, pzOff], [pxOff, pzOff]].forEach(function (off, pIdx) {
        const px = sec.cx + off[0];
        const pz = sec.cz + off[1];
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, wallH, 10), trimMat);
        pil.position.set(px, wallH * 0.5, pz);
        secGroup.add(pil);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.28, 10), torchFlameMat);
        band.position.set(px, 2.25, pz);
        secGroup.add(band);
        addCylinderCollider(px, pz, 0.82, 0, wallH, { isDungeonCollider: true });
        if (pIdx % 2 === 0) {
          addTorchSconce(secGroup, idx, px + (off[0] < 0 ? 0.88 : -0.88), pz);
        }
      });
    } else {
      // Spaced wall torches along tunnels & alcoves
      const wallInset = 0.65;
      if (sec.l >= sec.w) {
        addTorchSconce(secGroup, idx, sec.x1 - wallInset, sec.cz + sec.l * 0.2);
        if (sec.l >= 22) addTorchSconce(secGroup, idx, sec.x0 + wallInset, sec.cz - sec.l * 0.22);
      } else {
        addTorchSconce(secGroup, idx, sec.cx - sec.w * 0.2, sec.z0 + wallInset);
        if (sec.w >= 14) addTorchSconce(secGroup, idx, sec.cx + sec.w * 0.2, sec.z1 - wallInset);
      }
    }

    // Stalactites hanging from tunnel/chamber ceilings + Puddles beneath damp areas
    if (hasRoof) {
      const stalCount = (sec.kind === "middle_chamber" || sec.kind === "boss_room") ? 6 : (sec.l > 16 || sec.w > 14 ? 4 : 2);
      for (let st = 0; st < stalCount; st++) {
        const sx = sec.cx + (rng() - 0.5) * Math.max(2, sec.w - 2.6);
        const sz = sec.cz + (rng() - 0.5) * Math.max(2, sec.l - 2.6);
        addStalactite(secGroup, sx, sz, (sec.kind === "boss_room") ? 1.25 : 1.0);
        if (st === 0 && rng() < 0.78) {
          addFloorPuddle(secGroup, sx, sz, 1.05 + rng() * 0.75);
        }
      }
    }

    // Glowing Crystal Clusters along tunnel corners & chamber flanks
    if (idx % 2 === 0 || sec.kind === "middle_chamber" || sec.kind === "boss_room" || sec.kind === "secret_branch") {
      const cSide = idx % 2 === 0 ? -1 : 1;
      addGlowingCrystalCluster(
        secGroup,
        idx,
        sec.cx + cSide * Math.max(1.8, sec.w * 0.36),
        sec.cz + (rng() - 0.5) * Math.max(2, sec.l * 0.35)
      );
      if (sec.kind === "middle_chamber" || sec.kind === "boss_room") {
        addGlowingCrystalCluster(
          secGroup,
          idx,
          sec.cx - cSide * Math.max(2.2, sec.w * 0.38),
          sec.cz - Math.max(2.0, sec.l * 0.25)
        );
      }
    }

    // Bone Piles tucked cleanly along tunnel/crypt margins
    if (isCrypt || idx % 2 === 1 || sec.kind === "deeper_corridor" || sec.kind === "branch_deadend") {
      const bSide = rng() < 0.5 ? -1 : 1;
      addBonePile(secGroup, sec.cx + bSide * Math.max(1.5, sec.w * 0.34), sec.cz + (rng() - 0.5) * Math.max(1.5, sec.l * 0.4));
    }

    // Broken Wooden Carts near wall flanks in wider sections / bends / middle sanctum
    if (sec.kind === "entrance_vestibule" || sec.kind === "middle_chamber" || (sec.kind === "entrance_tunnel" && idx === 2)) {
      const side = idx % 2 === 0 ? 1 : -1;
      addBrokenCart(secGroup, sec.cx + side * Math.max(2.1, sec.w * 0.32), sec.cz - 1.4, side * 0.45);
    }

    // Overhead Corner Cobwebs (purely visual ceiling silk, distinct from Spider Cave floor webs)
    if (hasRoof) {
      addCornerCobweb(secGroup, sec.x0 + 0.35, wallH - 0.25, sec.z0 + 0.35, 0.78, 1.65);
      if (sec.l >= 14) {
        addCornerCobweb(secGroup, sec.x1 - 0.35, wallH - 0.25, sec.z1 - 0.35, -2.35, 1.55);
      }
    }
  });

  // Entrance small pickups: Herbs, Coins, Explorer's Torch, Common Weapon
  const eList = plan.entranceIndices;
  if (eList.length > 0) {
    const s0 = plan.sections[eList[0]];
    const sLast = plan.sections[eList[eList.length - 1]];
    addPickupItem("torch", s0.cx + 1.8, s0.cz + s0.l * 0.15, "Cave Torch (+Light)", 0xffb347);
    addPickupItem("herb", s0.cx - 1.6, s0.cz - s0.l * 0.18, "Cave Healing Herb (+25 HP)", 0x6dff9c);
    addPickupItem("coin", sLast.cx + 1.5, sLast.cz + 2.0, "Ancient Coins (+30 Gold)", 0xffe066);
    addPickupItem("weapon", sLast.cx - 1.7, sLast.cz - 2.0, "Common Iron Blade (+15% Sharpness)", 0xa8d4ff);
  }
  // Extra pickups in Deeper section (Better items: Aether Core + Healing Herb + Coins)
  if (plan.deeperIndices.length > 0) {
    const dSec = plan.sections[plan.deeperIndices[plan.deeperIndices.length - 1]];
    addPickupItem("core_shard", dSec.cx + 1.8, dSec.cz, "Deep Guardian Shard (+1 Ore & +40 Mana)", 0x62e6ff);
    addPickupItem("herb", dSec.cx - 1.8, dSec.cz + 3.5, "Deep Vitality Moss (+35 HP)", 0x6dff9c);
  }

  // Branch Dead-End Chests + Deeper Reliquary Chests
  plan.branchChests.forEach(function (bc, i) {
    const ch = buildChestObj(bc.x, bc.z, bc.tier === "deep" ? 0x62f4ff : 0xffd54f);
    chests.push({
      id: "branch_chest_" + i,
      tier: bc.tier,
      x: bc.x,
      z: bc.z,
      mesh: ch.group,
      gem: ch.gem,
      opened: false,
      unlocked: true
    });
  });

  // Boss Room Reward Chest (unlocks once Boss / Dungeon foes are defeated!)
  const bossCh = buildChestObj(plan.bossRewardChestPos.x, plan.bossRewardChestPos.z, 0xffe46b);
  bossCh.group.visible = false;
  chests.push({
    id: "boss_reward_chest",
    tier: "boss",
    x: plan.bossRewardChestPos.x,
    z: plan.bossRewardChestPos.z,
    mesh: bossCh.group,
    gem: bossCh.gem,
    opened: false,
    unlocked: false
  });

  // Deeper Section Floor Spike Traps
  const spikeMat = new THREE.MeshLambertMaterial({ color: 0xaab4c2 });
  function addSpikeTrap(tx, tz, idx) {
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x3b3234, emissive: 0x000000 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 2.6), plateMat);
    plate.position.set(tx, 0.06, tz);
    mapGroup.add(plate);
    const spikesGroup = new THREE.Group();
    spikesGroup.position.set(tx, -0.55, tz);
    [-0.65, 0.65].forEach(function (sx) {
      [-0.65, 0.65].forEach(function (sz) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.0, 6), spikeMat);
        cone.position.set(sx, 0.5, sz);
        spikesGroup.add(cone);
      });
    });
    mapGroup.add(spikesGroup);
    traps.push({ x: tx, z: tz, plateMat: plateMat, spikesGroup: spikesGroup, timer: idx * 0.75, hitCooldown: 0 });
  }
  plan.deeperIndices.forEach(function (dIdx, i) {
    const sec = plan.sections[dIdx];
    addSpikeTrap(sec.cx + (rng() - 0.5) * 2.2, sec.cz + 3.2, i * 2);
    addSpikeTrap(sec.cx + (rng() - 0.5) * 2.2, sec.cz - 3.6, i * 2 + 1);
  });

  // Very dim atmospheric hemisphere fill + Pooled dynamic PointLights for torches & glowing crystals
  const hemi = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiInt);
  mapGroup.add(hemi);
  const lightPool = [];
  if (typeof THREE.PointLight === "function") {
    for (let l = 0; l < 5; l++) {
      const pLight = new THREE.PointLight(pal.torch, 0, 22);
      pLight.position.set(plan.vestibule.cx, 3.0, plan.vestibule.cz);
      mapGroup.add(pLight);
      lightPool.push(pLight);
    }
  }

  // Entrance Save Obelisk + Middle Chamber Checkpoint Obelisk (emit subtle glow too!)
  const saveObs = ctx.buildSaveObeliskMesh(plan.entranceSavePos.x, 0, plan.entranceSavePos.z, 0x5ef7ea);
  mapGroup.add(saveObs.group);
  addCylinderCollider(plan.entranceSavePos.x, plan.entranceSavePos.z, 0.62, 0, 2.6, { isDungeonCollider: true });
  lightSources.push({
    x: plan.entranceSavePos.x,
    y: 2.2,
    z: plan.entranceSavePos.z,
    color: 0x5ef7ea,
    baseIntensity: 1.25,
    distance: 20,
    sectionIdx: 0,
    kind: "crystal"
  });

  const midObs = ctx.buildSaveObeliskMesh(plan.checkpointPos.x, 0, plan.checkpointPos.z, 0xffe066);
  mapGroup.add(midObs.group);
  addCylinderCollider(plan.checkpointPos.x, plan.checkpointPos.z, 0.62, 0, 2.6, { isDungeonCollider: true });
  lightSources.push({
    x: plan.checkpointPos.x,
    y: 2.2,
    z: plan.checkpointPos.z,
    color: 0xffe066,
    baseIntensity: 1.25,
    distance: 20,
    sectionIdx: plan.middleRoom.idx,
    kind: "crystal"
  });

  // Return Exit Portal at Entrance + Boss Room Return Portal (unlocks after boss/clear)
  const exitArch = ctx.buildPortalArchway(0x66e6ff);
  exitArch.group.position.set(plan.entranceExitPos.x, 0, plan.entranceExitPos.z);
  mapGroup.add(exitArch.group);
  lightSources.push({
    x: plan.entranceExitPos.x,
    y: 2.4,
    z: plan.entranceExitPos.z,
    color: 0x66e6ff,
    baseIntensity: 1.05,
    distance: 18,
    sectionIdx: 0,
    kind: "crystal"
  });

  const bossExitArch = ctx.buildPortalArchway(pal.accent);
  bossExitArch.group.position.set(plan.bossExitPos.x, 0, plan.bossExitPos.z);
  bossExitArch.group.visible = def && def.type !== "boss_tower";
  mapGroup.add(bossExitArch.group);
  lightSources.push({
    x: plan.bossExitPos.x,
    y: 2.4,
    z: plan.bossExitPos.z,
    color: pal.accent,
    baseIntensity: 1.35,
    distance: 26,
    sectionIdx: plan.bossRoom.idx,
    kind: "crystal"
  });

  return {
    mapGroup: mapGroup,
    wallSections: wallSections,
    sectionChunks: sectionChunks,
    lightSources: lightSources,
    lightPool: lightPool,
    torchFlames: torchFlames,
    glowCrystals: glowCrystals,
    exitArch: exitArch,
    exitPos: plan.entranceExitPos,
    bossExitArch: bossExitArch,
    bossExitPos: plan.bossExitPos,
    saveCrystal: saveObs.crystal,
    savePos: plan.entranceSavePos,
    checkpointCrystal: midObs.crystal,
    checkpointPos: plan.checkpointPos,
    spawnPos: plan.spawnPos,
    floorPickups: floorPickups,
    dungeonChests: chests,
    cryptTraps: traps
  };
}

/**
 * Returns distributed spawn coordinates across the 5 dungeon sections:
 *  - entrance (1-2 weak scouts)
 *  - branches (0-2 alcove guards)
 *  - middle (2-3 challenge guards)
 *  - deeper (1-4 tougher enemies)
 *  - boss (Boss + optional escorts)
 */
export function buildDistributedSpawnSlots(plan, rankSpec) {
  const rank = (rankSpec && rankSpec.rank) || "E";
  const slots = {
    entrance: [],
    branches: [],
    middle: [],
    deeper: [],
    boss: null,
    bossEscorts: []
  };

  // Entrance Cave: 1-2 weak scouts along the winding segments
  const eCount = rank === "E" ? 1 : 2;
  for (let i = 0; i < eCount && plan.entranceIndices.length > 0; i++) {
    const sIdx = plan.entranceIndices[Math.min(plan.entranceIndices.length - 1, i === 0 ? 0 : plan.entranceIndices.length - 1)];
    const sec = plan.sections[sIdx];
    const p1 = [sec.cx - 1.5, sec.cz + Math.min(4, sec.l * 0.2)];
    const p2 = [sec.cx + 1.5, sec.cz - Math.min(4, sec.l * 0.2)];
    slots.entrance.push({ patrol: [p1, p2], hpScale: 0.65, dmgScale: 0.72 });
  }

  // Branch Tunnels: guard near dead-end chests (skipped on Rank E)
  if (rank !== "E") {
    plan.branchChests.slice(0, rank === "S" ? 2 : 1).forEach(function (bc) {
      const sec = plan.sections[bc.sectionIdx];
      slots.branches.push({
        patrol: [[sec.cx, sec.cz], [sec.cx + (bc.x > sec.cx ? -2.5 : 2.5), sec.cz]],
        hpScale: 0.9,
        dmgScale: 0.9
      });
    });
  }

  // Middle Chamber: 2-3 guards
  const mid = plan.middleRoom;
  const midCount = (rank === "E" || rank === "D") ? 2 : 3;
  for (let m = 0; m < midCount; m++) {
    const ox = (m - (midCount - 1) * 0.5) * 4.2;
    slots.middle.push({
      patrol: [[mid.cx + ox, mid.cz + 1.5], [mid.cx - ox, mid.cz - 2.0]],
      hpScale: 1.0,
      dmgScale: 1.0
    });
  }

  // Deeper Section: 1-4 tougher foes
  const deepCount = rank === "E" ? 1 : (rank === "D" ? 2 : (rank === "A" || rank === "S" ? 4 : 3));
  for (let d = 0; d < deepCount && plan.deeperIndices.length > 0; d++) {
    const sec = plan.sections[plan.deeperIndices[d % plan.deeperIndices.length]];
    const zOff = (d % 2 === 0 ? 1 : -1) * Math.min(4.5, sec.l * 0.22);
    slots.deeper.push({
      patrol: [[sec.cx - 2.0, sec.cz + zOff], [sec.cx + 2.0, sec.cz + zOff]],
      hpScale: 1.22,
      dmgScale: 1.15
    });
  }

  // Boss Room: Boss + escorts scaled by rank
  const bossR = plan.bossRoom;
  slots.boss = {
    patrol: [[bossR.cx, bossR.cz - 2.0], [bossR.cx - 4.0, bossR.cz + 3.0], [bossR.cx + 4.0, bossR.cz + 3.0]],
    hpScale: 1.0,
    dmgScale: 1.0
  };
  const escortCount = (rank === "E" || rank === "D") ? 0 : (rank === "C" || rank === "B" ? 1 : 2);
  for (let b = 0; b < escortCount; b++) {
    const sx = (b === 0 ? -1 : 1) * 5.8;
    slots.bossEscorts.push({
      patrol: [[bossR.cx + sx, bossR.cz + 4.0], [bossR.cx + sx * 0.5, bossR.cz + 1.5]],
      hpScale: 1.05,
      dmgScale: 1.05
    });
  }

  return slots;
}

