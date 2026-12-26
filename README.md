# OXO — Kinetic Tic-Tac-Toe

A responsive, zero-dependency Tic-Tac-Toe web app built for GitHub Pages.

## Features
- **1-Player Mode (vs. Random Bot):** Play as `X` (first) or `O` (second) against a bot that selects uniformly random legal moves.
- **2-Player Mode (Pass & Play):** Local two-player mode with turn-reactive ambient lighting.
- **Tactile Feedback:** Animated SVG marks, dynamic winning strike-through line, synthesized Web Audio API sound effects (mutable), and win confetti burst.
- **Telemetry & Keyboard Controls:** Persistent scoreboard with win streaks (`localStorage`), algebraic coordinate move log (`A1`–`C3`), and full keyboard play (`1`–`9` to place, `R` for new round, `M` to toggle sound).

## Running Locally
Serve the directory with any static HTTP server (required for ES modules), for example:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
