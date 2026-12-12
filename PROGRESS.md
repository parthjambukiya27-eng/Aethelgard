# Ancient Fantasy Adventure — Progress

## Completed Phases

### Phase 1: World, Character, Camera, Movement & HUD
- **World & Atmosphere**:
  - Procedural rolling hills with a flat central stone courtyard and a raised valley perimeter.
  - Procedural gradient golden-hour sky dome, sun disc, stylized clouds, atmospheric fog, hemisphere lighting, and directional sunlight with shadows.
  - Ancient obstacles built from code shapes: stone pillars, jumpable stepped ruin blocks, ruin walls, an ancient archway with glowing keystone, glowing obelisks, mossy boulders, and stylized trees.
- **Third-Person Character**:
  - Built from procedural Three.js shapes (hooded tunic, shoulder armor, cloak, limbs, glowing eyes) with procedural animations for idle, walk, run, jump, and dodge roll + dust puff effects.
- **Physics & Collisions**:
  - Ground height collision across hills and valley slopes.
  - Horizontal push-out and top-surface landing collisions for cylindrical and box-shaped obstacles, plus archway ceiling collision.
  - Camera ground and obstacle collision so the camera never clips into hills or walls.
- **HUD & Error Display**:
  - Health and Stamina bars with live numeric readouts and action state badge.
  - On-screen Controls panel (toggleable with `H`).
  - Selectable red on-screen error box with a Copy Error button.

### Phase 2: Sword & Shield Combat, Enemy AI, Hit Effects & Restart
- **Sword & Shield** (`[1]`):
  - Code-built steel sword in the right hand and rimmed shield on the left arm.
  - **Light Attack** (`Left-Click` or `J`): 20 damage, 0.38s speed, 2.85 reach, 12 Stamina.
  - **Heavy Attack** (`E` or `Shift + Left-Click`): 45 damage, 0.72s speed, 3.25 reach, 28 Stamina (staggers enemies).
  - **Shield Block** (Hold `Right-Click` or `F`): negates frontal hits (costs 15 Stamina per blocked hit, or guard-breaks if stamina is too low).
  - **Dodge Roll Invulnerability**: rolling (`C`) dodges incoming enemy strikes.
- **Patrolling Enemy (`Ancient Guardian`)**:
  - Built from procedural Three.js shapes with horned helm, bronze pauldrons, glowing core, and war-axe.
  - AI states: patrols northern ruins, notices player (`!` alert), chases around obstacles, telegraphs overhead strike (`!!`), takes damage with hit-flash/stagger/knockback, and collapses on defeat with an overhead projected health bar.
- **Hit Effects, Game Over & Restart**:
  - 3D impact sparks, sword slash arcs, enemy hit-flash, screen damage flash, camera shake, and combat feedback toasts (`BLOCKED!`, `DODGED!`).
  - Game Over screen (`YOU HAVE FALLEN`) when Health reaches 0 with a **Restart Adventure** button and `[R]` reset shortcut.

### Phase 3: Bow & Arrow, Crystal Sight, Weapon Switching & Enemy Archer
- **Ancient Bow** (`[2]`):
  - Code-built bow with glowing crystal sight gem, nocked arrow preview, back quiver, and **20 / 20** arrow counter.
  - **Over-the-Shoulder Aim** (Hold `Right-Click`) + **Crystal Sight Zoom** (`Q` — 28° FOV, cyan crystal lens overlay, drop ticks).
  - **Gravity Arrows**: 22 body damage, **2x Headshot damage (44)**, 0.36s cooldown, 8 Stamina; arrows drop with gravity and stick in terrain/obstacles.
- **Enemy Archer (`Ancient Archer`)**:
  - Code-built hooded marksman patrolling the eastern ruins ridge (`(16, -18)` to `(20, -27)`), keeping bow range and firing gravity-arcing arrows.

### Phase 4: Spear, Double Swords & Distinct Weapon Stats
- **Ancient Spear** (`[3]`):
  - **Thrust** (`Left-Click` or `J`): 26 damage, 0.42s speed, 4.4 reach, 14 Stamina.
  - **Sweep** (`E` or `Shift + Left-Click`): 36 damage, 0.64s speed, 4.1 reach, 24 Stamina (wide 220° arc, staggers).
  - **Throw & Pick Up** (Hold/Release `Right-Click` or `F`): 52 damage thrown spear with gravity and glowing cyan ground beacon; walk/ride near the landed spear to pick it back up.
- **Double Swords** (`[4]`):
  - **Fast 3-Hit Combo** (`Left-Click` or `J`): 15 → 17 → 26 damage, 0.24s / 0.24s / 0.34s speed, 2.35–2.55 reach, 8–11 Stamina per hit.
  - **Spin Attack** (`E`, `Shift + Left-Click`, `Right-Click`, or `F`): 38 damage, 0.52s speed, 2.75 360° whirlwind reach, 26 Stamina.
- **HUD Weapon Stats**:
  - Displays all 4 weapon slots, live active weapon stats (`DMG • SPD • RCH • STAM`), and dynamic ammo/spear status.

### Phase 5: Horse Mount, Whistle, Gallop, Jump & Mounted Combat
- **Code-Built Horse**:
  - Chestnut warhorse with royal saddle blanket, leather saddle, bridle, mane/tail, and 4 articulated legs with walk, gallop, and jump animations.
- **Mount, Dismount & Whistle**:
  - Press `G` near the horse to **Mount**, `G` again to **Dismount**, and `V` anywhere on foot to **Whistle** for the horse.
- **Riding Physics, Combat & Camera**:
  - Walk (`8.2`), Gallop (`Shift`, `16.5` speed), Horse Jump (`Space`), all 4 weapons usable on horseback, and widened/elevated riding camera.

### Phase 6: Two-Horse Chariot (Wide Turning, Collision, Drive & Archery)
- **Code-Built Two-Horse Chariot**:
  - Wooden cart basket with bronze trim, glowing front emblem, side rails, axle, two spinning 6-spoked wheels, draft pole, yoke, reins, and two harnessed horses (palomino & dark bay) that trot/gallop in sync.
- **Driving, Wide Turning & Collision**:
  - `W` / `S` to accelerate, brake, or reverse with momentum and coasting drag; hold `Shift` for full **Chariot Charge** (`19.5` speed, `13`/s stamina drain).
  - `A` / `D` steers in **wide sweeping turns** (`1.05` rad/s max turn rate, speed-dependent).
  - Two-circle composite collision hull covering both the front horses and rear cart against hills, pillars, walls, boulders, trees, single horse, and enemies (with impact slowdown & camera shake on hard crashes), plus natural terrain slope pitching.
- **Mount, Shoot Arrows & Dismount**:
  - Press `G` near the chariot to board (`Press [G] to Board Two-Horse Chariot`) and `G` again to dismount safely to the side.
  - Aim (`Right-Click`), zoom with **Crystal Sight** (`Q`), and shoot gravity arrows (`2` + `Left-Click` / `J`) 360° from the moving chariot, with dedicated chariot camera framing (`+3.8` distance, `+0.45` height).

### Phase 7: Flying Wooden Bird, Fuel Crystals & Aerial Archery
- **Code-Built Flying Wooden Bird**:
  - Carved cedar and oak fuselage with brass trim, leather saddle, glowing cyan fuel core, beak, articulated flapping/gliding wings, fanned tail, and landing skids.
- **Simple Flight Controls (Take Off, Climb, Glide & Landing)**:
  - Press `G` near the bird to mount/dismount (must descend within `2.6` units of the ground before dismounting).
  - Press `Space` on the ground to **Take Off** (requires fuel > 0).
  - Hold `Space` while airborne to **Climb** (`8.5` climb speed, `10.5`/s fuel drain, up to `46.0` max altitude).
  - Release `Space` to **Glide** (`15.0` cruise speed, `22.0` boost with `Shift`, `7.5` slow with `S`, `-1.35` gentle sink, `2.2`/s fuel drain); `A`/`D` steers (`1.85` rad/s turn rate) and banks smoothly.
  - Hold `C` to **Descend** (`-9.0` vertical speed) and land smoothly on the ground or flat obstacle tops; running out of fuel triggers a gentle emergency glide (`-3.8` sink) so you can safely land.
- **World Fuel Crystals & HUD Bar**:
  - 10 floating cyan Fuel Crystals with golden halos placed near landmarks, pillars, archway, obelisks, and hills (`+35` fuel up to `100` max, respawns after `24`s), tracked by the HUD **Bird Fuel** bar.
- **Aerial Archery & Flight Camera**:
  - Switch to Bow (`2`), hold `Right-Click` to aim, toggle **Crystal Sight** (`Q`), and shoot gravity arrows (`Left-Click` / `J`) 360° while flying, with an expanded flight camera (`+3.3` distance, `+0.28` height, `66°` boost FOV).

### Phase 8: Expanded Five-Area World, Minimap, Compass & Proximity Streaming
- **Expanded 440×440 World (`worldHalfSize: 220`, `playableRadius: 205`) with Five Areas**:
  - **Sunlit Village** (Southwest): level meadow with 6 code-built cottages, stone well, market stalls, lantern posts, and Fuel Crystals.
  - **Whispering Forest** (Northwest): dense pine and broad-canopy oak groves, mossy boulders, druid shrine circle, and **Forest Warden** patrol.
  - **Scorched Desert** (Southeast): rolling golden sand dunes, stepped **Grand Pyramid**, turquoise **Desert Oasis** with palm trees, cacti, sandstone ruins, **Desert Sentinel**, and **Dune Marksman**.
  - **Fortified City** (North): stone plateau with south approach ramp, pass-through **Gatehouse**, 4 corner watchtowers, curtain battlements, **Citadel Keep**, **Citadel Captain**, and **Citadel Archer**.
  - **Frostpeak Mountains** (Northeast): towering snow-capped peaks, jagged rock spires, foothill pines, summit shrine arch/obelisk, and **Summit Guardian** patrol.
