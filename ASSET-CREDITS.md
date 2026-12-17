# 3D Asset Attribution & Modeling Briefs

Every external `.glb` asset used in this portfolio is stored locally under `public/assets/models/` and has a verified permissive license (`CC0-1.0`, `CC-BY 3.0`, or `CC-BY 4.0`). No assets are hotlinked at runtime and zero asset paths are fabricated.

## Attribution Credits (CC-BY Assets)

| Asset | Local Path | Creator | License | Source |
| --- | --- | --- | --- | --- |
| McDonnell Douglas F-15 Eagle | `public/assets/models/battle/f15-jet.glb` | PolyDucky | CC-BY 4.0 | https://skfb.ly/6QWGp |
| Flying gull | `public/assets/models/nature/bird-gull.glb` | Poly by Google | CC-BY 3.0 | https://poly.pizza/m/eMNhHDZakYp |
| Butterfly (Poly) | `public/assets/models/nature/butterfly-poly.glb` | Poly by Google | CC-BY 3.0 | https://poly.pizza/m/e9NAQQrCbLu |
| Hawk Lp Rigged | `public/assets/models/garuda/hawk-rigged.glb` | Sherkiz | CC-BY 3.0 | https://poly.pizza/m/RkN6MEbP6g |
| Golden eagle | `public/assets/models/garuda/golden-eagle.glb` | Poly by Google | CC-BY 3.0 | https://poly.pizza/m/2YF1DGWp4vx |
| S9 Mini Drone | `public/assets/models/sherlock/mini-drone.glb` | BlueMesh | CC-BY 4.0 | https://skfb.ly/6zyDP |

## Public Domain (CC0-1.0) Assets

| Collection / Model | Local Directory | Creator | Source |
| --- | --- | --- | --- |
| SWAT Character, AR/Sniper/SMG/Pistol/Shotgun, Tanks, Mountains, Watchtower, Bunker | `public/assets/models/battle/` | Quaternius | https://quaternius.com & https://poly.pizza/m/Btfn3G5Xv4 |
| Helicopter | `public/assets/models/battle/helicopter.glb` | kazuma | https://poly.pizza/m/EQJ2MECUbx |
| Trees, Crops Flowers, Bushes, Moss Rocks, Meadow Grass | `public/assets/models/nature/` | Quaternius | https://quaternius.com/packs/ultimatenature.html |
| Rigged Butterfly, Tree_01_Art, BranchFlowers01_Art | `public/assets/models/nature/` | Polygonal Mind | https://github.com/ToxSam/cc0-models-Polygonal-Mind |
| SciFi Columns, Double Gate Door, Stone Arch | `public/assets/models/garuda/` | Quaternius | https://quaternius.com |
| SciFi Drone, SciFi GlassScreen, Computer Large | `public/assets/models/sherlock/` | Polygonal Mind & Quaternius | https://github.com/ToxSam/cc0-models-Polygonal-Mind |
| Buildings, 4-Story & 6-Story Towers, Bridge, Streetlight, Antenna | `public/assets/models/city/` | Quaternius | https://quaternius.com |

## Custom Procedural Effects & Shaders

- Procedural atmospheric world sky shader dome with drifting procedural FBM clouds and solar disc glow (`src/engine/EnvironmentManager.ts`).
- GPU shared particle engine transitioning continuously across snow, glowing forest pollen/petals, golden sparks, holographic data streams, city light packets, orbital plasma, and `SANHITH` typography (`src/engine/ParticleEngine.ts`).
- Weapon muzzle flash, recoil spring, ejected spinning brass shells, glowing ballistic tracer bolt, volumetric sunbeams, oscillating meadow grass blades, liquid-metal Fresnel shaders, and forensic timeline threads (`src/scenes/*`).

## Optional Blender Modelling Brief (Custom Mechanical Eagle Enhancement)

For GARUDA, `hawk-rigged.glb` (`metarig|Fly`) and `golden-eagle.glb` are combined with procedural bronze/gold pinions and amber optical cores. If an offline custom hero sculpture is produced in Blender later, target `18,000–30,000` triangles, glTF 2.0 `.glb` binary with Draco/KTX2, articulated bones `Wing_L` / `Wing_R` with separated `PrimaryFeathers`, `SecondaryFeathers`, and `Coverts` groups, engraved filigree normal map, and emissive `AmberEye` sub-meshes.
