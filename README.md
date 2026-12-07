# KEEL — The Procedural Shipyard (v3)
Turn a budget and a seed into a one-of-a-kind fishing vessel, then step inside its bridge. React + Vite + Tailwind shell, three.js engine. Adapted from github.com/youssef22karam/keel2.
## What changed in v3
- **New hull sculptor** (`src/keel/hull-sculptor.js`): gene-driven plan form, sheer (sweep / flat / stepped / reverse), stems (raked, plumb, clipper, spoon, axe), transom or canoe sterns, round-bilge or hard-chine sections, analytic normals.
- **One floor**: the hull has a real bulwark and a single flat main deck. Houses and consoles stand directly on it; only forward of the house may the deck step up to a raised foredeck.
- **Painted livery** (`src/keel/paint.js`): boot-tops, sheer stripes, sweeps, wedges, lettering, registration numbers, scuppers, portholes and weathering are painted on one canvas that wraps the hull. No stripe geometry, so nothing can float off the plating or z-fight.
- **Archetypes per budget tier** (`src/keel/palettes.js`): dories, faerings, pangas and sailing cobles; center consoles, lobster boats, trollers, shrimpers, bowpickers, sportfishers; trawlers, seiners, crabbers, longliners, squid jiggers; factory ships, super-seiners and trimaran harvesters.
- **Working decks** (`src/keel/builder/gear.js`): masts and derricks, gantries, net drums, trawl doors, outrigger booms, pot stacks, power blocks, seine skiffs, squid lamps, helidecks, lifeboats.
- **No failed builds**: the arrangement solver never throws, validation heals instead of rejecting, and a design that still cannot be assembled is silently redrawn from a sibling strand of the same DNA.
## Layout
```
src/App.tsx            mounts the shell markup and boots the engine
src/keel/body.html     shell markup
src/keel/app.js        stage, camera, UI, generate, export, fleet
src/keel/vessel-dna.js budget + seed -> genes (hull form, archetype, livery, gear)
src/keel/hull-sculptor.js hull, gunwale, bulwark and deck in one mesh
src/keel/paint.js      hull livery and deck surface painters
src/keel/builder/      exterior, gear, cabin, fixtures, interior, props, displays
```
`npm run dev` to work on it, `npm run build` for the single-file build in `dist/`.