- **Minimap & Top Compass**:
  - **Top Compass Ribbon**: slides smoothly with camera heading showing `N / NE / E / SE / S / SW / W / NW`, color-coded region markers (`CITY`, `VILLAGE`, `FOREST`, `DESERT`, `PEAKS`), and live current area name badge.
  - **Circular Minimap**: cached terrain/biome map showing roads, oasis, city walls, region labels, Fuel Crystals, Horse/Chariot/Bird positions, live enemies, player direction arrow, coordinates, and `[M]` toggle between **Local Zoom** and **World** view.
- **Proximity Drawing, Physics & Updating**:
  - Static props grouped into 40×40 spatial chunks culled by player distance (`propDrawRadius: 115`, `landmarkDrawRadius: 185`, `+35` boost when flying).
  - 32×32 spatial collider grid (`getNearbyColliders`) so player, horse, chariot, enemy, arrow, and camera collisions only check nearby obstacles.
  - Distant enemies (`> 95`), Fuel Crystals (`> 110`), and idle mounts (`> 115`) hide and skip updates until near the player; directional sun shadows follow the player cleanly across the whole kingdom.

### Phase 9: Villagers, 5 Quests, Inventory, Materials, Weapon Upgrades, Day/Night & Save/Load
- **Six Villagers with Dialogue (`[T]`)**:
  - **Hunter Lyra** (Ancient Courtyard), **Elder Rowan**, **Blacksmith Bram**, and **Herbalist Mira** (Sunlit Village), **Scholar Tariq** (Desert Oasis), and **Captain Sera** (Fortified City) — code-built NPCs with quest/interaction icons overhead, facing the player and opening `#dialogue-box` when spoken to (Herbalist Mira can also heal you to full health).
- **Five Quests & Live Quest Tracker**:
  - *Timber for the Village* (`q1`), *Iron of the Peaks* (`q2`), *Guardians of the Ruins* (`q3`), *Secrets of the Dunes* (`q4`), and *Heart of the Citadel* (`q5`) rewarding Gold, Materials, Arrows, Bird Fuel, and Healing, tracked live in `#quest-tracker` and the Journal modal.
- **Collectable Materials & Inventory (`[I]`)**:
  - 28 world pickups across the 5 regions (respawning every `35s`, proximity-culled) plus enemy drops for **Sun Wood**, **Ancient Ore**, **Desert Crystal**, and **Guardian Core**, displayed in the **Adventurer Journal & Forge** modal alongside Gold and Arrows.
- **Weapon Upgrades (Lv. 1 → Lv. 4)**:
  - Upgrade **Sword & Shield**, **Ancient Bow**, **Ancient Spear**, or **Double Swords** up to Lv. 4 using collected materials (`+25%` / `+55%` / `+90%` damage, faster attack speed/cooldowns, longer melee reach, lower stamina cost, and glowing weapon edge tints).
- **Dynamic Day & Night Cycle (`[O]` to Advance Time +3h)**:
  - Full 180s solar/lunar orbit with dynamic gradient sky dome, rising sun & moon, fading night stars, shifting fog, hemisphere/sunlight colors, and live `DAY / DUSK / NIGHT / DAWN` clock under the compass.
- **Save & Load (`localStorage`)**:
  - Press `[P]` (or click **Save Game**) to save position, health, stamina, inventory materials, weapon levels, quest progress, gold, time of day, and mounts under `aethelgard_save_v1`; press `[L]` (or click **Load Game**) or reload the page to resume automatically, plus **Clear Save** in `[I]`.

### Phase 10: Main Story (3 Parts), Stronger Enemies, Final Fortress Boss & Menus
- **Three-Part Main Story (`STORY_CHAPTERS`)**:
  - **Part I — Shadows Over Ruins**: Defeat 2 enemies to uncover the awakened constructs (`+75 Gold`, `+1 Ancient Ore`).
  - **Part II — Relics of Three Lands**: Gather 2 Sun Wood, 2 Ancient Ore, and 2 Desert Crystals across the realm (`+150 Gold`, `+2 Guardian Cores`, Full Heal).
  - **Part III — The Final Fortress**: Storm the northern **Fortified City** and defeat the Iron Sovereign (`+300 Gold`, `+3 Guardian Cores`, triggers Epilogue).
- **Stronger Enemy Types**:
  - **Obsidian Brute**: Heavy `210 HP` armored titan with spiked pauldrons and obsidian war-maul (`32 DMG`, `3` hits to stagger), guarding Desert Pyramid & Frostpeak Mountains.
  - **Shadow Stalker**: Fast `145 HP` hooded assassin (`6.9` chase speed, `0.38s` windup, twin shadow daggers, `24 DMG`), patrolling Whispering Forest & Fortified City Gate.
- **Final Fortress Boss (`Malakor, Iron Sovereign`)**:
  - `480 HP` gilded-obsidian Dread Sovereign with spiked crown, crimson cape, and Sun-Breaker Greatsword inside **Fortified City** `(0, -135)` with a dedicated top-center Boss Health Bar (`#boss-hud`).
  - Uses heavy sweeps (`36 DMG`), a telegraphed radial **Shockwave Slam** ring (`42 DMG` below 75% HP), and ranged dark bolts if you stay out of melee reach.
- **Start Menu, Pause Menu & Ending Screen**:
  - **Start Menu (`#start-overlay`)**: Cinematic orbiting camera over the ruins with **Start New Adventure**, **Continue Saved Game** (when saved data exists in `localStorage`), and **Toggle Controls**.
  - **Pause Menu (`[B]` or `#pause-menu-btn`)**: Resume, Journal & Upgrades (`[I]`), Save (`[P]`), Load (`[L]`), live Story objective summary, and Return to Start Menu.
  - **Ending Screen (`#ending-overlay`)**: Celebrates defeating Malakor with run stats plus **Keep Exploring World** and **Play Again (New Adventure)** options.

### Phase 11: Visual Polish, Procedural Web Audio, Graphics Settings & Performance Fixes
- **Improved 3D Shapes, Shadows, Fog, Particles & Animation**:
  - Added layered shoulder pauldrons, forearm bracers, and brass belt buckle to the character; base/capital collar rings to stone pillars; 3-tier crowns with trunk root flares to pine trees; and embedded secondary rock clusters to boulders.
  - Added **ambient floating particles** (`ambientMotes`) around the player: golden sunlit motes by day that transform into glowing green/cyan fireflies at dusk and night.
  - Added smooth vertical stride bounce and idle chest breathing animation for the hero and idle breathing for patrolling enemies.
- **Procedural Web Audio Sound Engine (`SoundFX`)**:
  - 100% code-generated Web Audio API sound effects (no external audio files) for sword/spear swings, heavy strikes, bow shots, arrow impacts, headshots, shield blocks, jumps/bird wing takeoffs, crystal/material pickups, quest completions, upgrades, player hurts, boss shockwave slams, and victory fanfare, plus a **Sound: ON / OFF** toggle.
- **Low / Medium / High Graphics Settings**:
  - Added selectable **Low**, **Medium**, and **High** presets inside Start Menu and Pause Menu (persisted in `localStorage` under `aethelgard_graphics_v1`), adjusting pixel ratio cap, shadow map state & resolution (`off` / `1024` / `2048`), fog density, draw distances, particle density, and ambient fireflies/motes.
- **Bugs & Slow Parts Fixed**:
  - Cached shared particle geometries (`_sharedDustGeo`, `_sharedSparkGeo`, `_sharedMoteGeo`) instead of allocating/disposing new `THREE.BufferGeometry` on every hit or step, plus capped active particles.
  - Throttled minimap redraws (`_minimapTimer` ~20 Hz), disposed old shadow textures when switching shadow quality dynamically, hid `#pointer-prompt` cleanly while UI overlays are open, cleared leftover effects on restart, and grounded knocked-back enemies against terrain/obstacles.

### Node.js + Express Architecture & Modular Client
- **Rules & Tech Stack Update**:
  - Replaced the standalone `double-click index.html` setup with a **Node.js + Express** (`express ^4.21.2`) web app started via `npm start`.
- **Server (`/server`) & Root Configuration**:
  - Added `package.json` (`"type": "module"`, `"start": "node server/index.js"`) and `server/index.js` serving static game files from `/client`, a health endpoint at `GET /api/health`, and SPA/root fallback to `client/index.html` on `PORT` (default `3000`).
- **Modular Client (`/client`)**:
  - Moved `index.html` and `style.css` into `/client`, loading `./js/main.js` as a native ES module (`<script type="module">`) while preserving Three.js `0.147.0` and all Phase 1–11 gameplay features, UI panels, audio, and `localStorage` persistence.
  - Split the game script into ES modules under `client/js/`: `errors.js`, `config.js`, `state.js`, `audio.js`, `effects.js`, `world.js`, `player.js`, `enemies.js`, `mounts.js`, `worldLife.js`, `ui.js`, `authClient.js`, `authPage.js`, and `main.js`.

### MongoDB Atlas Authentication & Session Security
- **Database & Models (`server/db.js`, `server/models/User.js`)**:
  - Integrated **MongoDB Atlas** via `mongoose` with a `User` schema (`username`, `usernameLower`, `email`, `passwordHash` hidden by default via `select: false`, `failedLoginAttempts`, `lockUntil`, and `lastLoginAt`).
- **Register, Login & Logout Pages (`/register`, `/login`, `/logout`)**:
  - Added dark-fantasy auth pages (`client/register.html`, `client/login.html`, `client/logout.html`, `client/auth.css`, `client/js/authPage.js`) and wired an account session bar (`#start-account-bar`, `#pause-account-bar`) into the Start and Pause menus.
- **Security Hardening (`server/routes/auth.js`, `server/utils/validation.js`)**:
  - Password hashing with `bcrypt` (`12` salt rounds).
  - Secure session cookies via `express-session` + `connect-mongo` (`aethelgard.sid`, `httpOnly: true`, `sameSite: "lax"`, `secure` over HTTPS/production, session regeneration on login/register, cookie clearance on logout).
  - Strict server- and client-side input validation (string type enforcement against query injection, username regex, email validation, password complexity checks).
  - Brute-force protection via `express-rate-limit` (max `5` failed login attempts per 15 min IP window) plus per-account lockout (`5` consecutive bad passwords locks for 15 minutes).
