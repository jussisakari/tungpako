# Tung-Pako – notes for Claude

A 3D browser chase game (three.js r170, vendored in `js/lib/`) for a parent and a child,
played on a tablet. Finnish game texts; code comments in English, simple enough for a child.
Plain ES modules + importmap, no build step. Needs http (not `file://`):
`python -m http.server 8000`.

Live at https://jussisakari.github.io/tungpako/. Pushing to `master` does NOT update the
live game: only a release does: `sh release.sh "title"` (copies master to the `gh-pages`
branch, which GitHub Pages serves, and makes a GitHub release v1, v2...).

## Rules
- Our own characters only: the Tung-Tung is our own wooden log creature; skins are made up.
- All tunable numbers live in `js/config.js`.
- New files must also go into the `FILES` list in `sw.js` (offline app).
  The release workflow sets a new `CACHE` name automatically.
- Everything is procedural (no model/texture/sound files).
- Tablet performance matters: use instancing for many objects, shared materials,
  and keep draw calls low (`#fps` shows the count). Auto-quality is in `js/main.js`.

## Map of the code
`main.js` (screens, loop, quality) → `match.js` (rules) → `actor.js` (movement) + `ai.js`.
World: `world/terrain.js` (`getHeight`, `isWet`, PADS, LAKE), `nature.js`, `grass.js`,
`places.js`, `sky.js`, `water.js`. Colliders: `grid.js`.

## Testing
Shortcuts: `#peli` (skip bus), `#tung`, `#loppu` (3 runners), `#vapaa`, `#fps`.
`window.__game.match` gives the match state in the console.
The laptop is slow: keep headless Chrome runs short and kill headless Chrome afterwards.
