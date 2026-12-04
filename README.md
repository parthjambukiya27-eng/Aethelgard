# Aethelgard — Ancient Fantasy Action Adventure

A 3D third-person action-adventure web game built with **Three.js**, **Node.js**, **Express**, and **MongoDB Atlas (Mongoose)**. Roam five distinct biomes, battle ancient constructs and the Iron Sovereign, ride horses, chariots, and a flying wooden bird, forge upgraded weapons, and manage hero accounts securely.

---

## Features

### Game Modes (Separate Per-User MongoDB Saves)
- **1. Story Mode**: Ordered chapters (`1–4` + Epilogue) with text cutscenes, NPC quests, sequential regional bosses, and ordered weapon/mount unlocks (Sword → Bow & Horse → Spear & Chariot → Double Swords & Flying Bird → Malakor).
- **2. Survival / Adventure Mode**: Free exploration with all gear unlocked, Hunger survival (`[U]` Eat Ration), gathering & crafting (`[K]`), 3D camp building (**Campfire**, **Tent**, **Palisade**, **Watchtower**, plus Rest Until Dawn), and stronger night enemies (`+45%` damage, faster chase & wider detection).

### Gameplay & World
- **Four Distinct Weapon Classes**:
  - `[1]` **Sword & Shield**: Light slash, heavy stagger cleave, and frontal shield block.
  - `[2]` **Ancient Bow**: Gravity-arcing arrows, `2x` headshots, over-the-shoulder aim, and **Crystal Sight** zoom (`Q`).
  - `[3]` **Ancient Spear**: Long-reach thrust, wide `220°` sweep, and throwable spear with ground pickup beacon.
  - `[4]` **Double Swords**: Fast 3-hit combo and `360°` whirlwind spin attack.
- **Mounts & Traversal**:
  - **Horse** (`G` mount, `V` whistle): Walk, gallop, jump, and mounted combat.
  - **Two-Horse Chariot** (`G` board): Wide turning physics, two-circle obstacle collision, and 360° chariot archery.
  - **Flying Wooden Bird** (`G` mount, `Space` take off/climb, release to glide, `C` descend): Fuelled by world Fuel Crystals, supports aerial archery.
- **Expanded 1200×1200 Streaming Open World + Minimap & FPS HUD**:
  - Dynamically loads and unloads `60×60` terrain/water/prop chunks around the player using reusable object, geometry, and tile pools, while displaying a live **FPS & Active Chunks** counter.
  - Explore **Rivers & Bridges**, connected **Roads**, **Caves** (Crystal Grotto, Frostpeak Cavern, Shadow Hollow), **Temples** (Sun, Moonlight, Skywatch), **Outer Ruins**, **Towns** (Sunlit Village, Fortified City, Riverford, Highwatch), pooled **Wildlife** (deer, boars, foxes, hawks), and **12 Fast-Travel Waystones** (`N`).
- **Quests, Villagers, Upgrades & Main Story**:
  - Speak with **6 villagers** (`T`), complete **5 side quests**, collect materials to upgrade weapons from **Lv. 1 → Lv. 4** (`I`), experience a dynamic **Day/Night cycle** (`O`), save/load per-user progress in **MongoDB Atlas** (`P` / `L`, plus checkpoint & 3-minute auto-saves), and defeat **Malakor, Iron Sovereign** across a **3-part Main Story**.
- **Visuals, Audio & Settings**:
  - Start Menu, Pause Menu (`B`), Ending Screen, procedural **Web Audio API** sound effects, and **Low / Medium / High** graphics presets.

### Backend & Authentication Security
- **Express Web Server** (`/server/index.js`) serving the modular ES client from `/client`.
- **MongoDB Atlas + Mongoose** (`User` schema in `/server/models/User.js`, `GameSave` schema in `/server/models/GameSave.js`).
- **Per-User Cloud Saves & Ownership Isolation** (`/api/save`): Stores position, health, inventory, weapons, rides, and quests per authenticated account at checkpoints and every 3 minutes, enforcing strict session ownership checks (`401`/`403`).
- **Dedicated Auth Pages**: `/register`, `/login`, and `/logout`, synced with an in-game account status bar.
- **Security Controls**:
  - Passwords hashed with **bcrypt** (`12` rounds).
  - Session cookies via `express-session` + `connect-mongo` (`aethelgard.sid`, `httpOnly: true`, `sameSite: "lax"`, `secure` when `COOKIE_SECURE=true` or `NODE_ENV=production`), with session regeneration on register/login.
  - Strict server-side & client-side input validation (rejecting non-string payloads / NoSQL operator objects).
  - Brute-force protection using `express-rate-limit` (5 failed login attempts per 15-minute IP window) plus per-account lockout after 5 consecutive failed passwords.

---

## Project Structure