- **Environment & Git Safety**:
  - Added `.env` (for `MONGODB_URI`, `SESSION_SECRET`, `PORT`, `COOKIE_SECURE`), `.env.example`, and `.gitignore` (excluding `.env` and `node_modules/`).

### Per-User MongoDB Cloud Saves, Checkpoints & Ownership Checks
- **Mongoose Save Model & Validator (`server/models/GameSave.js`, `server/utils/saveValidation.js`)**:
  - Moved game save/load off `localStorage` into a dedicated `GameSave` MongoDB collection keyed by `userId` (`ObjectId` ref to `User`, `unique: true`).
  - Persists per-user **position** (`x`, `y`, `z`, `yaw`), **health** & **stamina**, **inventory** (`gold`, `arrows`, `materials`, `materialsCollected`), **weapons** (`active`, `hasSpear`, `levels`), **rides** (`active`, `birdFuel`, `horse`, `chariot`, `bird`), **quests** (`q1`–`q5`), and **world** progress (`storyPart`, `bossDefeated`, `enemiesDefeated`, `timeOfDay`).
- **Strict Ownership & Rate-Limited Endpoints (`server/routes/save.js`)**:
  - Added `GET /api/save`, `PUT /api/save`, and `DELETE /api/save` guarded by session auth (`401` if signed out), per-user `req.session.user.id` query scoping, explicit cross-user access rejection (`403 Forbidden`), strict payload validation, and a `30 req/min` save rate limiter.
- **Checkpoints & Periodic Auto-Save (`client/js/worldLife.js`, `client/js/authClient.js`, `client/js/enemies.js`)**:
  - Replaced `localStorage` save/load functions with MongoDB cloud save/load (`[P]` Save, `[L]` Load, Start Menu Continue, Pause Menu Load, Journal Clear Save).
  - Automatically saves at discrete checkpoints (quest accepted/completed, story chapter advance, weapon upgrade, boss defeat, and region transitions with 45s cooldown) and every 3 minutes (`180s`) during gameplay — never every frame.

### Two Game Modes (Story & Survival / Adventure) with Separate Cloud Saves
- **Mode Selection Menu (`client/index.html`, `client/js/authClient.js`, `client/js/worldLife.js`)**:
  - After login (and on the Start Menu), players choose between **1. Story Mode** and **2. Survival / Adventure**, each with its own **New** and **Continue** controls and separate `(userId, mode)` MongoDB save document (`server/models/GameSave.js`, `server/routes/save.js`).
- **Mode 1 — Story (`client/js/modes.js`)**:
  - **4 Ordered Chapters + Epilogue** with cinematic text cutscenes (`#cutscene-overlay`), NPC quests, sequential bosses (**Ruins Patrol**, **Forest Shadow Stalker**, **Desert Obsidian Brute**, **Summit Obsidian Brute**, and **Malakor, Iron Sovereign**), and chapter-ordered unlocks: start with Sword (`[1]`), unlock Bow (`[2]`) & Warhorse after Ch.1, Spear (`[3]`) & Two-Horse Chariot after Ch.2, Double Swords (`[4]`) & Flying Wooden Bird after Ch.3.
- **Mode 2 — Survival / Adventure (`client/js/modes.js`, `client/js/enemies.js`)**:
  - Free exploration with all weapons and rides unlocked, **Hunger** HUD bar (`[U]` Eat Ration), material gathering & crafting (`[K]`: Travel Rations, Arrows, Bird Fuel, Vitality Tonic), **3D Camp Building** (**Campfire**, **Traveler Tent**, **Wooden Palisade Wall**, **Beacon Watchtower** saved in MongoDB + Rest Until Dawn), and **Night Fury** enemies (`1.45x` damage, `1.28x` chase speed, `1.4x` notice range + bonus night loot).

### Expanded 1200×1200 World, Dynamic Chunk Streaming, Object Pools & FPS HUD
- **Dynamic Chunk Loading/Unloading & Object Reuse (`client/js/world.js`, `client/js/worldExtras.js`)**:
  - Expanded the world from `440×440` (`worldHalfSize: 220`) to `1200×1200` (`worldHalfSize: 600`, `playableRadius: 560`) across a `20×20` grid of `60×60` chunks.
  - Dynamically loads nearby chunks (max `2` queued builds per frame for smooth motion) and unloads distant chunks beyond `chunkUnloadRadius` — returning terrain tiles (`terrainTilePool`), water tiles (`waterTilePool`), prop meshes (`_meshPool`), and groups (`_groupPool`) for reuse with shared GPU geometries/materials and spatial collider cleanup.
- **Rivers, Bridges, Roads, Caves, Temples, Ruins, Towns & Fast Travel**:
  - Added winding **Silverflow River** & **Frostmelt River** with 4 road **Timber & Stone Bridges**, connected **10-segment Kingdom Road Network**, **3 Explorable Caves** (**Crystal Grotto**, **Frostpeak Cavern**, **Shadow Hollow**), **3 Grand Temples** (**Sun Temple**, **Moonlight Temple**, **Skywatch Temple**), **5 Outer Ruin Complexes**, and **2 Frontier Towns** (**Riverford Town** with Ferryman Corin & **Highwatch Town** with Ranger Astrid).
  - Added **12 Fast-Travel Waystones** (`[N]` modal & minimap markers) that teleport player + active mount and immediately stream destination chunks.
- **Pooled Wildlife & Live FPS Counter (`client/js/wildlife.js`, `client/js/main.js`, `client/js/ui.js`)**:
  - Added a reusable 22-actor pool of **Deer**, **Boars**, **Foxes**, and soaring **Sky Hawks** recycling around the player, plus a live `#fps-counter` showing rolling FPS and active chunk count alongside an upgraded minimap drawing rivers, roads, and waystones.

### Ancient Architecture, Weapons, Clothing & Open-World Polish (`CREDITS.md`)
- **Historical Weapon & Armor Silhouettes (`client/js/player.js`)**:
  - Added a shoulder bronze *fibula* clasp for the *chlamys* cloak, segmented *lamellar* waist tassets, and bronze shin *greaves* on the hero.
  - Upgraded weapon meshes to a crescent-guard leaf-shaped Bronze Age sword, 3-stage recurve composite bow with reflex tips, *sauroter* butt-spiked spear, and forward-curved *kopis* twin blades.
- **Monumental Ancient Architecture & Storytelling Vignettes (`client/js/world.js`, `client/js/worldExtras.js`)**:
  - Added crenellated merlon battlements & cyclopean corner boulders to `Fortified City`, monumental stepped ziggurat staircases to all 3 Temples, Minoan inverted terracotta columns to **Moonlight Temple**, multi-arch stone **Aqueduct Arcades**, **Road Milepost Cairns**, and roadside **Ruined-Cart Vignettes**.
- **Regional NPC Garb & Inspectable Lore Shrines (`client/js/worldLife.js`, `client/js/state.js`, `client/js/ui.js`)**:
  - Differentiated NPCs with desert *keffiyeh* (Tariq), crested bronze helm & cuirass (Sera), leather forge apron (Bram), *himation* shawl (Rowan), and ranger quivers (Lyra/Astrid).
  - Placed 6 inspectable (`[T]`) **Ancient Lore & Relic Steles** at caves and temples (`+60 Gold` & `+2` biome crafting materials per shrine).
- **Attribution & Licenses (`CREDITS.md`)**: Recorded all procedural original assets, open-source libraries, licenses, and historical inspirations.

### Survival / Adventure Multiplayer (Socket.IO)
- **Authenticated Room Server (`server/multiplayer/rooms.js`, `server/index.js`)**:
  - Added Socket.IO (`socket.io ^4.8.4`) attached to the HTTP server and sharing Express session cookies (`io.engine.use(sessionMiddleware)`), blocking unauthenticated users from connecting, creating/joining rooms, or chatting.
  - Supports **6-character room codes** (`room:create`, `room:join`, `room:leave`) capped at **4 players per room** for **Survival / Adventure** mode, with automatic host promotion and cleanup on `disconnect`.
  - **Server-Authoritative Health & Damage**: Server validates attack cooldowns, proximity, blocking/dodge frames, and weapon upgrade multipliers for PvP (`combat:melee_hit`, `combat:projectile_hit`), PvE damage (`combat:pve_hit`), healing/starvation/respawn (`player:action`), and broadcasts `player:damaged`, `player:health`, `player:died`, and `player:respawned`.
- **3D Remote Players, Mounts, Combat, Nameplates & Chat (`client/js/multiplayer.js`, `client/js/player.js`, `client/js/mounts.js`, `client/js/modes.js`, `client/js/ui.js`)**:
  - Synchronizes remote heroes with distinct cloak colors, weapons (Sword & Shield, Bow, Spear, Double Swords), slash arcs, thrown spears/arrows, camp structures, host Day/Night time, and active mounts (**Horse**, **Two-Horse Chariot**, **Flying Wooden Bird**).
  - Projects floating 2D nameplates (`#mp-nameplate-layer`) with player names, mount tags, and live server health bars, plus an in-game Room Chat box (`[Enter]`).

### Unified Item Catalog & Server Ownership Control (`client/js/catalog.js`)
- **Single Catalog Data File (`client/js/catalog.js`)**:
  - Consolidated every existing weapon (`sword`, `bow`, `spear`, `dualswords`), spell registry (`SPELL_CATALOG`), vehicle (`horse`, `chariot`, `bird`), and upgrade recipe (`CATALOG_UPGRADE_RECIPES`) with full combat/movement stats, Story mode unlock chapter/requirement, and Survival mode unlock level.
  - Refactored `client/js/config.js`, `client/js/modes.js`, `client/js/player.js`, `client/js/mounts.js`, `server/multiplayer/rooms.js`, and `server/utils/saveValidation.js` to read from `client/js/catalog.js` with zero duplicated definitions.
