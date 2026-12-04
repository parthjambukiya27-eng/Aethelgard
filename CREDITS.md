# Credits, Sources & Licenses — Aethelgard

All game logic, procedural 3D meshes, shaders/lighting setup, and Web Audio sound effects in **Aethelgard** are written originally in code for this project. No code, 3D models, textures, music, audio clips, character names, or story elements have been copied from other games.

---

## 1. Original Procedural Assets & Sound

| Asset Category | Source / Method | License / Ownership |
| --- | --- | --- |
| **3D Characters, Wildlife & Mounts** (`client/js/player.js`, `client/js/worldLife.js`, `client/js/wildlife.js`, `client/js/enemies.js`, `client/js/mounts.js`) | Procedural Three.js primitive geometries (`BoxGeometry`, `CylinderGeometry`, `SphereGeometry`, `ConeGeometry`, `TorusGeometry`, `OctahedronGeometry`, `DodecahedronGeometry`) | Original Project Code |
| **Weapons & Ancient Attire** (`client/js/player.js`, `client/js/worldLife.js`) | Procedural Three.js meshes (leaf-shaped sword, recurve composite bow, *sauroter* spear, *kopis* dual blades, *fibula*-clasped cloak, *lamellar* tassets, *greaves*, regional NPC garb) | Original Project Code |
| **Architecture & World Vignettes** (`client/js/world.js`, `client/js/worldExtras.js`) | Procedural Three.js buildings, stepped temple staircases, Minoan-style inverted columns, aqueduct arcades, crenellated city battlements, road cairns, lore steles, and ruined-cart vignettes | Original Project Code |
| **Sound Effects** (`client/js/audio.js`) | Procedural Web Audio API synthesis (oscillators, gain envelopes, filtered noise bursts) | Original Project Code |

---

## 2. Third-Party Open-Source Libraries

| Package / Library | Version | Purpose | License |
| --- | --- | --- | --- |
| **Three.js** (`https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js`) | `0.147.0` | WebGL 3D rendering engine | MIT License |
| **Express** (`express`) | `^4.21.2` | Node.js HTTP server & routing | MIT License |
| **Mongoose** (`mongoose`) | `^9.13.2` | MongoDB schema & persistence | MIT License |
| **bcrypt** (`bcrypt`) | `^6.0.0` | Password hashing | MIT License |
| **express-session** (`express-session`) | `^1.19.0` | Session cookie management | MIT License |
| **connect-mongo** (`connect-mongo`) | `^6.0.0` | MongoDB session store | MIT License |
| **express-rate-limit** (`express-rate-limit`) | `^8.7.5` | Auth & API rate limiting | MIT License |
| **dotenv** (`dotenv`) | `^18.0.10` | `.env` configuration loader | BSD-2-Clause License |
| **Socket.IO** (`socket.io`) | `^4.8.4` | Real-time multiplayer WebSockets & rooms | MIT License |

---

## 3. Historical & Design Inspirations (Reference Only)

No external assets or text were copied; the following real-world historical forms and open-world design concepts inspired our original procedural builds:

- **Ancient Architecture**:
  - Mesopotamian stepped ziggurats (monumental front staircases on Sun Temple, Moonlight Temple, and Skywatch Temple).
  - Minoan Bronze Age palace columns (downward-tapering terracotta shafts with cushion capitals at Moonlight Temple).
  - Roman multi-arch stone aqueduct arcades along river approaches.
  - Mycenaean cyclopean corner boulders and crenellated merlon battlements along the Fortified City perimeter.
- **Bronze & Iron Age Weapons & Armor**:
  - Leaf-shaped Bronze Age sword blades with raised central ribs and crescent bronze guards.
  - 3-stage horn-tipped recurve composite bows.
  - Socketed bronze spears featuring a counterbalanced butt-spike (*sauroter*).
  - Forward-curved *kopis* / sickle blades with knuckle guards for twin-blade combat.
  - *Chlamys* travel cloak fastened with a shoulder *fibula* brooch, segmented *lamellar* waist tassets, bronze shin *greaves*, and regional attire (*keffiyeh* desert scarf, crested bronze helm, blacksmith forge apron, *himation* elder shawl, and ranger quivers).
- **Open-World Design Principles**:
  - Clear visual landmarks and elevated temple sightlines across chunks.
  - Stacked stone milepost cairns spaced along kingdom roads for natural diegetic navigation.
  - Roadside ruined-cart environmental vignettes and 6 inspectable Cave/Temple Lore & Relic steles rewarding exploration (`+60 Gold` + crafting materials).
