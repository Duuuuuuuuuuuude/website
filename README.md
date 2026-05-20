# SPAI — Scrabble Web Interface

Next.js web application for the SPAI autonomous Turkish Scrabble system. Provides an interactive game UI with a 15×15 board, tile rack, scoring, and move history. Connects to the Python backend via WebSocket for board scanning and robot control, and uses `@scrabble-solver` for AI move generation.

---

## Features

- Interactive 15×15 Scrabble board with color-coded multiplier squares (TW, DW, TL, DL)
- 7-slot tile rack display with Turkish letter point values
- Live score tracking — human vs AI, with per-turn points
- Move history with per-tile position and point details
- Board scanning via WebSocket (triggers the Python CV backend)
- AI move generation using Turkish DAWG/trie dictionary (`tr-TR` locale)
- Sequential robot command execution with promise-based awaiting (`RACK` → `BOARD` → `HOME`)
- Real-time board validation against the Turkish dictionary
- Blank tile identification via user prompt on scan

---

## Tech Stack

| | |
|---|---|
| Framework | Next.js 16.2.4 (App Router) |
| UI | React 19.2.4 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 |
| Solver | `@scrabble-solver` (solver, dictionaries, configs, types) v2.16.3 |

---

## Prerequisites

- Node.js 18+
- npm or yarn
- Python backend running (from the [`scrabble`](https://github.com/COM0403-Scrabble/scrabble) repo) for scan and robot features

---

## Installation

```bash
git clone https://github.com/COM0403-Scrabble/website.git
cd website
npm install
```

---

## Running

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

---

## Configuration

The WebSocket connection URL is configured in `app/page.tsx`. By default it connects to `ws://localhost:<WS_PORT>` — the address the Python backend's WebSocket server binds to. Update this value if the backend runs on a different host or port.

---

## API Routes

### `POST /api/solve`

Accepts the current board state, rack letters, game type, and locale. Returns all legal moves ranked by score using the `@scrabble-solver` engine with the Turkish (`tr-TR`) locale.

**Request body**
```json
{
  "board": [...],
  "characters": ["a", "b", "c"],
  "game": "scrabble",
  "locale": "tr-TR"
}
```

**Response** — array of move objects, each containing the cells to place and total points.

---

### `POST /api/verify`

Accepts the current board state, game type, and locale. Extracts all words on the board and validates them against the Turkish dictionary.

**Request body**
```json
{
  "board": [...],
  "game": "scrabble",
  "locale": "tr-TR"
}
```

**Response**
```json
{
  "validWords": ["kelime"],
  "invalidWords": ["xyzabc"]
}
```

---

## Game Flow

1. **Human places tiles** on the physical board
2. Click **Scan Board** → sends a scan request over WebSocket → Python backend captures and processes a camera frame
3. Detected tiles appear on the UI; any blank tiles trigger a letter prompt
4. Click **End Turn** → triggers AI move computation via `/api/solve`
5. The AI sends sequential robot commands for each tile placed: `RACK,<slot>` then `BOARD,<col>,<row>`, followed by `HOME`
6. Robot picks and places tiles; turn switches back to human

---

## File Structure

```
website/
├── app/
│   ├── api/
│   │   ├── solve/
│   │   │   └── route.ts        POST handler: runs @scrabble-solver, returns ranked moves
│   │   └── verify/
│   │       └── route.ts        POST handler: validates all words against Turkish dictionary
│   ├── globals.css             Tailwind base styles and custom theme tokens
│   ├── layout.tsx              Root layout with Geist + JetBrains Mono fonts
│   └── page.tsx                Main game UI (board, rack, scores, history, controls)
├── public/                     Static assets
├── utils/
│   ├── index.ts                Re-exports all validation utilities
│   ├── isBoardValid.ts         Validates board dimensions and two-character tile rules
│   ├── isCellValid.ts          Validates individual cell coordinates and tile state
│   ├── isCharacterValid.ts     Validates character length (supports 1–2 char Turkish tiles)
│   └── isRowValid.ts           Validates row width and each cell within a row
├── next.config.ts              Next.js config (serverExternalPackages for dictionary loading)
├── package.json                Dependencies and npm scripts
├── postcss.config.mjs          PostCSS config for Tailwind CSS
├── eslint.config.mjs           ESLint config (Next.js core web vitals + TypeScript)
└── tsconfig.json               TypeScript compiler options
```

---

## Related

- [**scrabble**](https://github.com/COM0403-Scrabble/scrabble) — Python backend: computer vision pipeline, WebSocket server, and robot TCP bridge
- [**COM0403-Scrabble**](https://github.com/COM0403-Scrabble) — Organization page