- **Server-Controlled Ownership & Legacy Save Compatibility (`server/utils/saveValidation.js`, `server/routes/save.js`, `server/models/GameSave.js`, `server/multiplayer/rooms.js`)**:
  - Server computes & stores authoritative `ownership` (`weapons`, `spells`, `vehicles`) and `survival.level` on `PUT /api/save`, `GET /api/save`, `GET /api/save/ownership`, `GET /api/catalog`, and Socket.IO multiplayer rooms — rejecting tampered unowned equips while cleanly backfilling and preserving older Story/Survival saves.

### Magic System, Mana Bar, Cooldowns, VFX, Sounds & Upgrades (`client/js/magic.js`)
- **Six Spells Defined in `SPELL_CATALOG` (`client/js/catalog.js`)**:
  - **Fireball (`[5]`)**: Blazing projectile with flame trail and AoE blast (`42 DMG`, `22 Mana`, `2.2s` cooldown; unlocks Story Ch.1 / Survival Lv.1).
  - **Ice Freeze (`[6]`)**: Expanding frost nova with ice shards that damages and freezes enemies / chills PvP foes (`22 DMG`, `3.5s` freeze, `24 Mana`, `5.0s` cooldown; unlocks Story Ch.2 / Survival Lv.1).
  - **Lightning Strike (`[7]`)**: Calls a jagged sky bolt down onto the aimed target/point (`64 DMG`, `34 Mana`, `6.0s` cooldown; unlocks Story Ch.4 / Survival Lv.1).
  - **Healing (`[8]`)**: Restorative emerald-gold aura healing caster health (`+38 HP`, `28 Mana`, `7.0s` cooldown; unlocks Story Ch.1 / Survival Lv.1).
  - **Arcane Shield (`[9]`)**: Shimmering rune dome reducing incoming melee, ranged, and spell damage (`-60% DMG` for `5.5s`, `25 Mana`, `8.0s` cooldown; unlocks Story Ch.3 / Survival Lv.1).
  - **Wind Dash (`[0]`)**: High-speed forward wind burst with short invulnerability frames and ring trails (`26 SPD`, `0.36s`, `16 Mana`, `2.8s` cooldown; unlocks Story Ch.2 / Survival Lv.1).
- **Mana Bar, Spell Bar, Audio & Upgrades (`client/index.html`, `client/js/ui.js`, `client/js/audio.js`, `client/js/worldLife.js`)**:
  - Added HUD **Mana Bar** (`100` max, passive regen), clickable 6-slot Spell Bar with live cooldown counters (`[5]`–`[0]` select, `[Z]` cycle, `[X]` cast), procedural Web Audio spell SFX, and Lv. 1–4 **Spell Upgrades** inside the Journal & Forge (`[I]`) persisted in MongoDB (`mana`, `spells.active`, `spells.levels`).
- **Server-Authoritative Multiplayer Magic (`server/multiplayer/rooms.js`, `client/js/multiplayer.js`)**:
  - Server tracks and regenerates `player.mana`, enforces per-spell cooldowns and `ownership.spells` on `spell:cast`, validates `fireball` impacts via `spell:impact`, applies upgraded `spellLevels` power and `Arcane Shield` mitigation, allows `Wind Dash` speed windows, and syncs spell VFX & sounds across the room.

### Arsenal Expansion (Part 1): Battle Axe, War Hammer & Weapon Wheel
- **Weapon Wheel (`[Tab]`, `client/index.html`, `client/js/ui.js`)**:
  - Hold `Tab` (or click **Weapon Wheel [Tab]**) to open a dynamic radial SVG Weapon Wheel driven by `VALID_WEAPON_IDS`, displaying unlock state, upgrade level, and live scaled stats on hover/click.
- **Battle Axe (`axe`)**:
  - Bearded crescent axe (`client/js/player.js`) with **Cleave** (`30 DMG`, `0.48s`) and **Armor Sunder** (`56 DMG`, `0.80s` heavy swing that breaks through frontal Sword Shield blocks in PvP multiplayer). Unlocks Story Ch.2 / Survival Lv.1; upgrades Lv. 1–4 in Journal & Forge (`[I]`).
- **War Hammer (`hammer`)**:
  - Heavy iron maul (`client/js/player.js`) with two-handed braced **Crush** (`36 DMG`, `0.62s`) and **Seismic Slam** (`62 DMG`, `4.4` AoE 360° ground shockwave ring, rumble SFX, and multi-target knockback). Unlocks Story Ch.3 / Survival Lv.1; upgrades Lv. 1–4 in Journal & Forge (`[I]`).
- **Queued Next (Part 2 — after testing)**: Dagger, Crossbow, Throwing Knives, Chakram, Whip, Magic Staff, and Fire/Ice/Poison Arrows.

### Vehicles Expansion (Vehicle 1 of 6): Desert Dromedary Camel (`camel`)
- **3D Model & Pacing Gait (`client/js/mounts.js`)**:
  - Code-built sandy dromedary camel with single hump, curved neck, nomad crimson-gold saddle blanket, twin leather packs, and padded desert feet (`buildCamelModel`, `animateCamelParts` pacing gait + side sway). Spawns near Ancient Courtyard `(11.5, 7.5)` and appears on minimap (`#e6b868`).
- **Mount, Dismount, Speed & Desert Handling (`[G]`)**:
  - Press `G` to mount/dismount cleanly with obstacle & mount-to-mount collision (`resolveEntityCollisions`, `pushCircleOutOfObstacles`, `separateCharacters`).
  - Uses weighted steering (`turnRate: 6.5`) and momentum acceleration, half Warhorse stamina drain (`5.5`/s), `8.8` jump speed, and **Desert Stride** (`+35%` speed boost inside Scorched Desert dunes; unlocks Story Ch.2 / Survival Lv.1). Persisted in MongoDB `rides.camel` and synced in Survival Multiplayer.

### Vehicles Expansion (Vehicle 2 of 6): Armored War Elephant (`elephant`)
- **3D Model & Howdah (`client/js/mounts.js`)**:
  - Code-built heavy slate-grey War Elephant with broad flapping ears (`leftEar`/`rightEar`), articulated swinging trunk (`trunkPivot`), curved ivory tusks with gold bands, crimson-gold royal howdah platform (`y + 2.48`), and bronze-ankleted pillar legs (`buildElephantModel`, `animateElephantParts`). Spawns near West Courtyard `(-11.5, 12.5)` and appears on minimap (`#8ca0b8`).
- **Mount, Dismount, Trample & Earth Stomp (`[G]` / `[Shift]` / `[Space]`)**:
  - Press `G` to mount/dismount with heavy collision radius (`1.42`), wide momentum steering (`turnRate: 2.2`, `walkSpeed: 5.6`), and `Shift` **Trample Charge** (`11.8` top speed, `48` impact damage on enemies, `14.0`/s stamina drain).
  - Press `Space` while mounted to unleash **Earth Stomp** (`52` AoE damage, `5.0` radius, `2.4s` cooldown, `22` stamina, seismic ring + slam SFX).
  - Elevated howdah melee reach (`+0.55`) & vertical attack tolerance (`3.8`), catalog camera boost (`+4.4` dist / `+1.45` height), unlocks Story Ch.3 / Survival Lv.1, persisted in `rides.elephant`, and synced/validated in Survival Multiplayer.
- **Queued Next (one at a time after testing War Elephant)**: Boat (with navigable Rivers & Lake), Ox Cart, Giant Eagle, and Flying Carpet.

### Dynamic Story Mode Expansion & New Item Tutorial (Chapter 1 Built)
- **Basic Sword Only Start (`client/js/catalog.js`, `client/js/worldLife.js`)**:
  - Story Mode Chapter 1 now starts with **only Basic Sword & Shield (`sword`)** (`0` spells, `0` vehicles, `1` weapon) while keeping older saves compatible via `resolveOwnedCatalogItems` legacy preservation.
- **Catalog-Driven 12-Chapter Story Engine (`client/js/catalog.js`, `client/js/modes.js`, `client/js/state.js`, `server/utils/saveValidation.js`, `server/models/GameSave.js`)**:
  - Expanded Story progression into **12 chapters + Epilogue (`Ch. 13`)** using `STORY_CHAPTER_TEMPLATES`, `getDynamicStoryPlan()`, `getStoryChapterBounds()`, and `refreshDynamicStoryChapters()`.
  - Adding or removing any weapon, spell, or vehicle in `client/js/catalog.js` automatically updates Story chapter unlocks, chapter count/bounds, cutscenes, objectives, HUD hints, tutorials, and server save validation.
  - Low-level companion utility items (`Healing [8]` in Ch.1, `+2 Sun Wood` in Ch.2, `Ice Freeze [6]` in Ch.4, `Arcane Shield [9]` in Ch.8) unlock free alongside main quest/boss rewards.
- **Chapter 1 Complete & "New Item" Tutorial UI (`client/index.html`, `client/style.css`, `client/js/modes.js`, `client/js/ui.js`)**:
  - Completing **Chapter 1 — Shadows Over Courtyard** (`2` Courtyard defeats) advances to Chapter 2, unlocks **Ancient Bow (`bow`)** + free low-level **Healing (`heal`)** (`+10 Arrows`, `+75 Gold`, `+1 Ore`), plays the chapter cutscene, and pops up `#item-tutorial-overlay` with stats, controls, tactical tip, and one-click **Equip & Try Now**.
- **Queued Next (Chapter by Chapter)**: Build/polish Chapter 2 (**Timber & Steeds** -> `horse`), Chapter 3 (**Grotto Flame Guardian** -> `fireball`), Chapter 4 (`axe` + `freeze`), and subsequent chapters & bosses one at a time.

### Frontier World Expansion (Region 1 of 7): Snowcrest Highlands (`snowmountains`)
- **Expanded Outer Bounds (`client/js/config.js`, `client/js/world.js`, `server/utils/saveValidation.js`)**:
  - Expanded kingdom map bounds from `1200×1200` (`worldHalfSize: 600`, `playableRadius: 560`) to **`1560×1560` (`worldHalfSize: 780`, `playableRadius: 735`)** across a `26×26` chunk grid (`chunkSize: 60`) while keeping active `chunkLoadRadius` (`185`) / `chunkUnloadRadius` (`245`) constant so FPS stays steady.
