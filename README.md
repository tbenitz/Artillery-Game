# ARTILLERY — Battle of Trajectories

A local, turn-based 3D artillery game. A standard shot can cut a road, drop a bridge, push a lighter machine down a bank, or leave a crater you can use for cover.

## Run

Serve this repository as a static website. For GitHub Pages select **Deploy from a branch**, **main**, and **/ (root)**. Open the game in Chrome with WebGL 2 enabled. No accounts, package installs, build tools or external asset services are required. The game uses ES modules, so open the hosted page rather than double-clicking the HTML file.

The service worker attempts to cache the game on the first successful HTTPS visit. Offline reloads depend on browser storage being enabled and retained. Match records, garage settings, career progress and eight map slots live in IndexedDB. Supported browsers also keep a profile backup in the origin-private file system. Clearing website data removes these saves.

## First match

1. Use the lower-right arrows to choose a vehicle. Open the wrench to change its chassis, paint and equipment.
2. **Quick Battle** starts a seeded mountain duel with the AI. **Custom Match** offers 16 environments, 11 weather options, 5 AI levels, turn timers and local teams. Use the same seed, terrain, size and player configuration to reproduce a starting layout.
3. Click the ground or an enemy to set horizontal aim. Adjust the angle and power. With full assistance, the crosshair shows the estimated landing point and turns green for vehicle contact. The minimap shows the predicted landing circle. Lead moving targets and allow for the spread of split charges.
4. Click the equipment name to select an ability. Fire once to pass control after the shot resolves. Click your health panel to inspect damage and select a teammate before driving. If flipped or stranded, use recovery while you have at least seven drive points.
5. In **Battlefield Editor**, click the ground to apply a brush. Water sets a global elevation. Drag to pan, zoom to place props, save to a slot, then playtest. Select a saved battlefield in Custom Match for other modes. Scoring zones apply to King of the Hill.

| Controls | Action |
| --- | --- |
| W / S, A / D | Drive forward or reverse, steer |
| Drag, mouse wheel | Orbit or pan, zoom |
| Click, right drag | Set direction, fine-tune direction and elevation |
| Arrows, Shift + arrows | Aim, fine aim |
| Power slider, + / − | Set shot power |
| Space | Fire at current power |
| Q / E, G | Cycle equipment, full equipment list |
| Tab | Select a friendly before moving |
| C, M | Change camera, expand minimap |
| P | Replay the previous projectile path |
| R, F | Use a self-repair capsule, recover |
| Enter, Esc | Skip turn or fast-forward flight, pause |

## Modes

Classic, Team Tank Battle, King of the Hill, Fortress Siege, Island Showdown, Moving Targets, Tank Golf, Destruction Derby, Survival, Boss Battle, Real-Time Mayhem and Sandbox. The six-event career unlocks more vehicles and upgrade slots. Normal matches have no career locks. Mixed teams alternate between a human and an AI teammate. Four-way battles support one human and three AI crews or four humans sharing one device. Real-time mode is against AI.

## Technical scope

- The fictional physics model uses fixed 90 Hz integration and short swept substeps with shared collision checks for prediction, AI search and flight. It uses simplified vehicle bounds, mass, traction, slope and impulse response. It is not a real-world firing simulator.
- Craters and mounds modify the same triangulated heightfield used by movement and projectiles. Modular scenery breaks into limited, persistent debris. The landscape cannot represent fully excavated tunnels or arbitrary overhangs.
- The 20 machines combine custom hulls, running gear, launchers and fittings. Three machined components were generated with [BOB](https://github.com/Bndrwe/bob) and packed into the model source. Cameras include a gunner view, overhead, chase, free orbit, side, drone, and cinematic follow and impact shots. Replay shows the projectile path over the current field.
- WebGL 2 renders the scene using Three.js. High and Ultra optionally use a WebGPU presentation pass for bloom, sun shafts, motion blur and shockwave distortion on hardware adapters. Medium is the default. Adaptive resolution caps pixel counts and selects Low for known software renderers. When frames take over 450 ms, adaptive mode can fast-forward an ongoing shot after launch. Press Enter during flight to do this manually. All simulation steps still run. No particular frame rate is guaranteed.
- Graphics use a sky panorama, procedural material detail, dynamic shadows and contact shading. The game uses a custom physics engine, procedural geometry, compressed photos, instanced vegetation and pooled particles. It does not include a photorealistic cinematic renderer, full rigid-body fracture simulation, network multiplayer or a server.
- The game is self-contained. See [Three.js license](lib/THREE-LICENSE), [Barlow font license](fonts/OFL.txt) and [Poly Haven photo credits](textures/credits.txt).
