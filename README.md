# Browser Game

Live demo: https://mvs5465-test.github.io/browser-game/

Static browser-game starter in plain HTML, CSS, and JavaScript. The current prototype is a bunker-builder room placement sandbox with no game systems yet.

## Files

- `index.html` - Root page and UI shell
- `styles.css` - Layout and visual styling
- `src/js/config.js` - Tile size, map dimensions, and room definitions
- `src/js/state.js` - Placement state and overlap rules
- `src/js/render.js` - Canvas/grid/room rendering
- `src/js/main.js` - Input handling and app bootstrap

## Run locally

```sh
cd /Users/matthewschwartz/projects/browser-game
python3 -m http.server 8080
```

Then open `http://localhost:8080`.
