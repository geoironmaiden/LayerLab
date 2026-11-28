# LayerLab — 3D Print Profile Studio

A browser-based 3D printing recommendation tool prepared for deployment on Cloudflare Pages. It has **no build step, no external JavaScript libraries, no API key, no backend, no tracking, and no account requirement**.

## Features

- Upload and inspect **STL (binary/ASCII), OBJ, and 3MF** models. 3MF supports ZIP model components and normal build transforms.
- Drag-to-rotate, scroll-to-zoom local 3D geometry preview.
- Show dimensions, facets, mathematical enclosed-shell volume (with caveats), and a build-volume bounding-box fit test (including 90° XY rotation).
- Select a printer from Flashforge Adventurer 5M Pro, Adventurer 5M, Bambu Lab A1 / P1S, Prusa MK4S, Creality K1, or custom FDM machine.
- Change nozzle size/material, bed, filament type/density/temperature limits, flow starting limit, and spool price.
- Choose **Balanced, Quality, Speed, or Strength**; customize support preference, brim preference, model use and material condition.
- See starting values for temperatures, walls, layers, infill, fans, speeds, acceleration, retraction, initial flow ratio and pressure advance.
- Factor in a **maximum volumetric speed** cap and show the implied outer-wall maximum extrusion speed.
- Download OrcaSlicer-oriented **process JSON**, **filament JSON**, and a plain-text report.
- Saved configuration preferences in the browser's localStorage; files and meshes are not saved or uploaded.
- Installable PWA / cache core files after a successful first visit (requires HTTPS on hosting).

## Quick launch for Cloudflare Pages

1. Download the `LayerLab_Cloudflare_Pages.zip` archive supplied with this project.
2. Go to https://dash.cloudflare.com/ → **Workers & Pages** → **Pages** → create a Pages project using **Direct Upload**.
3. Drag the ZIP file to the Pages asset upload area and deploy. `index.html` is already in the ZIP root; you don't need to extract or build it.
4. Cloudflare gives the project its own `*.pages.dev` address. Re-deploy updated files through **Create deployment**.

Official reference: https://developers.cloudflare.com/pages/get-started/direct-upload/

## Local testing

Do **not** double-click `index.html` in some browsers; ES modules may be blocked under `file://`. From this folder, run:

```bash
python -m http.server 8080
```

Open http://localhost:8080 . Python can be replaced with any static web server.

## Workflow

1. Upload your STL/OBJ/3MF file. Rotate the preview with the mouse.
2. Select the printer, nozzle diameter, nozzle type, filament, and print priority.
3. Review warnings and the tabbed settings tables.
4. Download the JSON preset files or text report.
5. In **OrcaSlicer**, confirm you have an **exactly matching base process preset** (you can paste its name in the app's export area). Use **File → Import → Import Configs** for supported JSON presets. Orca versions and preset inheritance differ; if the JSON does not import, copy the values manually into a new User preset.
6. Open the original 3D model in OrcaSlicer, slice it, inspect overhangs/supports, and check actual mass and ETA in the slicer preview.

The preset export does **not** modify or bundle the uploaded model, and does not overwrite your printer's start/end G-code.

## Reference defaults

- The default profile is **Flashforge Adventurer 5M Pro / 0.6 mm hardened nozzle / Inland PLA Pro**, Balanced.
- Adventurer 5M Pro's build volume 220×220×220 mm: https://www.flashforge.com/products/adventurer-5m-pro-3d-printer
- Inland PLA Pro/PLA+ recommended nozzle 205–225°C: https://www.microcenter.com/product/611532/175mm_pla_plus_pla%29_3d_printer_filament_1_kg_22_lbs%29_spool_-_black_dimensional_accuracy_--_005_mm%2C_fits_most_fdm-fff_printers%2C_odor_free%2C_clog_free
- OrcaSlicer profiles and inheritance: https://github.com/OrcaSlicer/OrcaSlicer/wiki/how_to_create_profiles

Other generic-material ranges are deliberately broad **heuristics**, not manufacturer-certified values. Validate against the exact spool label, machine and plate.

## Limitations and safety

- LayerLab is **not a slicer** and contains no toolpath planner. It cannot produce G-code, exact material usage, exact print time, or a reliable automatic support structure.
- STL and OBJ files have no standard length units; LayerLab assumes **millimeters**. Check your slicer if the original object was designed in another unit.
- The 3MF model parser supports common model parts. Advanced multi-material metadata, curved triangles, slices, textures and slicer settings inside 3MF files are intentionally not imported.
- The displayed mesh enclosed-shell volume is only a mathematical volume from triangle normals; it may be wrong on open or non-manifold meshes and is **never** the actual extruded-filament volume.
- A bounding-box fit is not proof the object is printable or properly oriented. Check collision margins, brim, supports, bed clamps and toolhead clearance in the target slicer.
- Recommendations are conservative **starting points**, not automatically tuned printer/material profiles. Run first-layer, temperature tower, flow-rate, volumetric-flow and pressure-advance calibration as appropriate.
- OrcaSlicer JSON profile compatibility depends on the Orca version and exact inherited preset name, particularly for printers other than the default Flashforge.
- For ABS/ASA, provide appropriate ventilation and use a suitable enclosure. Abrasive filaments need hardened nozzles. Mechanical parts require application-specific strength validation.

## Source layout

- `index.html`: responsive accessible app
- `styles.css`: blueprint-inspired design system
- `model.js`: STL/OBJ/3MF parser and local preview
- `engine.js`: configurable rule engine and Orca JSON exporters
- `app.js`: UI state, import/export, validation and interactions
- `manifest.webmanifest`, `sw.js`, `icon*`: PWA install/caching

This is a self-hosted static web application. No account information or private 3D models were packaged into the deployment ZIP.
