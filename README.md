# Apurv Gupta — 3D Game Portfolio

An interactive 3D portfolio built with **Three.js** and **Vite**. Visitors drive a car around a low-poly island; each glowing ring opens a section of the resume.

| Zone | What's there |
| --- | --- |
| Plaza | Voxel name letters (you can knock them over), About me ring |
| Education | Campus hall with a floating graduation cap |
| Experience | Three office towers that grow taller along the career path |
| Skills | A pyramid of tech cubes to smash |
| Projects | Billboards for Memories App and Reservation App |
| Certifications | Trophy pedestals + iNeuron extracurricular |
| Contact | Mailbox and signposts, email, phone, LinkedIn, GitHub |

Extras:
- Big readable info boards in every zone, floating labels, and light beacons over zones you haven't visited yet
- Street lights along every road that switch on one by one at night (plus headlights and a lighthouse beam)
- Two jump ramps, a turbo boost pad on every road, and 22 collectible stars (some only reachable mid-jump)
- Confetti when you discover a zone, synthesized sound effects (`M` to mute), a plane towing an "Open to work" banner
- Rain mode (🌧️ button or `Q`): storm clouds roll in and pour rain, puddles and splashes, wet shiny roads, lightning bolts with thunder
- A low-poly sports coupé with 7 paint jobs (🎨 button or `C`) and neon underglow at night
- Stop inside a ring and its panel opens by itself; minimap, quick travel, classic printable resume view, touch joystick on phones

## Controls

`W A S D` / arrows: drive · `Space`: drift · `Shift`: boost · `E` / `Enter`: open zone · `R`: reset · `N`: day/night · `Q`: rain · `M`: sound · `C`: change car colour · `H`: horn · mouse wheel: zoom

## Run locally

```bash
npm install
npm run dev
```

## Edit your content

Everything you'd want to change is in **`src/data.js`**: profile, links, experience, projects, skills and certificates. Links left as `''` are hidden automatically.

To-do before publishing:
- Add your `linkedin` and `github` URLs in `profile`
- Add project `links` (live demo / source)
- Add certificate `url`s
- Optional: put `resume.pdf` in `public/` and set `resumeUrl: './resume.pdf'`

## Deploy

```bash
npm run build
```

Upload the `dist/` folder to any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages). With Vercel/Netlify, just import the repo: build command `npm run build`, output folder `dist`.

## Code map

- `src/main.js`: renderer, camera, game loop, day/night
- `src/world.js`: island, roads, zones and every building
- `src/extras.js`: street lights, info boards, labels, ramps, boost pads, stars, plane, lighthouse, confetti
- `src/layout.js`: shared positions (road ends, ramps, boards)
- `src/weather.js`: rain, storm clouds, puddles, lightning
- `src/sfx.js`: sound effects
- `src/car.js`: car model and arcade driving physics
- `src/physics.js`: simple collision system and knock-able props
- `src/ui.js`: HUD, info panels, minimap and resume view
- `src/textures.js`: canvas-drawn signs and textures (no image assets needed)
