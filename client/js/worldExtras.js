// ============================================================================
// EXPANDED WORLD FEATURES (/client/js/worldExtras.js)
// River Bridges, Frontier Towns, Caves, Temples, Ruins, Waystones & Wilderness.
// All built using pooled meshes/groups & shared geometries/materials.
// ============================================================================
import { CONFIG, FAST_TRAVEL_WAYSTONES, WORLD_REGIONS, WORLD_ROADS } from "./config.js";
import { refs } from "./state.js";
import {
  getTerrainHeight,
  getRiverInfo,
  getRoadDistance,
  getRegionWeights,
  acquirePooledMesh,
  acquirePooledGroup,
  registerChunkBuilder,
  setWildernessChunkBuilder,
  WorldBuilders
} from "./world.js";

function seededHash(a, b, idx) {
  let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(idx, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function buildBridge(x, z, yaw, length, width) {
  registerChunkBuilder(x, z, function (ctx) {
    const rInfo = getRiverInfo(x, z);
    const deckY = Math.max(getTerrainHeight(x, z), (rInfo.waterY > -50 ? rInfo.waterY + 0.72 : getTerrainHeight(x, z) + 0.5));
    const g = acquirePooledGroup();
    g.position.set(x, deckY, z);
    g.rotation.y = yaw;

    // Main timber bridge deck
    const deck = acquirePooledMesh("box", "timber", true, true);
    deck.position.set(0, 0, 0);
    deck.scale.set(width, 0.45, length);
    g.add(deck);

    // Stone support piers under water
    [-length * 0.3, 0, length * 0.3].forEach(function (pz) {
      [-width * 0.4, width * 0.4].forEach(function (px) {
        const pier = acquirePooledMesh("cyl", "darkStone", true, true);
        pier.position.set(px, -1.6, pz);
        pier.scale.set(0.75, 3.2, 0.75);
        g.add(pier);
      });
    });

    // Side rails & lantern posts
    [-width * 0.47, width * 0.47].forEach(function (rx) {
      const rail = acquirePooledMesh("box", "timber", true, false);
      rail.position.set(rx, 0.85, 0);
      rail.scale.set(0.22, 0.22, length);
      g.add(rail);

      [-length * 0.42, 0, length * 0.42].forEach(function (pz) {
        const post = acquirePooledMesh("box", "timber", true, false);
        post.position.set(rx, 0.7, pz);
        post.scale.set(0.28, 1.3, 0.28);
        g.add(post);
      });
    });

    const lamp = acquirePooledMesh("box", "lantern", false, false);
    lamp.position.set(-width * 0.47, 1.5, 0);
    lamp.scale.set(0.32, 0.38, 0.32);
    g.add(lamp);

    ctx.addObj(g);

    // Approximate axis-aligned deck colliders along bridge orientation so horses/chariots cross cleanly
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const steps = 4;
    for (let s = 0; s < steps; s++) {
      const t = (s / (steps - 1) - 0.5) * (length * 0.82);
      ctx.addBoxCol(x + fx * t, z + fz * t, width + 0.5, width + 0.5, deckY - 2.0, deckY + 0.25);
    }
  });
}

function buildCave(x, z, yaw, matKey, crystalMatKey) {
  registerChunkBuilder(x, z, function (ctx) {
    const baseY = getTerrainHeight(x, z) - 0.2;
    const g = acquirePooledGroup();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw;

    // Archway cliff boulders framing passable cavern tunnel
    const walls = [
      [-4.2, 2.4, -1.5, 3.6, 5.2, 5.5],
      [4.2, 2.4, -1.5, 3.6, 5.2, 5.5],
      [-3.8, 2.4, -7.2, 3.4, 5.4, 6.2],
      [3.8, 2.4, -7.2, 3.4, 5.4, 6.2],
      [0, 2.6, -11.2, 8.6, 5.6, 3.6], // Back cavern wall
      [0, 5.4, -5.2, 10.6, 2.8, 12.2] // Overhead rocky roof
    ];
    walls.forEach(function (w) {
      const block = acquirePooledMesh("rock", matKey, true, true);
      block.position.set(w[0], w[1], w[2]);
      block.scale.set(w[3] * 0.62, w[4] * 0.58, w[5] * 0.62);
      g.add(block);
    });

    // Glowing crystals & cavern stone markers inside
    [
      [-2.1, 1.1, -4.5, 0.55],
      [2.0, 1.3, -6.5, 0.65],
      [0, 1.5, -8.8, 0.85],
      [-1.5, 4.1, -3.5, 0.45]
    ].forEach(function (cr) {
      const gem = acquirePooledMesh("octa", crystalMatKey, false, false);
      gem.position.set(cr[0], cr[1], cr[2]);
      gem.scale.set(cr[3] * 0.7, cr[3] * 1.45, cr[3] * 0.7);
      g.add(gem);
    });

    // Floor stone pad
    const floor = acquirePooledMesh("box", "darkStone", false, true);
    floor.position.set(0, -0.05, -5.2);
    floor.scale.set(7.6, 0.3, 11.4);
    g.add(floor);

    ctx.addObj(g);

    // Side & back wall colliders rotated into world space
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    function toWorld(lx, lz) {
      return { x: x + lx * cosY + lz * sinY, z: z - lx * sinY + lz * cosY };
    }
    const leftSide = toWorld(-4.1, -4.8);
    const rightSide = toWorld(4.1, -4.8);
    const backWall = toWorld(0, -10.5);
    ctx.addCylCol(leftSide.x, leftSide.z, 2.4, baseY, baseY + 5.8);
    ctx.addCylCol(rightSide.x, rightSide.z, 2.4, baseY, baseY + 5.8);
    ctx.addCylCol(backWall.x, backWall.z, 3.4, baseY, baseY + 5.8);
  });
}

function buildTemple(x, z, style) {
  registerChunkBuilder(x, z, function (ctx) {
    const baseY = getTerrainHeight(x, z) - 0.25;
    const isSun = style === "sun";
    const isMoon = style === "moon";
    const stoneKey = isSun ? "sandStone" : (isMoon ? "mossStone" : "slate");
    const trimKey = isSun ? "goldTrim" : (isMoon ? "rune" : "snow");
    const accentKey = isSun ? "amberCrystal" : "rune";

    const g = acquirePooledGroup();
    g.position.set(x, baseY, z);

    // 2 stepped stone sanctuary terraces
    const base1 = acquirePooledMesh("box", stoneKey, true, true);
    base1.position.y = 0.4;
    base1.scale.set(22, 0.8, 22);
    g.add(base1);

    const base2 = acquirePooledMesh("box", "darkStone", true, true);
    base2.position.y = 1.05;
    base2.scale.set(15, 0.55, 15);
    g.add(base2);

    // Stepped Ziggurat / Temple front entrance stairway
    for (let st = 0; st < 4; st++) {
      const step = acquirePooledMesh("box", stoneKey, true, true);
      step.position.set(0, 0.25 + st * 0.3, 11.8 - st * 1.15);
      step.scale.set(6.4, 0.45, 1.3);
      g.add(step);
    }

    // Perimeter temple columns (Minoan inverted-taper terracotta columns for Moonlight Temple)
    const colOffsets = [
      [-6.5, -6.5], [0, -6.5], [6.5, -6.5],
      [-6.5, 0], [6.5, 0],
      [-6.5, 6.5], [6.5, 6.5]
    ];
    colOffsets.forEach(function (pt) {
      if (isMoon) {
        const plinth = acquirePooledMesh("box", "darkStone", true, true);
        plinth.position.set(pt[0], 1.38, pt[1]);
        plinth.scale.set(1.5, 0.35, 1.5);
        g.add(plinth);
        const col = acquirePooledMesh("cylInv", "terracotta", true, true);
        col.position.set(pt[0], 4.35, pt[1]);
        col.scale.set(1.25, 5.7, 1.25);
        g.add(col);
        const cushion = acquirePooledMesh("box", "darkStone", true, false);
        cushion.position.set(pt[0], 7.35, pt[1]);
        cushion.scale.set(1.7, 0.45, 1.7);
        g.add(cushion);
      } else {
        const col = acquirePooledMesh("cyl12", stoneKey, true, true);
        col.position.set(pt[0], 4.2, pt[1]);
        col.scale.set(1.2, 6.2, 1.2);
        g.add(col);
      }
      ctx.addCylCol(x + pt[0], z + pt[1], 0.72, baseY + 1.2, baseY + 7.5);
    });

    // Temple roof beams & central altar / shrine crystal
    const backLintel = acquirePooledMesh("box", trimKey, true, false);
    backLintel.position.set(0, 7.6, -6.5);
    backLintel.scale.set(15.2, 0.9, 1.8);
    g.add(backLintel);

    const altar = acquirePooledMesh("box", "darkStone", true, true);
    altar.position.set(0, 1.9, -1.5);
    altar.scale.set(2.4, 1.2, 2.0);
    g.add(altar);

    const relic = acquirePooledMesh("octa", accentKey, false, false);
    relic.position.set(0, 3.4, -1.5);
    relic.scale.setScalar(0.85);
    g.add(relic);

    if (isMoon) {
      const pool = acquirePooledMesh("circle", "water", false, true);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 1.35, 3.0);
      pool.scale.setScalar(3.2);
      g.add(pool);
    }

    ctx.addObj(g);
    ctx.addBoxCol(x, z, 22, 22, baseY - 0.5, baseY + 0.8);
    ctx.addBoxCol(x, z, 15, 15, baseY + 0.8, baseY + 1.32);
    ctx.addBoxCol(x, z - 1.5, 2.4, 2.0, baseY + 1.3, baseY + 2.5);
  });
}

function buildWaystone(ws) {
  registerChunkBuilder(ws.x, ws.z, function (ctx) {
    const baseY = getTerrainHeight(ws.x, ws.z) - 0.15;
    const g = acquirePooledGroup();
    g.position.set(ws.x, baseY, ws.z);

    const base = acquirePooledMesh("cyl12", "darkStone", true, true);
    base.position.y = 0.45;
    base.scale.set(2.4, 0.9, 2.4);
    g.add(base);

    const pillar = acquirePooledMesh("cyl4", "stone", true, true);
    pillar.rotation.y = Math.PI / 4;
    pillar.position.y = 1.6;
    pillar.scale.set(0.8, 1.8, 0.8);
    g.add(pillar);

    const gem = acquirePooledMesh("octa", "rune", false, false);
    gem.position.y = 3.15;
    gem.scale.set(0.42, 0.72, 0.42);
    g.add(gem);

    ctx.addObj(g);
    ctx.addCylCol(ws.x, ws.z, 1.1, baseY, baseY + 2.6);
  });
}

function buildAqueductArcade(x, z, yaw, arches, matKey) {
  registerChunkBuilder(x, z, function (ctx) {
    const baseY = getTerrainHeight(x, z) - 0.3;
    const g = acquirePooledGroup();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw;
    const spacing = 5.4;
    const totalW = arches * spacing;

    for (let i = 0; i <= arches; i++) {
      const lx = -totalW / 2 + i * spacing;
      const h = i === arches ? 3.2 : 5.6; // End pier partially crumbled
      const pier = acquirePooledMesh("box", matKey, true, true);
      pier.position.set(lx, h / 2, 0);
      pier.scale.set(1.4, h, 1.6);
      g.add(pier);

      const wx = x + lx * Math.cos(yaw);
      const wz = z - lx * Math.sin(yaw);
      ctx.addBoxCol(wx, wz, 1.5, 1.5, baseY, baseY + h);
    }

    // Channel span across intact arches
    const intactLen = Math.max(4, (arches - 1) * spacing);
    const channel = acquirePooledMesh("box", "darkStone", true, true);
    channel.position.set(-spacing / 2, 5.9, 0);
    channel.scale.set(intactLen + 1.4, 1.1, 1.9);
    g.add(channel);

    ctx.addObj(g);
  });
}

function buildRuinedCartVignette(x, z, yaw) {
  registerChunkBuilder(x, z, function (ctx) {
    const baseY = getTerrainHeight(x, z) - 0.05;
    const g = acquirePooledGroup();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw;

    // Overturned merchant cart bed & scattered crates
    const bed = acquirePooledMesh("box", "timber", true, true);
    bed.position.set(0, 0.55, 0);
    bed.rotation.z = 0.34;
    bed.scale.set(2.2, 0.3, 3.0);
    g.add(bed);

    const crate1 = acquirePooledMesh("box", "thatch", true, true);
    crate1.position.set(1.6, 0.35, 0.7);
    crate1.rotation.y = 0.4;
    crate1.scale.set(0.75, 0.7, 0.75);
    g.add(crate1);

    const crate2 = acquirePooledMesh("box", "timber", true, true);
    crate2.position.set(1.9, 0.28, -0.4);
    crate2.rotation.y = -0.3;
    crate2.scale.set(0.6, 0.56, 0.6);
    g.add(crate2);

    ctx.addObj(g);
    ctx.addCylCol(x, z, 1.6, baseY, baseY + 1.2);
  });
}

function buildRoadCairn(x, z, yaw) {
  registerChunkBuilder(x, z, function (ctx) {
    const baseY = getTerrainHeight(x, z) - 0.05;
    const g = acquirePooledGroup();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw;

    const s1 = acquirePooledMesh("rockLow", "stone", true, true);
    s1.position.y = 0.35;
    s1.scale.set(0.55, 0.4, 0.55);
    g.add(s1);

    const s2 = acquirePooledMesh("rockLow", "darkStone", true, true);
    s2.position.y = 0.82;
    s2.scale.set(0.38, 0.32, 0.38);
    g.add(s2);

    const pointer = acquirePooledMesh("box", "lantern", false, false);
    pointer.position.set(0, 1.15, 0.14);
    pointer.scale.set(0.18, 0.18, 0.5);
    g.add(pointer);

    ctx.addObj(g);
    ctx.addCylCol(x, z, 0.6, baseY, baseY + 1.3);
  });
}

function buildRuinCluster(x, z, seed) {
  WorldBuilders.buildArchway(x, z);
  WorldBuilders.buildObelisk(x + 9, z - 8, 6.2);
  WorldBuilders.buildPillar(x - 7, z + 6, 4.4, 0.72);
  WorldBuilders.buildPillar(x + 7, z + 6, 2.4, 0.72);
  WorldBuilders.buildStoneBlock(x - 10, z - 4, 1.8, 2.8, 6.4, seed % 2 === 0 ? "mossStone" : "stone");
  WorldBuilders.buildStoneBlock(x + 2, z + 11, 6.2, 2.2, 1.6, "darkStone");
  buildAqueductArcade(x - 16, z + 14, (seed * 0.7) % Math.PI, 3, seed % 2 === 0 ? "mossStone" : "stone");
  buildRuinedCartVignette(x + 12, z + 10, seed * 0.9);
}

function setupWildernessStreaming() {
  setWildernessChunkBuilder(function (chunk, ctx) {
    const gx = chunk.gx;
    const gz = chunk.gz;
    const size = CONFIG.chunkSize;
    const baseX = gx * size;
    const baseZ = gz * size;

    // Keep immediate central spawn courtyard clean
    if (Math.hypot(chunk.cx, chunk.cz) < 48) return;

    const itemCount = 12;
    for (let i = 0; i < itemCount; i++) {
      const rx = seededHash(gx, gz, i * 3 + 1);
      const rz = seededHash(gx, gz, i * 3 + 2);
      const kindRoll = seededHash(gx, gz, i * 3 + 3);
      const wx = baseX + 4 + rx * (size - 8);
      const wz = baseZ + 4 + rz * (size - 8);

      // Keep outside border ridge, rivers, roads, and settlement/temple pads clear
      if (Math.hypot(wx, wz) > CONFIG.playableRadius - 12) continue;
      if (getRoadDistance(wx, wz) < 7.5) continue;
      if (getRiverInfo(wx, wz).dist < 10.5) continue;

      let tooCloseToHub = false;
      for (let r = 0; r < WORLD_REGIONS.length; r++) {
        const reg = WORLD_REGIONS[r];
        if (Math.hypot(wx - reg.x, wz - reg.z) < 28) {
          tooCloseToHub = true;
          break;
        }
      }
      if (tooCloseToHub) continue;

      const wy = getTerrainHeight(wx, wz);
      const w = getRegionWeights(wx, wz);
      const isDesertArea = w.desert > 0.35 || (wx > 70 && wz > 50 && wy < 5.5);
      const isAlpine = wy > 11.5 || w.mountains > 0.3 || w.snowMountains > 0.25;

      if (isDesertArea) {
        if (kindRoll < 0.55) {
          // Pooled Cactus
          const h = 2.4 + kindRoll * 2.0;
          const cg = acquirePooledGroup();
          cg.position.set(wx, wy - 0.15, wz);
          const tr = acquirePooledMesh("cyl", "cactus", true, false);
          tr.position.y = h / 2;
          tr.scale.set(0.5, h, 0.5);
          cg.add(tr);
          const arm = acquirePooledMesh("cyl", "cactus", false, false);
          arm.position.set(-0.38, h * 0.55, 0);
          arm.rotation.z = 0.25;
          arm.scale.set(0.32, h * 0.42, 0.32);
          cg.add(arm);
          ctx.addObj(cg);
          ctx.addCylCol(wx, wz, 0.4, wy, wy + h);
        } else {
          const rad = 1.2 + (kindRoll - 0.55) * 2.2;
          const rock = acquirePooledMesh("rock", "sandDark", true, true);
          rock.position.set(wx, wy + rad * 0.45, wz);
          rock.scale.set(rad * 1.2, rad * 0.8, rad);
          ctx.addObj(rock);
          ctx.addCylCol(wx, wz, rad * 0.9, wy - 0.3, wy + rad);
        }
      } else if (isAlpine) {
        if (w.snowMountains > 0.45 && kindRoll < 0.26) {
          // Jagged Glacier Ice Spire
          const spireH = 3.2 + kindRoll * 8.0;
          const sg = acquirePooledGroup();
          sg.position.set(wx, wy - 0.3, wz);
          sg.rotation.y = kindRoll * 12;
          const spire = acquirePooledMesh("cone4", "glacierIce", true, true);
          spire.position.y = spireH * 0.45;
          spire.rotation.z = (kindRoll - 0.13) * 0.45;
          spire.scale.set(1.3, spireH, 1.3);
          sg.add(spire);
          ctx.addObj(sg);
          ctx.addCylCol(wx, wz, 0.95, wy - 0.3, wy + spireH * 0.9);
        } else if (kindRoll < 0.48) {
          const rad = 1.4 + kindRoll * 2.6;
          const rock = acquirePooledMesh("rock", w.snowMountains > 0.35 ? "slate" : "slate", true, true);
          rock.position.set(wx, wy + rad * 0.45, wz);
          rock.scale.set(rad, rad * 0.9, rad);
          ctx.addObj(rock);
          ctx.addCylCol(wx, wz, rad * 0.85, wy - 0.3, wy + rad);
        } else {
          // Snow pine
          const sc = 1.0 + (kindRoll - 0.45) * 0.8;
          const tg = acquirePooledGroup();
          tg.position.set(wx, wy - 0.2, wz);
          const tr = acquirePooledMesh("cyl", "trunk", true, true);
          tr.position.y = 1.5 * sc;
          tr.scale.set(0.55 * sc, 3.0 * sc, 0.55 * sc);
          tg.add(tr);
          const c1 = acquirePooledMesh("cone", w.snowMountains > 0.35 ? "snowPine" : "leaf", true, false);
          c1.position.y = 3.5 * sc;
          c1.scale.set(3.8 * sc, 2.4 * sc, 3.8 * sc);
          tg.add(c1);
          const c2 = acquirePooledMesh("cone", "snow", true, false);
          c2.position.y = 4.9 * sc;
          c2.scale.set(2.6 * sc, 2.0 * sc, 2.6 * sc);
          tg.add(c2);
          ctx.addObj(tg);
          ctx.addCylCol(wx, wz, 0.45 * sc, wy, wy + 5.5 * sc);
        }
      } else {
        // Woodland / Meadow trees & mossy rocks
        if (kindRoll < 0.62) {
          const sc = 0.95 + kindRoll * 0.75;
          const tg = acquirePooledGroup();
          tg.position.set(wx, wy - 0.2, wz);
          const tr = acquirePooledMesh("cyl", "trunk", true, true);
          tr.position.y = 1.6 * sc;
          tr.scale.set(0.62 * sc, 3.2 * sc, 0.62 * sc);
          tg.add(tr);

          if (kindRoll < 0.32) {
            const c1 = acquirePooledMesh("cone", "leaf", true, true);
            c1.position.y = 3.7 * sc;
            c1.scale.set(4.1 * sc, 2.5 * sc, 4.1 * sc);
            tg.add(c1);
            const c2 = acquirePooledMesh("cone", "leafLight", true, false);
            c2.position.y = 5.0 * sc;
            c2.scale.set(2.8 * sc, 2.1 * sc, 2.8 * sc);
            tg.add(c2);
          } else {
            const crown = acquirePooledMesh("rock", "oakLeaf", true, true);
            crown.position.y = 4.2 * sc;
            crown.scale.setScalar(1.85 * sc);
            tg.add(crown);
          }
          ctx.addObj(tg);
          ctx.addCylCol(wx, wz, 0.48 * sc, wy, wy + 5.5 * sc);
        } else if (kindRoll < 0.92) {
          const rad = 1.1 + (kindRoll - 0.62) * 3.5;
          const rock = acquirePooledMesh("rock", "mossStone", true, true);
          rock.position.set(wx, wy + rad * 0.45, wz);
          rock.scale.set(rad * 1.15, rad * 0.8, rad);
          ctx.addObj(rock);
          ctx.addCylCol(wx, wz, rad * 0.9, wy - 0.3, wy + rad);
        } else {
          // Occasional small roadside ruin stone
          const pillar = acquirePooledMesh("box", "stone", true, true);
          pillar.position.set(wx, wy + 1.2, wz);
          pillar.scale.set(1.1, 2.6, 1.1);
          ctx.addObj(pillar);
          ctx.addBoxCol(wx, wz, 1.1, 1.1, wy, wy + 2.6);
        }
      }
    }
  });
}

// Region 1 (High Snow Mountains): Terraced Cliff Monastery, Glacier Basin & Cairns
function buildSnowCrestMonastery(x, z) {
  registerChunkBuilder(x, z, function (ctx) {
    const baseY = getTerrainHeight(x, z) - 0.3;
    const g = acquirePooledGroup();
    g.position.set(x, baseY, z);
    g.rotation.y = -Math.PI * 0.25; // Face SW down mountain pass toward Skywatch Temple

    // 2 stepped slate terraces + stone approach stairways
    const tier1 = acquirePooledMesh("box", "slate", true, true);
    tier1.position.y = 0.55;
    tier1.scale.set(22, 1.1, 22);
    g.add(tier1);

    const tier2 = acquirePooledMesh("box", "darkStone", true, true);
    tier2.position.y = 1.45;
    tier2.scale.set(15, 0.8, 15);
    g.add(tier2);

    for (let st = 0; st < 4; st++) {
      const step = acquirePooledMesh("box", "slate", true, true);
      step.position.set(0, 0.3 + st * 0.35, 11.8 - st * 1.15);
      step.scale.set(5.8, 0.5, 1.3);
      g.add(step);
    }

    // Main highland sanctuary walls (ochre-crimson plaster band + white snow trim)
    const lowerHall = acquirePooledMesh("box", "plaster", true, true);
    lowerHall.position.set(0, 4.1, -1.0);
    lowerHall.scale.set(10.6, 4.4, 9.6);
    g.add(lowerHall);

    const crimsonBand = acquirePooledMesh("box", "monasteryRed", true, true);
    crimsonBand.position.set(0, 5.75, -1.0);
    crimsonBand.scale.set(11.1, 1.1, 10.1);
    g.add(crimsonBand);

    // Tiered pyramidal gold-crested snow roof
    const roof1 = acquirePooledMesh("cone4", "snow", true, false);
    roof1.rotation.y = Math.PI / 4;
    roof1.position.set(0, 7.6, -1.0);
    roof1.scale.set(10.2, 2.8, 10.2);
    g.add(roof1);

    const roofFinial = acquirePooledMesh("octa", "goldTrim", false, false);
    roofFinial.position.set(0, 9.5, -1.0);
    roofFinial.scale.set(0.55, 1.0, 0.55);
    g.add(roofFinial);

    // Flanking stone prayer pillars & warm alpine lanterns
    [-6.2, 6.2].forEach(function (px) {
      const pillar = acquirePooledMesh("cyl12", "snow", true, true);
      pillar.position.set(px, 3.6, 5.4);
      pillar.scale.set(1.1, 3.6, 1.1);
      g.add(pillar);

      const lamp = acquirePooledMesh("box", "lantern", false, false);
      lamp.position.set(px, 5.7, 5.4);
      lamp.scale.set(0.45, 0.55, 0.45);
      g.add(lamp);
    });

    const relicGem = acquirePooledMesh("octa", "glacierIce", false, false);
    relicGem.position.set(0, 3.2, 5.0);
    relicGem.scale.set(0.65, 1.05, 0.65);
    g.add(relicGem);

    ctx.addObj(g);
    ctx.addBoxCol(x, z, 22, 22, baseY - 0.5, baseY + 1.1);
    ctx.addBoxCol(x, z, 15, 15, baseY + 1.1, baseY + 1.85);
    ctx.addBoxCol(x, z, 10.6, 9.6, baseY + 1.85, baseY + 6.4);
  });
}

function buildPrayerCairn(x, z, yaw) {
  registerChunkBuilder(x, z, function (ctx) {
    const baseY = getTerrainHeight(x, z) - 0.15;
    const g = acquirePooledGroup();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw;

    const base = acquirePooledMesh("box", "slate", true, true);
    base.position.y = 0.45;
    base.scale.set(2.4, 0.9, 2.4);
    g.add(base);

    const chorten = acquirePooledMesh("cyl4", "snow", true, true);
    chorten.rotation.y = Math.PI / 4;
    chorten.position.y = 1.75;
    chorten.scale.set(1.1, 1.8, 1.1);
    g.add(chorten);

    const pole = acquirePooledMesh("cyl", "trunk", true, false);
    pole.position.set(1.3, 2.2, 0);
    pole.scale.set(0.14, 4.4, 0.14);
    g.add(pole);

    const flag = acquirePooledMesh("box", "monasteryRed", false, false);
    flag.position.set(1.3, 3.6, 0.55);
    flag.scale.set(0.08, 1.1, 1.05);
    g.add(flag);

    const crown = acquirePooledMesh("octa", "rune", false, false);
    crown.position.y = 3.1;
    crown.scale.set(0.32, 0.55, 0.32);
    g.add(crown);

    ctx.addObj(g);
    ctx.addCylCol(x, z, 1.35, baseY, baseY + 3.2);
  });
}

function buildGlacierBasin(x, z) {
  registerChunkBuilder(x, z, function (ctx) {
    const baseY = getTerrainHeight(x, z);
    const g = acquirePooledGroup();
    g.position.set(x, baseY, z);

    const iceSheet = acquirePooledMesh("circle", "glacierIce", false, true);
    iceSheet.rotation.x = -Math.PI / 2;
    iceSheet.position.y = 0.16;
    iceSheet.scale.setScalar(13.5);
    g.add(iceSheet);

    const spires = [
      [-8.5, 2.4, -7.0, 4.6, 0.25],
      [9.2, 2.6, -6.5, 5.2, -0.3],
      [-10.2, 2.2, 5.5, 4.2, 0.18],
      [8.0, 2.8, 7.2, 5.6, -0.22],
      [0.5, 3.4, -10.8, 6.4, 0.08]
    ];
    spires.forEach(function (sp) {
      const crystal = acquirePooledMesh("cone4", "glacierIce", true, true);
      crystal.position.set(sp[0], sp[1], sp[2]);
      crystal.rotation.z = sp[4];
      crystal.scale.set(1.8, sp[3], 1.8);
      g.add(crystal);
      ctx.addCylCol(x + sp[0], z + sp[2], 1.3, baseY, baseY + sp[3]);
    });

    ctx.addObj(g);
  });
}

export function createExpandedWorld() {
  // 1. River Bridges along kingdom roads
  buildBridge(-55.5, 50.5, -0.847, 18, 6.6);   // Courtyard -> Sunlit Village (Silverflow River)
  buildBridge(196.2, 17.3, 1.48, 18, 6.8);     // Courtyard -> Riverford (Frostmelt River)
  buildBridge(227.8, 36.3, 0.17, 18, 6.6);     // Riverford -> Sun Temple (Silverflow River)
  buildBridge(180.2, -167.3, 0.76, 18, 6.6);   // Frostpeak -> Skywatch Temple (Frostmelt River)

  // 2. Town 1: Riverford Market Town (225, 20)
  WorldBuilders.buildVillageWell(225, 20);
  WorldBuilders.buildCottage(212, 8, 0, 6.4, 5.2, true);
  WorldBuilders.buildCottage(238, 10, -Math.PI / 2, 6.2, 5.0, false);
  WorldBuilders.buildCottage(240, 30, Math.PI, 6.8, 5.2, true);
  WorldBuilders.buildCottage(214, 29, Math.PI / 2, 5.8, 4.8, false);
  WorldBuilders.buildMarketStall(222, 12, 0, true);
  WorldBuilders.buildMarketStall(231, 25, Math.PI, false);
  WorldBuilders.buildLanternPost(219, 17);
  WorldBuilders.buildLanternPost(231, 17);
  WorldBuilders.buildLanternPost(208, 18);

  // 3. Town 2: Highwatch Timber Town (-255, 165)
  WorldBuilders.buildVillageWell(-255, 165);
  WorldBuilders.buildWatchtower(-242, 152, 9.5);
  WorldBuilders.buildCottage(-270, 154, 0, 6.4, 5.0, false);
  WorldBuilders.buildCottage(-240, 174, Math.PI, 6.6, 5.2, true);
  WorldBuilders.buildCottage(-272, 176, Math.PI / 2, 6.0, 5.0, false);
  WorldBuilders.buildCottage(-256, 186, Math.PI, 7.0, 5.2, true);
  WorldBuilders.buildMarketStall(-248, 162, -Math.PI / 2, false);
  WorldBuilders.buildMarketStall(-262, 168, Math.PI / 2, true);
  WorldBuilders.buildLanternPost(-250, 158);
  WorldBuilders.buildLanternPost(-260, 172);
  WorldBuilders.buildOakTree(-282, 164, 1.25);
  WorldBuilders.buildTree(-234, 188, 1.2, false);

  // 4. Explorable Rock Caves
  buildCave(-195, -175, 0.65, "caveRock", "rune");         // Crystal Grotto
  buildCave(205, -180, -0.5, "slate", "rune");             // Frostpeak Cavern
  buildCave(-260, 225, 0.1, "caveRock", "amberCrystal");   // Shadow Hollow

  // 5. Three Grand Ancient Temples
  buildTemple(255, 195, "sun");
  buildTemple(-255, -210, "moon");
  buildTemple(265, -255, "sky");

  // 6. Five Outer Ruin Complexes across the expanded map
  buildRuinCluster(-340, -20, 1);
  buildRuinCluster(360, -110, 2);
  buildRuinCluster(145, 330, 3);
  buildRuinCluster(-150, -340, 4);
  buildRuinCluster(-355, -310, 5);

  // 7. Twelve Fast-Travel Waystones
  refs.waystones = FAST_TRAVEL_WAYSTONES.map(function (ws) {
    buildWaystone(ws);
    return {
      id: ws.id,
      name: ws.name,
      area: ws.area,
      x: ws.x,
      z: ws.z,
      discovered: ws.id === "courtyard" || ws.id === "village" || ws.id === "riverford" || ws.id === "highwatch"
    };
  });

  // 8. Roadside Stone Cairn Mileposts along roads for horizon breadcrumbing
  WORLD_ROADS.forEach(function (rd) {
    const dx = rd[2] - rd[0];
    const dz = rd[3] - rd[1];
    const len = Math.hypot(dx, dz);
    if (len < 35) return;
    const yaw = Math.atan2(dx, dz);
    const nx = -dz / len;
    const nz = dx / len;
    [0.35, 0.68].forEach(function (t) {
      const cx = rd[0] + dx * t + nx * 4.5;
      const cz = rd[1] + dz * t + nz * 4.5;
      if (getRiverInfo(cx, cz).dist > 11) {
        buildRoadCairn(cx, cz, yaw);
      }
    });
  });

  // 8B. Region 1 Expansion: Snowcrest Highlands (High Snow Mountains)
  buildSnowCrestMonastery(380, -450);
  buildGlacierBasin(335, -478);
  buildPrayerCairn(325, -360, 0.65);
  buildPrayerCairn(350, -396, 0.65);
  buildPrayerCairn(408, -482, -0.4);

  // 9. Procedural deterministic outer wilderness chunks (reuses pooled meshes/groups)
  setupWildernessStreaming();
}
