# ESTORA — Brand Film Production Pipeline ("The Birth of a Landmark")

## Why a Dedicated Offline 3D / Video Render Pipeline Is Required

True photorealistic architectural visualization (ray-traced global illumination, physically accurate caustics, natural vegetation, micro-textured travertine, and realistic human-scale construction choreography) requires offline path-tracing or AI video synthesis—not browser-only procedural primitives.

`CinematicIntro.tsx` in `apps/web/src/components/motion/CinematicIntro.tsx` supports **automatic native `<video>` playback** (`muted` by default, `playsInline`, chapter-synced overlays, Skip/Replay controls, `prefers-reduced-motion` bypass, and seamless hero poster transition) as soon as the rendered film is placed at:

- `apps/web/public/videos/estora-brand-film.mp4` (H.264 / MP4, 1080p/4K, <= 18 MB)
- `apps/web/public/videos/estora-brand-film.webm` (VP9 / WebM adaptive fallback)

*(When those video files are not yet present, the component uses the interactive WebGL fallback or static architectural hero poster.)*

## 7-Shot Storyboard & Consistent Architectural Reference

**Master Building Identity (consistent across all 7 shots):**
An asymmetric L-shaped cantilevered modernist residence in New Cairo's Golden Square: honed warm Egyptian travertine limestone wing walls, deep walnut timber soffits with recessed linear warm LED coves, low-iron bronze-framed floor-to-ceiling glass curtain walls, a cantilevered upper master suite hovering over a dark-slate courtyard infinity lap pool, and mature Mediterranean olive and date palm landscaping.

1. **Shot 01 — The Site (0.0s–2.5s)**: Elevated aerial drone descent over a contoured desert-limestone plot bordered by modern Cairo boulevards; survey boundary markings appear; minimal warm daylight.
2. **Shot 02 — Engineering the Foundation (2.5s–6.0s)**: Match-dive into a shored excavation pit with secant concrete piles, steel rebar mats, formwork, and progressive raft concrete pouring.
3. **Shot 03 — The Structure Rises (6.0s–10.0s)**: Smooth orbiting construction time-lapse showing reinforced concrete columns, cantilevered floor slabs, core staircases, tower crane, and scaffolding.
4. **Shot 04 — The Architectural Masterpiece (10.0s–13.5s)**: Match-cut material transformation as scaffolding clears and travertine stone cladding, walnut soffits, bronze mullions, and curtain-wall glass lock into place.
5. **Shot 05 — The Environment Comes Alive (13.5s–16.5s)**: Courtyard infinity pool fills with reflective water, floating travertine stepping pads, olive & palm trees, and pathway bollards illuminate.
6. **Shot 06 — The Hero Reveal (16.5s–20.5s)**: Sweeping low-angle golden-hour orbit approaching the illuminated main entrance across the pool reflections.
7. **Shot 07 — ESTORA Brand Reveal (20.5s–23.0s)**: Dark architectural composition revealing the **ESTORA** wordmark and `"FIND MORE THAN A PROPERTY. FIND YOUR PLACE."` with a thin muted-gold (`#B69A62`) line before wiping cleanly into the homepage hero.

## Recommended Production Tools
- **Offline 3D Path-Tracing**: Blender Cycles / Unreal Engine 5.4 (Lumen + Path Tracer) + DaVinci Resolve (ACEScct color grade) -> export H.264 `.mp4` + VP9 `.webm` via FFmpeg.
- **Controlled AI Video Generation**: Seed every shot with a locked reference image (`apps/web/public/images/properties/hero-villa-new-cairo.jpg`) using Veo 3 / Runway Gen-4 / Kling with matched camera motion vectors and composite in DaVinci Resolve.
