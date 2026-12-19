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

## v1.2 — Part 02 + camera
Five underground floors are individually styled; B4's central atrium opening overlooks moving B5 train geometry, with an independently authored curved shell and deck architecture inspired by published descriptions of the station's multilevel space. New tile/terrazzo shaders, directional sign panels, ticket vending, gates, storefronts, platform screen-door structures, columns and rails. Floor transitions remain interaction-based compressed approximations; the geometry is not a real survey.
- [Tokyu official public station plan (2025-11-11)](https://www.tokyu.co.jp/railway/station_map/pdf/ty01-shibuya_1.pdf)
- [Tokyu architecture article](https://www.tokyu.co.jp/area/shibuya/article/arti-01KN0GFDQPC6PAW1Z4JEG5GZW3/)
- Camera: critically damped position and angle springs, spatial grid of static AABBs, swept radius against walls and static furniture, immediate safe retraction, damped recovery. Separate first-person view. Not a full rigid-body physics engine; camera collision uses AABB approximations.

## v1.3 — Real scan mode
Actual laser scan point-cloud subsets: **渋谷地下3Dデータ、©3D City Experience Lab.、CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) を改変して作成**. Source: https://3dcel.com/opendata/ ; original March 2017 PTS dataset, 28,624,242 points. Cropped two regions, decimated with 15 cm voxel sampling after subsampling, positions translated and quantized to centimetres, measured RGB retained. Walkability mask estimated from near-floor returns and obstacles; no claim of precise or current floor level, safe route, complete coverage, or seamless measured-station simulation. The original handcrafted game remains accessible. For reproduction notes see `scans/README.md`.

## v1.4 — Scan-only runtime
The measured underground scan is the default and only playable environment. The two scan areas are independently loaded and selected from エリア切替. The previous modeled station code/data remains in the repository and v1.3 history, but is **not requested, built, or drawn** by the v1.4 entrypoint. Its ticketing, train, placeholder character and schematic-map UI are not part of the current runtime. The Vita avatar, running gait, touch/desktop input and swept-sphere spring camera remain. If the avatar fails to load, the scan can still be explored in first person. No legacy station assets are required to launch the game.

## v1.5 — Scan-reconstructed mesh
The two 2017 scans are reconstructed as continuous, low-poly indoor surfaces. The floor footprint is extracted from near-floor returns, its outer boundary simplified and triangulated, and its boundary is extruded to the dominant measured ceiling elevation (2.42 m and 2.90 m). Isolated obstacle holes are fitted to vertical-return footprints to approximate columns/structures (11 and 5). Measured RGB is reprojected onto a JPEG atlas for floors, ceilings and vertical surfaces; unsupported texture samples fade to neutral color. Unobserved boundaries are closed by **inferred** surfaces. Ceiling height is simplified, and material seams, approximate microtexture, skirting, lighting and emissive diffuser geometry are illustrative, not survey-verified. These are not watertight precision survey meshes or faithful signage models. Walkability still uses the measured floor-return mask; no invented station extension is included. Source point data stays in repository; the v1.5 runtime loads only the smaller mesh bundles. See `scripts/reconstruct-mesh.py` and `scans/README.md`.
