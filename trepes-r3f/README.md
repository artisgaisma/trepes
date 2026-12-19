# Loft stair · R3F (v2)

Parametric loft stair app built with **Vite + React + TypeScript + Tailwind CSS + React Three Fiber**.  
Sibling to the classic HTML pack in `../trepes` — that pack is not modified.

## Run

```bash
cd trepes-r3f
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

```bash
npm run build   # production build
npm run preview # serve the build
```

## Defaults (product brief)

| Item | Value |
|------|--------|
| Stair width | 95 cm |
| Floor-to-floor | 280 cm |
| Wall run | 315 cm |
| Risers | 14 × 20 cm (landing after 3) |
| Going / nosing | 22 cm / 2.5 cm → board 24.5 cm |
| Pitch | ≈ 42.3° |
| Landing | 95 × 95 cm @ 60 cm |
| Stringers | 3 × 50 × 250 mm per flight |
| Desk | 185 × 80 × 4 cm @ 75 cm under upper flight |

Internal units are millimetres; the sidebar shows centimetres for room sizes.

## Features

- **3D** — warm wood materials, OrbitControls, explode 0–100%, layer toggles, click a part for name / qty / cut / angle
- **Plan & Elevation** — SVG with dimensions, step numbers, pitch, stringer notch detail; Save SVG or Print/PDF
- **Parts** — grouped cut list; CSV / JSON export; print

Changing a control regenerates geometry, drawings, and the cut list from one params object.
