# SHIBUYA WALK — 渋谷駅散歩
Independent simplified 3D walking simulation. The station topology is interpreted from publicly available operator maps. Not an exact model, route planner, official station product, or survey. All station geometry, fictional train shells and signs are independently authored; dimensions, interiors, timetables and transitions are approximations. 
- Official references: [JR East Shibuya station](https://www.jreast.co.jp/estation/stations/808.html), [Tokyu Shibuya station](https://www.tokyu.co.jp/area/shibuya/station/), [Tokyu station map](https://www.tokyu.co.jp/railway/station_map/pdf/ty01-shibuya.pdf), [Keio Inokashira map](https://www.keio.co.jp/train/station/station_map/pdf/in01_shibuya.pdf).
- Avatar Vita: VRoid Project (pixiv Inc.), CC0, source https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vita.vrm . Renderer and motion retargeting adapted from the user's previous Rain Drift project.
- WebGL2 required. Run a local HTTP server or GitHub Pages. Keys WASD, Shift, E, M, V. Touch joystick, camera drag, run, inspect and view. Stairs use floor transitions rather than continuous geometry.

## v1.1 — Parts
- Part 01: Hachiko Square and JR Hachiko gate (expanded, 2025 relocation-inspired). New independent urban exterior, crossing, station canopy, signs, ticket machines, gate lanes and admission pass.
- Part 02: B1–B5, underground (existing schematic; separate source).
- Part 03: JR and Keio 2F (existing schematic; separate source).
- Part 04: Ginza line and 3F connections (existing schematic; separate source).
- The connection graph lives in `parts/connections.js`. Part-specific geometry can evolve without replacing other parts.
References: [JR Shibuya notice (Feb 2025)](https://www.jreast.co.jp/estation/stations/pdf/202502_808_notice.pdf), [Shibukei, January 27 2025 relocation](https://www.shibukei.com/headline/18928/). A compressed, independently authored interpretation, not the official route or exact dimensions.
