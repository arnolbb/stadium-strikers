# DESIGN.md — Stadium Strikers

Direction for the Make.fun best-soccer-game entry. Archetype: `instrument`
(Matte Carbon + Titanium + Amber), adapted to a night-match TV broadcast:
one dark instrument panel (the scoreboard), one signal amber (gold), team
red and team blue as the only other hues, everything else neutral green
pitch and dark stands. No gradients, no glow, no second accent.

## 1. Aesthetic Point of View
- **Reference World**: A night-match TV broadcast — floodlit striped pitch,
  dark stands, one black score bug in the top corner, amber highlights.
- **Surface Polarity**: Architectural Dark (game canvas) with a single light
  surface only where the rules demand it (the white ball).
- **Density**: Balanced Product — one focal point per screen (scoreboard in
  play, banner on a goal, result board at full time).

## 2. Color Tokens (90% Neutral / 10% Accent)
- `--bg-canvas`: `#101418` — page background and UI chrome
- `--bg-surface`: `#1B2A1E` — stands band behind the crowd
- `--pitch-a`: `#2E7D32` — pitch stripes (dark)
- `--pitch-b`: `#388E3C` — pitch stripes (light)
- `--fg-primary`: `#FFFFFF` — primary ink on dark (contrast 18.5:1 on `#101418`)
- `--fg-secondary`: `#B0BEC5` — scoreboard subline (contrast 9.7:1 on `#101418`)
- `--fg-muted`: `#E0E0E0` — hints bar text (contrast 14.0:1 on `#101418`)
- `--border-hairline`: `rgba(255,255,255,0.25)` — scoreboard rim
- `--accent`: `#FFC107` — single signal amber: controlled-player ring,
  shot meter, banners, focus ring
- `--accent-fg`: `#101418` — text on amber (contrast 11.4:1)
- Team hues (signal, not accent): red `#D32F2F` Falcons, blue `#1565C0`
  Sharks — always paired with a non-color cue (number, position, label).
- Crowd: 4 muted tones only (`#8D6E63`, `#78909C`, `#A1887F`, `#90A4AE`),
  never bright primaries — the stands stay background, never a second accent.

## 3. Typography & Optical Rules
- **Display Font**: system sans-serif, bold, tracking tight, line-height 1.04
- **Body / UI Font**: system sans-serif, regular/bold
- **Monospace Font**: none (scores are set in bold sans with tabular spacing)
- **Rendered sizes**: at most 6 distinct sizes per view (title 5, play 5,
  goal 5, full time 4)
- **Weights**: 400 and 700 only

## 4. Spatial Grid & Geometry
- **Max Container**: fixed 1280×720 view, scaled to the viewport
- **Primary Layout Motif**: centred score bug (560×64, radius 12) over a
  full-bleed pitch; hints bar pinned to the foot of play screens
- **Corner Radius Scale**: 3px (bars), 8px (hints), 10px (meter), 12px
  (scoreboard); overlay banners are full-bleed, radius 0
- **Blur Budget**: none — no backdrop blur anywhere
- **Performance Budget (M-10)**: game code (`game/`) ≤ 100 KB, entry snapshot
  ≤ 500 KB, 0 external assets, 0 network requests. Measured 2026-12-08:
  `game/` 61,384 B, snapshot 355,632 B — inside budget.

## 5. Motion & Affordances
- **Curve & Timing**: canvas animation only; confetti is the single
  celebration motion, ball trail shows direction and speed
- **Interactive States**: gold ring + arrow mark the controlled player;
  stamina bar turns red below 25; `:focus-visible` gets a 3px gold outline
- **Reduced motion**: `prefers-reduced-motion: reduce` disables the
  confetti burst (the GOAL! banner still shows); the tab auto-pauses when
  hidden
- **Post-match pose**: at full time the players spread out (winners with
  raised arms, keeper out of the box, losers apart) — never the kickoff
  cluster at the centre circle

## 6. Anti-Patterns Specific to This Brand
- Never a purple/pink/indigo gradient, glow orb, or gradient-clipped heading.
- Never a second accent colour — crowd, grass and nets stay neutral.
- Never decorative glyphs (stars, play triangles) or invented claims in copy.
- Never a title screen that shows a dimmed scoreboard or leaked HUD labels.
