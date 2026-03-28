# AGENTS.md

## Project Identity
- Project name: `browser-game`
- Public repo: `https://github.com/mvs5465-test/browser-game`
- Live site (GitHub Pages): `https://mvs5465-test.github.io/browser-game/`

## Product Direction
- Browser-based game stub for future development.
- Keep the current content intentionally filler until gameplay direction is defined.
- Preserve a static, browser-first setup with no backend and no required build step.

## Current Runtime Entry Points
- Main page: `index.html` in repo root.
- Visual styling lives in `styles.css`.
- Runtime JavaScript lives under `src/js/`:
  - `config.js` for map and room definitions
  - `state.js` for placement rules and selected-room state
  - `render.js` for canvas and sidebar rendering
  - `main.js` for DOM wiring and input handling

## Local Development
- Run locally with a static server:
  - `cd /Users/matthewschwartz/projects/browser-game`
  - `python3 -m http.server 8080`
- Then open `http://localhost:8080`.

## Deployment
- GitHub Pages should serve the `main` branch from the repo root.
- Avoid adding workflow-based deployment unless there is a concrete need.

## Working Rules
- Keep the setup simple and static.
- Favor plain HTML, CSS, and JavaScript.
- Avoid introducing frameworks or bundlers until the project direction requires them.