- **Snowcrest Highlands (`(380, -450)`, `client/js/world.js`, `client/js/worldExtras.js`, `client/js/ui.js`)**:
  - Added original Himalayan/Andean-inspired terraced **Snowcrest Cliff Monastery** (`buildSnowCrestMonastery`), alpine **Wind-Banner Prayer Cairns** (`buildPrayerCairn`), frozen **Glacier Ice Basin & Jagged Spires** (`buildGlacierBasin`), snow-covered pines, and procedural glacier spikes in `setupWildernessStreaming` — 100% chunk-loaded via pooled meshes/groups (`glacierIce`, `snowPine`, `monasteryRed`) and spatial chunk colliders.
  - Added kingdom road `[265, -255, 380, -450]` from Skywatch Temple, Fast-Travel Waystone `#snowmountains`, and minimap snow/glacier terrain shading.
- **Queued Regions (One at a time + FPS Check)**: Swamp, Volcano, Ocean, Islands, Underground Dungeons, Floating Sky Ruins.

### Friends System, Online Presence & Anti-Spam (`/friends`)
- **MongoDB Models & Presence (`server/models/Friendship.js`, `server/models/FriendNotification.js`, `server/presence.js`)**:
  - Added canonical `pairKey`-indexed `Friendship` schema (`pending`, `accepted`, `declined`, `blocked`, `blockedBy`, `declinedAt`) and persistent `FriendNotification` schema (`friend_request`, `friend_accepted`, `read`).
  - Added live presence tracking combining authenticated Socket.IO connections (`inRoom` multiplayer room detection) and `/api/friends/heartbeat` + `/api/auth/me` activity heartbeats.
- **Permissions & Anti-Spam Backend (`server/routes/friends.js`, `server/index.js`, `server/multiplayer/rooms.js`)**:
  - Added `/api/friends` routes for username prefix search (hides emails & users who blocked the searcher), send/accept/decline/cancel requests, remove friends, block/unblock users, and read/mark notifications.
  - Enforces server-side ownership/role permissions (`403` if sender tries to accept, recipient tries to cancel, third party modifies friendship, or blocked user tries to unblock) plus multi-layer anti-spam (`express-rate-limit` 10 requests/15min, 20 max pending outgoing requests, and 5-minute cooldown after decline).
- **Dedicated `/friends` Page & In-Game Badge (`client/friends.html`, `client/js/friendsPage.js`, `client/auth.css`, `client/js/authClient.js`)**:
  - Built the `/friends` page with live search, request controls, online/multiplayer/offline status dots, block management, unread notification alerts + `Mark All Read`, Socket.IO push updates, and live `Friends` badge links in the Start & Pause menus.

### Private Friend Survival Parties (Co-op Up to 4 Players)
- **Private Invite-Only Rooms (`server/multiplayer/rooms.js`, `client/js/multiplayer.js`)**:
  - Added **Host Private (Friends)** (`privateFriendsOnly: true`, max `4` players) rejecting any uninvited user attempting to join by room code (`"Only invited friends can join"`).
  - Online accepted friends list (`party:online_friends`), permission-verified invites (`party:invite`, blocked/offline/non-friend rejected), and floating invite alerts (`#mp-invite-popup`) with **Join Party** / **Decline** (`party:respond_invite`; declined invites are revoked).
- **Party List, Shared Quests, Co-op Revive & Disconnect Grace (`server/multiplayer/rooms.js`, `client/js/multiplayer.js`, `client/index.html`, `client/js/enemies.js`, `client/js/worldLife.js`, `client/js/ui.js`)**:
  - Added HUD **Party Panel (`#mp-party-panel`)** displaying live 4-player party roster, HP bars, `DOWNED` / `DISCONNECTED` badges, online-friend `+ Invite Friends` drawer, and **Room Chat** announcements.
  - Added server-synced **Shared Party Quests** (`Borderland Defense`, `Fellowship Stockpile`, `Champions of the Wilds`) advancing together on party enemy kills & material pickups and granting shared gold/heal/mana/ration rewards.
  - Added proximity-checked **Revive Teammate (`[R]` / `party:revive`)** restoring downed allies in-place at `50 HP` / `35 Mana` with `1.5s` spawn grace, plus a **60-second Disconnect Reconnect Window** (`disconnectedPlayers`) preserving position, HP, cloak color, and invite access on drop.

### Polish Pass — #1 Hit Feedback
- **Micro Hit-Stop (`client/js/effects.js`, `client/js/main.js`, `client/js/enemies.js`, `client/js/player.js`, `client/js/multiplayer.js`)**: Added `35–52ms` `hitStopTimer` freeze frames on heavy strikes, headshots, enemy defeats, boss slams, and shield blocks while keeping multiplayer networking, camera shake, floating numbers, and particle bursts fluid.
- **3D-Projected Floating Damage & Combat Callouts (`client/index.html`, `client/style.css`, `client/js/effects.js`)**: Added `#floating-damage-layer` rendering scale-popped, color-coded floating numbers (`normal`, `heavy`, `headshot`, `player`, `block`, `dodge`) across solo PvE, arrows/spells, and multiplayer PvP.
- **Directional Damage Vignette & Parry Shockwaves (`client/index.html`, `client/style.css`, `client/js/effects.js`, `client/js/ui.js`)**: Added `#damage-direction-indicator` rotating relative to camera yaw toward incoming threats (`triggerDirectionalHit`) and `spawnParryBurst` adding a fast cyan shock ring + sparks on shield blocks.

### Polish Pass — #2 Settings
- **Dedicated Settings Modal (`client/index.html`, `client/style.css`, `client/js/worldLife.js`, `client/js/state.js`)**: Added `#settings-overlay` accessible from Start (`#start-settings-btn`), Pause (`#pause-settings-btn`), and dismissed with `Esc`, featuring Graphics presets (`Low`/`Medium`/`High`), **FOV** slider (`50°–85°`), **Show FPS Counter**, **Sound Enabled**, **SFX Volume** (`0–100%`), **Music Volume** (`0–100%`), **Mouse Sensitivity** (`0.3×–2.5×`), **Invert Y-Axis**, **Camera Screen Shake**, **Floating Damage Numbers**, and **Reset Defaults**.
- **Live Gameplay & Persistence Integration (`client/js/audio.js`, `client/js/ui.js`, `client/js/player.js`, `client/js/effects.js`, `client/js/main.js`)**: Validated, clamped, and persisted preferences in `localStorage` (`aethelgard_graphics_v1`), scaling Web Audio gain dynamically, applying sensitivity/invert-Y/FOV live to camera orbit & projection, and gating screen shake, floating damage numbers, and the FPS counter.

### Polish Pass — #3 Camera
- **Spring-Damper Follow, Scroll Zoom & Landing Dip (`client/js/state.js`, `client/js/player.js`, `client/js/ui.js`)**: Smoothed camera pivot tracking (`camState.smoothTarget`, with automatic snap reset on teleports/fast travel > `10m`), interpolated mouse-wheel zoom (`camState.targetDistance`), and added a subtle physical landing dip when touching down from jumps.
- **Box + Cylinder Collision & Asymmetric Recovery (`client/js/player.js`)**: Upgraded `resolveCameraColliderDist` to 16 ray steps handling terrain, `box` walls, and `cylinder` pillars/trees with fast pull-in (`26/s`) and smooth ease-out (`8/s`).
- **Combat Target Lock-On & Mount Auto-Follow (`client/js/player.js`, `client/js/ui.js`, `client/style.css`)**: Added `toggleTargetLockOn` on **Middle-Click** (or `Q` with melee/spear weapons), framing locked enemies smoothly with a golden `.enemy-hud-item.locked` indicator, plus gentle mount/vehicle rear-framing that yields immediately to manual mouse movement.

### Polish Pass — #4 Music
- **Adaptive Procedural Music Engine (`client/js/audio.js`, `client/js/main.js`, `client/js/worldLife.js`)**: Added Web Audio `MusicEngine` and `resolveMusicTheme()` sharing `SoundFX`'s unlocked `AudioContext` through a smooth low-pass filter and gain bus (`musicVolume * 0.22`, auto-ducked to `45%` on Start/Pause menus).
- **8 Dynamic Musical Themes**: Crossfades seamlessly between `menu`, `explore` (D Dorian lute/harp), `desert` (Hijaz + light frame drum), `snow` (crystalline shimmer), `night` (nocturnal pentatonic), `combat` (116 BPM war motif + drums), `boss` (132 BPM double-drum clash near Malakor), and `victory` (F Lydian resolution), controlled live by the `Music Volume` and `Sound Enabled` settings.

### Polish Pass — #5 Animations
- **Hero Rig, Airborne & Guard Blending (`client/js/player.js`)**: Exposed `headGroup` on `buildHeroVisual` parts for camera-pitch head tracking and idle breathing; added distinct rising vs. falling jump/cape poses, subtle sprint stride roll (`visual.rotation.z`), smooth `blendRot`/`blendVal` stance transitions (eliminating instant 1-frame snaps on shield block, bow aim, and attack recovery).
- **Eased Attack Arcs & Enemy Stride Damping (`client/js/player.js`, `client/js/enemies.js`)**: Applied `easeInOutQuad` anticipation and `easeOutCubic` strike curves across Sword, Spear, Dual Swords, Axe, and War Hammer combos; upgraded enemy `PATROL`/`CHASE`/`DEAD` with frame-rate-independent damping, chase hunch, torso stride sway, and eased collapse.

