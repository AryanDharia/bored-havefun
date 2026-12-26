# Bored Have Fun

**Bored? Let's Have Fun.**  
Your next favourite game is just a click away.

**Live Website:** [https://bored-havefun.vercel.app/](https://bored-havefun.vercel.app/)  
**Repository:** [https://github.com/AryanDharia/bored-havefun](https://github.com/AryanDharia/bored-havefun)

---

## Overview

**Bored Have Fun** is a free online browser gaming platform featuring **38 instant-play games** across arcade, racing, puzzle, board, brain, quick games, multiplayer, and party categories. Every game runs directly in your browser on desktop or mobile—no downloads, no sign-ups, and local high-score saving built in.

## Game Categories

- **Arcade & Sports:** Air Hockey, Baseball Arcade, Mini Golf Arcade, Whack-a-Mole, Archers Combat, Moonshot: Rocket Rescue, Cake Stack, Flappy Rush, Typing Speed Rush, Tank Trouble, Snake, Pong Retro, Breakout
- **Racing:** Formula Apex (pseudo-3D circuit time trial & quick race), Highway Rush
- **Puzzle & Brain:** Sudoku (Classic 9×9 & Mini 6×6), Queens, Word Search, Word Quest, 2048, Block Stack, Minesweeper, Memory Match, Math Rush
- **Board & Strategy:** Business Tycoon, Chess, Checkers, Ludo, Snakes & Ladders, Wallz: Strategy Arena, Connect 4, Dots & Boxes, Tic-Tac-Toe
- **Quick Games & Party:** Scribble, Imposter, Psych! Party, Rock Paper Scissors, Reaction Test

## Key Features

- **Instant Browser Play:** Lazy-loaded game modules keep initial load fast and responsive.
- **Desktop & Mobile Friendly:** Responsive layouts with keyboard, mouse, and touch controls.
- **Local Progress & Records:** High scores and personal bests saved locally in the browser (`src/lib/storage.ts`).
- **Shareable Puzzle Challenges:** Create and share custom puzzles in Sudoku, Queens, and Word Search.
- **Audio & Feedback:** Procedural Web Audio API sound effects with mute toggles.
- **Daily Highlights:** Deterministic Game of the Day spotlight and daily rotating featured games.
- **Optional Multiplayer Server:** Includes a Node.js + Express + Socket.IO room lifecycle server (`server/server.ts`) for online room-based games.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
- **Game Logic & Rendering:** HTML5 Canvas, Web Audio API, `chess.js`, `canvas-confetti`
- **Multiplayer (Optional Backend):** Node.js, Express, Socket.IO, PeerJS
- **Hosting:** Vercel (frontend static deployment with SPA rewrites in `vercel.json`)

## Getting Started Locally

### Prerequisites

- Node.js 20+
- npm

### Installation & Development

```bash
git clone https://github.com/AryanDharia/bored-havefun.git
cd bored-havefun
npm install
npm run dev
```

### Build & Type Checks

```bash
# Type-check without emitting files
npm run lint

# Run TypeScript project build and Vite production bundle
npm run build

# Preview production build locally
npm run preview
```

### Automated Tests

```bash
npm run test:games        # Core registry, game engines, physics & rules checks
npm run test:rooms        # Multiplayer room lifecycle tests
npm run test:auction      # Business Tycoon auction tests
npm run test:word-search  # Word Search generator & challenge tests
npm run test:mini-sudoku  # Mini Sudoku 6x6 orientation & solver tests
npm run test:mini-golf    # Mini Golf physics & course tests
npm test                  # Run the main automated suite
```

### Optional Multiplayer Backend

```bash
npm run start:server
```

During local development, the backend defaults to port `3001` (or `process.env.PORT`) and exposes `/health` for health checks.

## Project Structure

```text
bored-havefun/
├── public/
│   ├── favicon.svg        # Site favicon
│   ├── robots.txt         # Crawler directives & sitemap reference
│   └── sitemap.xml        # Homepage + all 38 game URLs
├── scripts/               # Automated verification & test scripts
├── server/                # Optional Socket.IO multiplayer room server
├── src/
│   ├── components/        # Navbar, Hero, GameCard, FeaturedCarousel, GameLayout, Footer
│   ├── games/             # 38 isolated, lazy-loaded game modules
│   ├── lib/               # gamesRegistry, router, seo, storage, audio, dailyGame
│   ├── pages/             # Home page
│   ├── App.tsx            # Route switcher & lazy loading
│   └── main.tsx           # Application entry point
├── index.html             # Base HTML, metadata, Open Graph, JSON-LD, noscript fallback
├── vercel.json            # SPA route rewrites & cache/security headers
└── vite.config.ts         # Vite configuration
```

## Contributing

Contributions, bug reports, and new game ideas are welcome:

1. Fork the repository and create a feature branch.
2. Keep each game isolated inside `src/games/<game-id>/` and register it in `src/lib/gamesRegistry.ts` and `src/App.tsx`.
3. Add new public game routes to `public/sitemap.xml`.
4. Run `npm run lint`, `npm run build`, and relevant test scripts before opening a pull request.

## License

Please check repository permissions before redistributing third-party or supplied game assets. Developed by CodeCanvas.