```text
aethelgard/
├── client/
│   ├── index.html          # Main 3D game page & HUD overlays
│   ├── style.css           # HUD, menus, minimap & modal styles
│   ├── login.html          # Dedicated Login page (/login)
│   ├── register.html       # Dedicated Registration page (/register)
│   ├── logout.html         # Clean Sign-Out page (/logout)
│   ├── auth.css            # Auth pages styling
│   └── js/
│       ├── main.js         # Entry point & animation loop
│       ├── config.js       # World constants, weapons, story & quests
│       ├── state.js        # Shared runtime state & DOM references
│       ├── world.js        # Terrain/water pools, rivers, roads & chunk streaming
│       ├── worldExtras.js  # Bridges, caves, temples, towns, ruins & waystones
│       ├── wildlife.js     # Pooled wildlife (deer/boar/fox/hawk) & Fast Travel
│       ├── modes.js        # Story mode (chapters/cutscenes) & Survival mode
│       ├── player.js       # Player controller, combat & physics
│       ├── enemies.js      # Enemy types, boss AI & combat loops
│       ├── mounts.js       # Horse, Two-Horse Chariot & Flying Bird
│       ├── worldLife.js    # Villagers, quests, upgrades, save/load & menus
│       ├── ui.js           # Compass, minimap, input & HUD updates
│       ├── effects.js      # Particles, sparks, slash arcs & ambient motes
│       ├── audio.js        # Procedural Web Audio sound engine
│       ├── errors.js       # Copyable on-screen error overlay
│       ├── authClient.js   # In-game Start/Pause menu account bar
│       └── authPage.js     # Client logic for /register, /login, /logout
├── server/
│   ├── index.js            # Express server, session store & route wiring
│   ├── db.js               # MongoDB Atlas connection & safe URI hints
│   ├── models/
│   │   ├── User.js       # Mongoose User model
│   │   └── GameSave.js   # Per-user MongoDB save schema
│   ├── routes/
│   │   ├── auth.js       # /api/auth/* routes + rate limiters
│   │   └── save.js       # User-scoped /api/save routes
│   └── utils/
│       ├── validation.js     # Registration & login payload validation
│       └── saveValidation.js # Game save payload validator
├── .env.example            # Environment variable template
├── .gitignore              # Ignores .env and node_modules/
├── package.json            # Scripts & dependencies
└── PROGRESS.md             # Phase-by-phase development log
```

---

## Setup & Running Locally

### 1. Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- A free **MongoDB Atlas** cluster (for user registration & login)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```env
PORT=3000
NODE_ENV=development
MONGODB_URI="mongodb+srv://<db_username>:<db_password>@<cluster-host>/aethelgard?retryWrites=true&w=majority&appName=Aethelgard"
SESSION_SECRET=replace-with-a-long-random-secret-at-least-32-chars
COOKIE_SECURE=false
```
> **Note:** Keep `.env` private — it is excluded from Git by `.gitignore`. If your Atlas database password contains special characters (`@`, `#`, `:`, `/`, `?`, `%`), URL-encode them (e.g., `@` → `%40`, `#` → `%23`) and wrap `MONGODB_URI` in quotes.

### 4. Start the Server
```bash
npm start
```
Then open:
- **Game**: `http://localhost:3000`
- **Register**: `http://localhost:3000/register`
- **Login**: `http://localhost:3000/login`
- **Logout**: `http://localhost:3000/logout`

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server and MongoDB Atlas connection health check |
| `GET` | `/api/auth/me` | Returns active session user and DB connection status |
| `POST` | `/api/auth/register` | Validates input, hashes password with bcrypt, creates user & session |
| `POST` | `/api/auth/login` | Rate-limited login with bcrypt verification & account lockout |
| `POST` | `/api/auth/logout` | Destroys session and clears `aethelgard.sid` cookie |
| `GET` | `/api/save` | Loads the signed-in user's own MongoDB save |
| `PUT` | `/api/save` | Validates and upserts the signed-in user's own save |
| `DELETE` | `/api/save` | Deletes only the signed-in user's own save |

---

## Controls Summary

| Key / Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` / Arrow Keys | Walk / Ride / Drive Chariot / Steer Bird |
| Hold `Shift` | Run / Gallop / Chariot Charge / Bird Boost |
| `Space` | Jump / Bird Take Off & Climb (release to Glide) |
| `C` | Dodge Roll (foot) / Descend (Bird) |
| `G` | Mount / Dismount Horse, Chariot, or Flying Bird |
| `V` | Whistle for Horse |
| `1` `2` `3` `4` | Switch Weapon (Sword, Bow, Spear, Double Swords) |
| `Left-Click` / `J` | Primary Attack / Shoot Arrow |
| `E` / `Shift + Left-Click` | Heavy Attack / Spear Sweep / Dual Spin |
| `Right-Click` / `F` | Shield Block / Bow Aim / Spear Throw / Dual Spin |
| `Q` | Crystal Sight Zoom (with Bow) |
| `T` | Talk to Villager |
| `I` | Open Inventory, Quests & Weapon Upgrades |
| `K` / `U` | Survival Mode: Craft & Build Camp / Eat Ration |
| `N` | Open Fast Travel Waystones menu |
| `P` / `L` | Save / Load Mode Data (MongoDB per user) |
| `O` | Advance Time (+3h Day/Night) |
| `M` | Toggle Minimap Zoom (Local / World) |
| `B` | Pause Menu |
| `H` | Show / Hide Controls |