### Polish Pass — #6 Enemy AI
- **Squad Alerts, Separation & Role Tactics (`client/js/enemies.js`)**: Added `alertNearbyAllies()` (`14m` radius pack wake-up on aggro or damage), soft enemy-to-enemy separation (`computeEnemySteerDir` within `2.4m`), tactical attack spacing (Guardians circle-strafe rather than simultaneous-frame stacking), **Shadow Stalker** diagonal flanking + lunge bursts (`1.75×`), **Obsidian Brute** cleave step-ins with slower windup tracking so dodges punish misses, and obstacle wall-sidestepping (`_sideStepTimer`).
- **Predictive Archer Lead & Lateral Strafe (`client/js/enemies.js`)**: Added `predictLeadTarget()` estimating player XZ velocity to lead ballistic arrows (`<= 0.85s` lead) plus lateral strafing during `ATTACK_RECOVER` (`0.58×` move speed).

### Polish Pass — #7 Boss Fights
- **3-Phase Sovereign Progression (`client/js/enemies.js`)**: Added `getBossPhase()` (`Phase I: Iron Guard` `>65% HP`, `Phase II: Molten Fury` `<=65% HP`, `Phase III: Sovereign's Wrath` `<=30% HP`) with phase-transition shockwave bursts, scaled movement/windup cadence (`1.12×` / `1.22×`), and uninterrupted heavy windups.
- **Boss Signature Moves & Punish Openings (`client/js/enemies.js`)**: Added **Sovereign Charging Smash** (amber `0.62s` telegraph -> `15.5 m/s` lunge dash), expanded **Volcanic Ground Slam** (`6.4m` radius in Phase 3), and **3-Bolt Fan Barrage** (`±0.22 rad` spread in Phase 3), followed by `1.12s` recovery openings for dodgers.
- **Phase-Reactive Boss HUD (`client/index.html`, `client/style.css`, `client/js/ui.js`)**: Added `#boss-phase-badge`, glowing `30%`/`65%` phase threshold markers on `.boss-bar-track`, and dynamic `.phase-2`/`.phase-3` ember border accents.

### Polish Pass — #8 Menus
- **Pause Layout & Live Quick Stats (`client/index.html`, `client/style.css`, `client/js/worldLife.js`)**: Upgraded `#pause-overlay` with a 2-column `.pause-actions-grid`, live `#pause-quick-stats` pills (Health, Gold, Defeated, Region via `renderPauseQuickStats()`), and a two-click non-blocking leave confirmation guard (`handlePauseLeaveClick()`).
- **Responsive Scrolling, Entrance Animation & Keyboard Nav (`client/style.css`, `client/js/ui.js`)**: Added `menuCardEnter` animations, `92vh` max-height scroll protection, hover elevation on mode cards, `:focus-visible` outlines, and `ArrowUp`/`ArrowDown` menu button cycling on Start and Pause screens.

### Polish Pass — #9 Tutorial
- **5-Step Interactive Basics Tutorial (`client/js/modes.js`, `client/js/state.js`, `client/index.html`, `client/style.css`)**: Added a non-blocking `#onboarding-tutorial` banner guiding new players through `Move & Sprint`, `Camera & Lock-On`, `Sword Combat`, `Block & Dodge Roll`, and `Quests & Journal`, with progress dots, smart out-of-order step tracking, `+25 Gold` completion bonus, and a `Skip` button (`aethelgard_onboarded_v1`).
- **Live Gameplay Triggers & Replay (`client/js/main.js`, `client/js/player.js`, `client/js/ui.js`, `client/js/worldLife.js`)**: Automatically launches after Chapter 1 opening cutscene (or Survival start) for new players, hides cleanly while modals are open, and adds **Replay Tutorial** inside `#settings-overlay`.

### Polish Pass — #10 Controller Support
- **Web Gamepad API Module (`client/js/gamepad.js`, `client/js/state.js`, `client/js/main.js`)**: Added `initGamepad()`, `pollGamepad()`, `applyStickDeadzone()` (`0.16` quadratic deadzone), and `registerGamepadHooks()` supporting standard dual-stick movement, camera orbit (honoring sensitivity & Invert Y), edge-triggered combat (`RB`/`RT` attacks, `LT` block/aim/spear release, `A` jump/climb, `B` roll/descend, `X` interact/mount, `Y` spell, `LB` weapon cycle, `D-Pad` spells/journal/whistle, `L3` sprint toggle, `R3` lock-on, `Start` pause), and Start/Pause menu navigation.
- **Mount Analog Steering, Rumble & Status Badge (`client/js/player.js`, `client/js/mounts.js`, `client/js/effects.js`, `client/index.html`, `client/style.css`)**: Merged controller analog sticks into foot movement, Horse, Camel, Elephant, Chariot, and Bird flight steering; wired `pulseControllerHaptics()` rumble into `triggerHitStop()`, and added `#gamepad-status-badge` inside `#controls-panel`.

### Reusable Instanced Dungeon System (`client/js/dungeons.js`)
- **Rank Scaling (`E, D, C, B, A, S`)**: Defined `DUNGEON_RANKS` driving recommended level (`1`–`16`), enemy HP/damage multipliers (`0.75×`–`3.0×`), arena dimensions (`28×44` up to `62×102`), foe count (`3`–`15`, mini-bosses on `C`–`S`), and rank rewards.
- **Separate Map Load/Unload (`enterDungeon` / `exitDungeon`, `client/js/world.js`)**: Entering a gate snapshots and hides overworld enemies/actors, unloads all overworld chunks (`unloadAllWorldChunks()`), switches terrain floor & fog cleanly, and spawns the standalone dungeon hall + `isDungeonCollider` obstacles; leaving disposes all dungeon geometry/materials/colliders and re-streams the overworld at the gate entrance.
- **Glowing Gate Portal, Recommended-Level Warning, Timer, Clear Screen & Save Point (`client/index.html`, `client/style.css`, `client/js/ui.js`, `client/js/worldLife.js`)**:
  - Built rotating 3D portal gates (`createDungeonGates()`), `#dungeon-gate-overlay` recommended-level warning modal, `#dungeon-hud` countdown timer (`formatDungeonTime()`), `#dungeon-clear-overlay` clear-reward screen, and glowing **Save Point Obelisks** outside and inside the dungeon entrance (`saveGameToCloud` always stores safe overworld return coordinates).
  - Placed **1 simple test dungeon**: **Sunken Trial Vault** (`trial_vault_e`, **Rank E**, `180s` timer) at `(38, 22)` east of the Ancient Courtyard with a diamond marker on the minimap.

### Dungeon Type 1 of 10: Ashen Stone Crypt (`stone_crypt_d`, Rank D)
- **Randomized Multi-Room Layout (`client/js/dungeons.js`)**: Located at `(-62, -48)` northwest of the Courtyard; every visit runs `generateCryptLayout()` with a fresh seed to vary pillar patterns, sarcophagus placement, floor spike trap grids, and which crypt wings hold the **2 Golden Skeleton Keys**.
- **Skeleton Warriors, Marksmen & Crypt Boss (`client/js/enemies.js`, `client/js/ui.js`, `client/js/audio.js`)**: Added `createSkeletonEnemy()` with bony ribcage/skull/eye-socket rigs for **Crypt Skeletons**, **Skeleton Marksmen**, and **Bone Warden Vaelkar** (`isDungeonBoss: true`, hooked into Boss HUD and Boss Music without triggering Story Finale).
- **Floor Spike Traps & Locked Sanctum Door (`client/js/dungeons.js`, `client/js/main.js`, `client/index.html`)**: Added 3-phase timed floor spike traps (`1.6s` idle -> `0.75s` amber telegraph -> `0.75s` crimson spikes calling `damagePlayer`) plus a barred **Iron Sanctum Door** unlocked after gathering `2 / 2` Crypt Keys (`#dungeon-extra-hud` tracker).

### Dungeon Type 2 of 10: Silk-Web Hollow (`spider_cave_c`, Rank C) & Oath / Echo Foundation
- **Randomized Webbed Cavern (`client/js/dungeons.js`)**: Located at `(-138, -118)` deep inside Whispering Forest; `generateSpiderCaveLayout()` varies stalagmites, **5 Sticky Web Pools** (`webSlowTimer`, break free with Dodge Roll `[C]` or clear temporarily with heavy strikes / Fireball), and **3 Hanging Ambush Cocoons** (`ambushNodes`) that drop dormant **Chitinous Silt-Crawlers** when approached.
- **Original Cavern Foes & Boss (`client/js/enemies.js`, `client/js/ui.js`)**: Added `createSpiderCaveEnemy()` for **Chitinous Silt-Crawlers** (scuttling 6-legged bronze/slate constructs firing slowing *Silk Tether Globs* via `spawnWebGlobProjectile()`) and **Khareth, the Weaver of Ash** (`spider_boss`, `isDungeonBoss: true`, Phase II hatches `2` *Ash-Brood Crawlers* + Threadline Dash, Phase III *Cinder-Fang Slam* & 3-glob fan).
- **Oath Rank, Hidden Veiled Thresholds & Oath-Bound Echo Allies (`client/js/oath.js`, `server/models/GameSave.js`, `server/utils/saveValidation.js`)**:
  - Defeating dungeon & world enemies grants **Oath XP** (`Lv.1`–`Lv.20`: `+6%` Damage, `+8%` Mana/Stamina Regen per rank, and `1`–`4` Ally Command Slots) and drops **Echo Embers** while binding defeated enemy archetypes (`sentinel`, `skeleton`, `archer`, `silt_crawler`, `guardian`, `stalker`, `brute`, `crypt_boss`, `spider_boss`).
  - Press `[Y]` (or click **Summon Echo [Y]**) to summon/recall bronze-and-aether **Oath-Bound Echo Allies** that fight alongside you in both dungeons and the overworld (`[I]` Journal manages your Warband loadout, persisted in MongoDB).
  - Clearing dungeons can fracture open a crimson-gold **Veiled Threshold** (`refs.veiledGate` — hidden higher-rank dungeon whose exit portal stays locked until cleared for `2x` Oath XP & bonus Embers).

