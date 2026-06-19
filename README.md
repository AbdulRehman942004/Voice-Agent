# Mani — Grocery Delivery Voice Agent

A locally-deployed, real-time **voice AI agent** that lets customers shop for
groceries entirely by speaking. Built on **LiveKit** (STT → LLM → TTS) with a
custom **Next.js** storefront. Capstone project for *AI Systems & Voice Agents*.

> **The business problem:** Traditional text-based grocery ordering breaks down
> the moment an item is out of stock — customers hit a dead end, abandon the
> cart, and the store loses the sale. Mani fixes this with a natural voice
> conversation that finds items, **proactively offers substitutions for
> out-of-stock products**, builds the cart, schedules delivery, and checks out —
> hands-free, 24/7.

---

## What Mani does

- **Listens, thinks, and speaks in real time** — you talk, Mani replies.
- Searches the catalog, checks stock, and **suggests substitutes** when something
  is sold out (the core grocery pain point).
- Builds and edits your cart, quotes the **full price breakdown** (subtotal, 8%
  tax, delivery fee — free over $50), picks a **delivery slot**, and places the
  order with a real order number.
- **Drives the app by voice**: switch categories ("show me dairy"), change
  light/dark theme, navigate between pages, or log out — all spoken commands,
  executed in the browser via LiveKit RPC.
- The Next.js storefront shows the **cart and product grid updating live** as
  you speak.

## Architecture

```
┌──────────────────────────┐  WebRTC audio   ┌────────────────────────┐
│  Next.js storefront       │◄═══════════════►│  LiveKit server         │
│  @livekit/components-react │   (the "room")  │  (local, --dev)         │
│  • holographic voice orb  │                 │          ▲ auto-dispatch│
│  • live transcript        │                 │          ▼              │
│  • product grid / cart    │   RPC ◄─────────┤  Python agent "Mani"    │
│  • voice-controlled nav   │                 │  Deepgram STT + TTS     │
└───────────┬──────────────┘                 │  OpenAI gpt-4o-mini LLM │
            │  REST + signed JWT cookie       │  15 function tools       │
            ▼                                  └───────────┬────────────┘
       ┌──────────────────────── PostgreSQL ───────────────┘
       (users · products/stock · carts · orders · delivery_slots)
```

| Layer | Choice | Why |
|-------|--------|-----|
| Speech-to-text | **Deepgram Nova-3** | Fast, accurate streaming STT |
| LLM | **OpenAI gpt-4o-mini** | Low-latency, reliable tool-calling |
| Text-to-speech | **Deepgram Aura-2** | Same free account covers STT and TTS |
| Agent framework | **LiveKit Agents 1.6** | Real-time pipeline + `@function_tool` calling |
| Frontend | **Next.js 16 + Tailwind v4** | App Router, dark mode, voice-reactive UI |
| Database | **PostgreSQL 16** (Docker) | Relational data (orders ↔ items ↔ products) |

## The 15 tools

**Business (11):** `search_products`, `check_stock`, `suggest_substitute`,
`add_item`, `remove_item`, `update_quantity`, `view_cart`, `get_order_total`,
`list_delivery_slots`, `select_delivery_slot`, `checkout`.

**App-control via browser RPC (4):** `change_theme`, `navigate_to`,
`switch_category`, `logout`.

---

## Prerequisites

- **Docker** (for Postgres)
- **Python 3.12** and **Node.js 20+**
- A free **Deepgram** API key — [console.deepgram.com](https://console.deepgram.com/signup)
  ($200 free credit, no credit card required) and an **OpenAI** API key.

## Setup

```bash
# 1. Configure secrets
cp .env.example .env
#    → fill in OPENAI_API_KEY and DEEPGRAM_API_KEY
#    → set NEXTAUTH_SECRET:  openssl rand -base64 32

cp frontend/.env.example frontend/.env.local

# 2. Database — Postgres in Docker (auto-creates schema + seed on first boot)
docker compose up -d            # binds to host port 5433

# 3. Python agent
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python backend/agent.py download-files    # one-time: VAD + turn-detector models

# 4. LiveKit server binary (local dev, no cloud account needed)
mkdir -p bin && cd bin
curl -sSL https://github.com/livekit/livekit/releases/download/v1.13.1/livekit_1.13.1_linux_amd64.tar.gz | tar xz
cd ..

# 5. Frontend
cd frontend && npm install && cd ..
```

## Run

**One command** starts everything (LiveKit + agent + storefront):

```bash
./run.sh
```

Logs go to `.logs/`. Press `Ctrl-C` to stop all three processes.

Or run each service manually in separate terminals:

```bash
# Terminal 1 — LiveKit server
./bin/livekit-server --dev --bind 0.0.0.0

# Terminal 2 — Mani agent worker
source .venv/bin/activate
python backend/agent.py dev

# Terminal 3 — storefront
cd frontend && npm run dev
```

Open **http://localhost:3000** and sign in with the seeded demo account.

**Demo login:** `demo@mani.shop` / `password123`

## Try saying…

| What you say | Tool(s) called |
|---|---|
| "What fruit do you have?" | `search_products` |
| "Add two gallons of milk and a dozen eggs." | `add_item` × 2 |
| "I'd like some avocados." | `check_stock` → `suggest_substitute` |
| "What's my total?" | `get_order_total` |
| "What delivery slots are open?" then "the second one" | `list_delivery_slots` → `select_delivery_slot` |
| "Place my order." | `checkout` |
| "Show me the dairy section." | `switch_category` (RPC — filters the grid live) |
| "Switch to dark mode." | `change_theme` (RPC) |
| "Take me to my orders." | `navigate_to` (RPC) |
| "Log me out." | `logout` (RPC) |

## UI highlights

- **Holographic voice orb** — a canvas-rendered 3D sine-wave mesh inside a
  glassy purple sphere. The wave amplitude and a breath envelope shift with agent
  state; the orb physically bounces when speaking and floats when listening.
- **Voice-controlled category filter** — say "show me frozen foods" and the
  product grid filters instantly without touching the keyboard.
- **Live cart sidebar** — updates in real time as Mani adds or removes items.
- **Muted state** — hitting the mute button changes the orb label to
  "Not Listening" and flattens the wave.

## Project layout

```
backend/
  agent.py                  LiveKit worker — pipeline, entrypoint, user resolution
  tools.py                  11 business function-tools (voice-friendly wrappers)
  app_control.py            4 RPC app-control tools (category / theme / nav / logout)
  store.py                  async Postgres data layer (asyncpg)
  db.py                     connection pool
  prompts/system_prompt.txt Mani's identity, personality, and guardrails
db/init/
  schema.sql + seed.sql     auto-run by Docker on first boot
frontend/
  app/                      Next.js App Router pages (shop, cart, orders, login)
  components/               VoicePanel, AppShell, CartSidebar, CategoryContext
  app/globals.css           design tokens + orb animation keyframes
docker-compose.yml          local Postgres
run.sh                      one-command launcher (all three processes)
requirements.txt            Python deps
```

## Notes

- **Fully local.** No cloud services for transport — LiveKit runs on your machine
  with the built-in `--dev` keys (`devkey` / `secret`).
- The agent uses **explicit dispatch**: when a shopper joins their room
  (`mani-<user_id>`), the LiveKit server routes the job to the Mani worker, which
  reads the shopper's id from the participant metadata in the signed token.
- Reset the database to a pristine catalog any time:
  `docker compose down -v && docker compose up -d`