### Dungeon Types 3–10 Completed (`client/js/dungeonWorlds.js`, `client/js/dungeonMonsters.js`, `server/routes/leaderboard.js`)
- **#3 Sunken Flooded Temple (`flooded_temple_c`, Rank C, `(158, 4)`)**: Swimming pool zones (`SWIMMING` speed reduction), riding the **Ancient Bronze Ferry Skiff** across the canal (`onDungeonBoat`), turning `3 / 3` **Floodgate Valves (`[T]`)** to drain the sanctum & raise the bridge, against **Silt-Dredger Eelkin**, **Mire-Bell Toadkin**, and **Thalassor, Tide-Crown Automaton**.
- **#4 Caldera Fire Forge (`fire_forge_b`, Rank B, `(168, 134)`)**: Molten lava pit (`16` burn DMG), **3 Moving Crucible Platforms** carrying the player across the chasm, **Cinder-Kettle Automatons**, and **Ignis-Vael, Brass Kiln-Warden**.
- **#5 Frostveil Ice Fortress (`ice_fortress_b`, Rank B, `(315, -415)`)**: Low-friction **Slippery Ice Floors** (`onIceFloor`), cyclical **Freezing Gale Winds** (`6 HP/s` drain unless sheltering near glowing **Hearth Braziers**), **Rime-Horn Stalkers**, and **Glacier Warden Skarveth**.
- **#6 Sunspire Sky Ruins (`sky_ruins_a`, Rank A, `(298, -228)`)**: Open sky chasm (`skyState` respawn warp on fall `-18 HP`), floating marble islands, moving sky platforms, and hovering flying **Aether-Plume Seraphons** & **Solarius, Sky-Archon** (`isFlyingEnemy`).
- **#7 Refracted Mirror Maze (`mirror_maze_a`, Rank A, `(-222, -258)`)**: Randomized `4` Reflective Mirror Portals (`3` looping **Fake Mirror Rooms** spawning mirage ambushes + `1` **True Hidden Exit** marked by a faint Golden Prism clue), guarded by **Prism-Backed Harriers** and **Refracted Arbiter Nyxar**.
- **#8 Umbral Shadow Realm (`shadow_realm_a`, Rank A, `(-238, 256)`)**: Near-pitch darkness (`fog.density: 0.045`), `3` **Solar Braziers (`[T]`)** light puzzle that clears fog & dispels boss **Shadow Shroud**, plus weapon-copying **Umbral Husk-Bearers** and **Vesper-Mirage, Empty Mirror** (`copiesPlayerWeapon`).
- **#9 Sovereign Boss Tower (`boss_tower_s`, Rank S, `(0, -218)`)**: Floor-by-floor climb (`towerFloor`, `[T]` **Ascend Portal** upon clearing each floor) against **Rift-Forged Legionnaires** & **Pillar-Bound Heralds**, with **Voryn, the Astral Bell-Ringer** spawning every 5th floor (`Floor 5, 10, 15...`).
- **#10 Aethelgard Endless Trial (`endless_trial_s`, Rank S, `(0, 152)`)**: Escalating endless enemy waves with periodic boss waves, live wave/score tracking (`#dungeon-extra-hud`), MongoDB/server **Endless Trial Leaderboard** (`server/models/TrialScore.js`, `GET/POST /api/leaderboard/trial`), and `#leaderboard-overlay` summary modal.

### Hidden Relics, Secret Puzzles & Server-Verified Collection Book
- **10 Hidden Weapons & 8 Hidden Spells (`client/js/hiddenRelics.js`, `client/js/player.js`, `client/js/magic.js`)**:
  - **10 Hidden Weapons** stronger than standard gear, each with original lore & a combat special effect: **Solstice Dawnblade** (Solar Burn), **Rime-Cleaver Halberd** (Permafrost Freeze), **Helios Lance** (Sunflare Piercer), **Sirocco Twin-Fangs** (+8 Stamina siphon), **Crescent Moonblade** (extended 6m wave), **Storm-Caller Cleaver** (Chain Lightning), **Tide-Caller Trident** (+6 HP drain), **Caldera World-Maul** (6m Volcanic Slam), **Sovereign Rift-Fangs** (+5 Mana siphon), and **Zephyr Star-Bow** (weightless 56-speed free arrows + headshot splash).
  - **8 Hidden Spells** castable via **`[R]`** / HUD button once attuned: **Crimson Sepulcher Nova**, **Sunbeam Javelin**, **Shifting Sirocco**, **Starlight Barrage**, **Abyssal Maelstrom**, **Ashen Meteorfall**, **Aether Vortex**, and **Astral Time-Ward**.
- **Five Discovery Puzzle Types (`client/js/secrets.js`, `client/js/dungeons.js`, `client/js/enemies.js`)**:
  - **Breakable Cracked Walls** (`(-64, 52)` Sunken Cellar, Stone Crypt West Wall, Ice Fortress Glacier Wall): shattered via Heavy attacks, Hammer, Axe, or Fireball to uncover secret Relic Chests.
  - **Ordered Torch Sequence Puzzles** (`(86, -44)` Courtyard `E -> N -> W -> S` & `(148, 124)` Desert `N -> E -> S -> W`): wrong sequence resets all 4 torches.
  - **Night-Only World Bosses**: **Vaelen, Pale Moon Stalker** (`(-158, -118)`) and **Onyx-Maw Dread Construct** (`(164, 34)`) materialize exclusively between dusk and dawn (`isNightTime()`).
  - **Map Fragments -> Hidden Gates**: Recovering the **Torn Sea-Chart** (`flooded_temple`) and **Charred Spire Map** (`fire_forge`) unlocks golden **Hidden Abyssal Vault** (`(192, -162)`) & **Hidden Ember-Star Sanctum** (`(-198, -142)`) gates on the world & minimap.
  - **Three-Key Dungeon Vault Chest**: Requires **Vault Keys I–III** found across Stone Crypt, Silk-Web Hollow, and Flooded Temple to open the **Tri-Key Sovereign Chest** at `(0, 74)`.
- **Server Anti-Fake Recording & Collection Book (`server/models/DiscoveryLog.js`, `server/routes/discoveries.js`, `server/routes/save.js`, `client/index.html`, `client/js/worldLife.js`)**:
  - Dedicated **`GET /api/discoveries`** and **`POST /api/discoveries/claim`** verify puzzle order, cracked-wall breaks, night-only clock/location, server-stored Map Fragments, and all 3 server-stored Tri-Vault Keys before persisting to MongoDB (`PUT /api/save` strips any forged unverified `hiddenGear`).
  - Added **Collection Book (`#collection-overlay`)** masking undiscovered weapons/spells/lore as `"???"` while showing discovery hints until genuinely unlocked.

### Regional Dungeon Gate Placement & Boss-Spirit Ally System (`client/js/oath.js`, `client/js/dungeons.js`, `client/js/multiplayer.js`, `server/multiplayer/rooms.js`)
- **Spacious Biome Gate Placement (`client/js/dungeons.js`, `client/js/dungeonWorlds.js`)**: Placed all 11 main dungeon gates across Aethelgard by difficulty — easy starter gates right outside villages (`trial_vault_e` Rank E `(-60, 108)` by Sunlit Village, `stone_crypt_d` Rank D `(262, -12)` by Riverford Town), mid-tier Rank C gates in Whispering Forest & southern marshes (`spider_cave_c` `(-138, -118)`, `flooded_temple_c` `(228, 154)`), and high-rank B/A/S gates deep across outer frontiers (`fire_forge_b` `(298, 248)`, `ice_fortress_b` `(315, -415)`, `sky_ruins_a` `(375, -295)`, `mirror_maze_a` `(-342, -268)`, `shadow_realm_a` `(-368, 285)`, `boss_tower_s` `(0, -520)`, `endless_trial_s` `(0, 510)`).

### Dynamic Weather, Conditional Hidden Gates, Map Ranks & Dungeon Log (`client/js/world.js`, `client/js/dungeons.js`, `client/js/ui.js`, `client/js/worldLife.js`)
- **Weather & Conditional Hidden Gates (`HIDDEN_GATE_DEFS`)**: Added smooth dynamic weather (`clear` / `storm` / `blizzard`, `#weather-badge`) and 5 conditional hidden gates appearing only when requirements hold: **Quest-Gated** (*Moonfall Covenant Gate* at `(92, -178)` after `q3`), **Night-Only** (*Crescent Moonwell Rift* at `(-292, -172)` after dusk), **Bad-Weather-Only** (*Tempest-Bound Gale Vault* at `(332, -96)` during storms/blizzards), plus the 2 **Map-Fragment** gates.
- **Minimap Gate Ranks & Dungeon Log (`#dungeon-log-overlay`, `[;]`)**: Minimap renders color-coded Rank badges (`E`–`S`, with green cleared borders) and hides unmanifested conditional gates; **Dungeon Log** lists **Cleared Gates** (with best times), **Found Gates**, and **Hidden-Clue Gates** (persisted in MongoDB `GameSave.dungeonLog`), while `updateDungeons` culls & skips distant gates outside `landmarkDrawRadius` to keep `updateWorldStreaming` chunk loads smooth.
- **Boss Spirit Binding, Level Caps & Individual Leveling**:
  - Defeating Dungeon & World Bosses attempts a probabilistic **Spirit Binding Roll** (`50%–96%` chance by boss rank, player level, and rising `+12%` resonance pity per resist) to unlock original translucent boss-spirit silhouettes (`Vaelkar`, `Khareth`, `Thalassor`, `Ignis-Vael`, `Skarveth`, `Solarius`, `Nyxar`, `Vesper`, `Voryn`, `Iron Sovereign`).
  - Active Ally Cap (`getMaxActiveAllies(getPlayerLevel())`) scales with Story/Survival **Player Level** (`1` -> `2` -> `3` -> `4` -> `5`); individual spirits gain XP & kills up to **Lv.10** (`+12%` DMG / `+10%` HP per level) and persist in MongoDB (`GameSave.oath.allyStats`).
- **Simple Command Keys & Multiplayer Companion Sync (`client/js/ui.js`, `client/js/multiplayer.js`, `server/multiplayer/rooms.js`)**:
  - Added `[Y]` Summon/Recall plus `[` (**Follow**), `]` (**Attack** within `32m` & locked-on target focus), and `\` (**Guard** anchored position within `16m`), alongside HUD command buttons and Warband stats in `[I]` Journal.
  - Enabled allies in **Story Mode**, **Survival Solo**, and **Survival Multiplayer** (capped cleanly to `1` simple synced companion per player in multiplayer via `player:state.activeAlly`).

### Ancient Fantasy Interface Redesign & Searchable Help Slide Drawer (`client/index.html`, `client/style.css`, `client/js/ui.js`, `client/js/worldLife.js`, `client/js/modes.js`)
- **Clean Corner-Anchored Layout (`--af-*` Fantasy Bronze & Parchment Theme)**:
  - **Top Left (`#hud`)**: Health, Mana, Stamina, Survival Hunger / Bird Fuel, State badge, Oath/Allies (`[Y]`, `[`, `]`, `\`), and Pause `[B]`.
  - **Top Right (`#top-right-nav`)**: Compass strip (`#region-badge`, `#time-badge`, `#weather-badge`) paired above the Circular Minimap (`E`–`S` gate rank labels, Fast Travel `[N]`, Dungeon Log `[;]`).
  - **Bottom Center (`#hotbar-dock`)**: Quick-use Weapons (`[1]`–`[4]`, Axe, Hammer), Weapon Wheel `[Tab]`, Spells (`[5]`–`[0]`), Hidden Relic `[R]` & `[Book]`.
  - **Right Side (`#quest-tracker`)**: Small, unobtrusive Quest Tracker positioned cleanly beneath the Minimap.
  - **Left Side (`#left-social-dock`)**: Collapsible Multiplayer Party Roster (`#party-collapse-btn`) & Room Chat (`#chat-collapse-btn`).
- **Right-Edge Help Slide Bar (`#help-drawer`, `#help-tab-btn` `"?"`, `[H]`)**: Starts hidden on load with only a small **`?`** tab on the right edge; clicking `?` or pressing `[H]` slides out a searchable Codex (`#help-search-input`) with tabs for **Controls**, **Weapons**, **Spells**, **Vehicles**, **Dungeons**, and **Tips**.
- **Interface Size Scaling & Cutscene Clean Mode**: Added **Interface Size (`80%–125%`, `--hud-scale`)** inside Settings (`localStorage`-persisted) plus responsive media breakpoints, and added `body.cutscene-active` in `playCutscene()` / `closeCutscene()` to hide all HUD panels, trackers, sidebars, prompts, and nameplates during cutscenes.
- **Dungeon Mount Isolation, Memory Disposal & Cloud Save Audit**:
  - Disabled overworld mount prompts (`#mount-prompt`), `[G]` mounting, `[V]` whistle, overworld villager prompts, and Fast Travel `[N]` inside dungeons; added dedicated dungeon minimap radar, active dungeon `#region-badge`, and non-overlapping `#dungeon-hud` (`top: 14px`) / `#boss-hud` (`top: 62px`).
  - Added in-place `moveBoxCollider()` for moving platforms & ferry boats (zero per-frame `refs.colliders` leaks), `disposeDungeonEnemies()` + `clearDungeonProjectilesAndEffects()` freeing enemy geometries/materials, arrows, spell projectiles, and restoring thrown spears on dungeon exit / Boss Tower ascend / Endless wave transitions.
  - Preserved `oath` (Oath rank, XP, embers, bound boss spirits, ally levels) inside `sanitizeSaveDoc()` (`server/routes/save.js`), and restricted `[R]` restart to Game Over (`isDead`) so pressing `[R]` while alive always casts attuned Hidden Relic Spells.

### Multi-Section Procedural Dungeon Generator (`client/js/dungeonGenerator.js`, `client/js/dungeons.js`, `client/js/dungeonWorlds.js`, `client/js/audio.js`, `client/js/ui.js`)
- **5 Connected Randomized Sections (`generateMultiSectionPlan`, `buildMultiSectionGeometry`)**:
  - **1. Entrance Cave**: Winding zig-zag tunnel segments (`3`–`6` by rank) with dim lighting, Web Audio cave drips & wind (`updateCaveAmbience`), `1–2` weak scouts, and auto-collected **Healing Herbs**, **Ancient Coins**, **Explorer's Torch** (dynamic player torchlight), and **Common Blade** pickups.
  - **2. Branching Tunnels**: Randomized East/West spurs featuring dead-end **Dungeon Chests** (`[T]`) and cracked-wall **Secret Passages** shatterable with Heavy/Axe/Hammer/Fireball strikes.
  - **3. Middle Chamber**: Wider hub chamber holding each dungeon's biome challenge (Crypt Keys & Locked Door, Spider Webs & Ambush Cocoons, Floodgate Valves & Ferry Skiff, Lava & Moving Platforms, Slippery Ice & Freezing Gales, Sky Platforms, Mirror Portals, Solar Braziers) plus a glowing **Mid-Dungeon Checkpoint Crystal**.
  - **4. Deeper Section**: Harder elite enemies, denser floor spike traps, and high-tier shards/reliquary chests.
  - **5. Boss Room**: Grand arena with the dungeon Boss, unlocking the **Boss Reward Chest** and **Boss Exit Portal** alongside the connected dungeon floorplan radar on the circular minimap.
- **Rank & Seed Scaling (`E` → `S`)**: Tunnel count, path length, branch count, traps, and distributed enemy difficulty (`buildDistributedSpawnSlots`) scale with Rank and randomize on every visit while disposing all meshes/colliders cleanly on leave.
- **Atmospheric Dungeon Interiors, Dynamic Lighting & Proximity Streaming (`client/js/dungeonGenerator.js`, `client/js/dungeons.js`, `client/js/dungeonWorlds.js`, `client/js/audio.js`)**:
  - **Textured Rock Walls & Props**: Added procedural tileable `THREE.CanvasTexture` rock grain/crack variation (`createDungeonRockTexture`), protruding wall rock crags, hanging **stalactites**, **glowing crystal clusters**, glossy **floor puddles**, **bone piles**, **broken wooden carts**, flickering **wall torches**, and overhead **corner cobwebs** (all procedural textures deduplicated and cleanly disposed via `disposeObjectTree` on exit).
  - **Torch & Glow-Driven Lighting + Fog**: Tuned dim cavern hemisphere/sun fill and denser biome fog inside `enterDungeon` so light originates from flickering wall torches, glowing crystal clusters, save obelisks, portals, and the player's Explorer's Torch via a pooled 5-light `PointLight` rig.
  - **Smooth Section Streaming & Cavern Echoes**: Grouped geometry and props into per-section chunks (`sectionChunks`) dynamically toggled visible only within `60m + halfSpan` of the player (`updateDungeonSectionStreaming`), paired with decaying multi-tap dungeon SFX echoes (`SoundFX.playTone` / `playNoise`), reverberant **dripping water** (`SoundFX.caveDrip`), and hollow cavern gusts (`updateCaveAmbience`).

## How to Run
1. Install dependencies once: `npm install`
2. Add your MongoDB Atlas connection string (`MONGODB_URI`) in `.env`
3. Start the server: `npm start`
4. Open `http://localhost:3000` in your browser (or visit `/register` and `/login`).

## Controls
- **Walk / Ride / Drive / Steer Bird**: `W` `A` `S` `D` or `Arrow Keys` (`A`/`D` steer turns in chariot & bird flight)
- **Run / Gallop / Chariot Charge / Bird Boost**: Hold `Shift` while moving (drains Stamina on foot/horse/chariot)
- **Jump (Foot/Horse) / Bird Take Off & Climb**: `Space` (hold in air to Climb; release to Glide)
- **Dodge Roll (Foot) / Bird Descend**: `C` (on foot costs 25 Stamina; in flight descends to land)
- **Mount / Dismount Horse, Chariot, or Bird**: `G`
- **Whistle for Horse**: `V`
- **Switch Weapon**: `Hold Tab` (Radial Weapon Wheel) or `1` (Sword & Shield) / `2` (Bow) / `3` (Spear) / `4` (Double Swords) / Click HUD slot (`Axe`, `Hammer`)
- **Select / Cycle Magic Spells**: `5` (Fireball) / `6` (Ice Freeze) / `7` (Lightning) / `8` (Healing) / `9` (Shield) / `0` (Wind Dash) / `Z` (Cycle)
- **Cast Selected Spell**: `X` (uses Mana, subject to per-spell Cooldown)
- **Primary Attack**: `Left-Click` (when cursor locked) or `J` — Light Slash (Sword), Fire Arrow (Bow), Thrust (Spear), Fast Combo (Double Swords)
- **Heavy / Special Attack**: `E` or `Shift + Left-Click` — Heavy Cleave (Sword), Wide Sweep (Spear), Spin Attack (Double Swords)
- **Right-Click / `F`**: Shield Block (Sword), Over-Shoulder Aim (Bow), Aim & Throw (Spear), Spin Attack (Double Swords)
- **Crystal Sight Zoom (Bow)**: `Q`
- **Camera Look / Orbit**: Move mouse (click the game to lock cursor, or click and drag)
- **Camera Zoom**: `Scroll Wheel`
- **Release Cursor**: `Esc`
- **Restart / Reset**: `R` (on Game Over or after defeating all enemies) or click Restart button
- **Talk to Villager**: `T` (accept & turn in quests, heal at Herbalist Mira)
- **Inventory, Quests & Weapon Upgrades**: `I`
- **Survival Craft & Build Camp / Eat Ration**: `K` (Craft & Build Camp) / `U` (Eat Ration)
- **Fast Travel (Waystones)**: `N` (or click **Fast Travel [N]** under minimap)
- **Save / Load Game (MongoDB per user & mode)**: `P` (Save) / `L` (Load) — also auto-saves at checkpoints & every 3 minutes
- **Advance Time (+3h Day/Night)**: `O`
- **Toggle Minimap Zoom (Local / World)**: `M`
- **Pause Menu**: `B` (or click **Pause [B]**)
- **Show / Hide Controls**: `H`
