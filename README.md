[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/tronolllanj-creator/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/tronolllanj-creator/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# TUMBLEYARD

An original 2D physics sandbox. Build structures out of planks, crates, balls, wheels, ropes, bombs, balloons and springs; hit play and watch everything obey a small, hand-rolled rigid-body engine. Three star-rated challenges plus a free sandbox, all running from static ES modules with no build step and no dependencies.

Built for the `best-physics-sandbox-game-20261129-0300` bounty. This is original code: not a copy of any commercial game, and not the paddle starter kit.

## What's in the parts list

Every piece you place is rigid-body geometry with its own mass, restitution and friction.

| # | Part   | Shape              | Notes                                          | Cost |
|---|--------|--------------------|------------------------------------------------|------|
| 1 | Plank  | long thin box 120x14 | wood; drag to set length/angle                  | 1    |
| 2 | Crate  | box 46x46            | wood; stacks; rotates                           | 2    |
| 3 | Ball   | circle r 18          | bouncy                                          | 2    |
| 4 | Wheel  | circle r 24          | rolls, low friction                             | 3    |
| 5 | Rope   | chain of 5 pinned circles | hangs from an anchor point                   | 2    |
| 6 | Bomb   | circle r 16          | explodes on hard impact or after 2.5 s         | 4    |
| 7 | Balloon| circle r 20          | buoyant, lifts light loads, pops after 12 s     | 3    |
| 8 | Spring | pad 60x12            | very bouncy, static once placed                 | 3    |

Challenges cap your parts budget; free sandbox play is unlimited.

## Tools & controls

| Input           | Action                                            |
|------------------|---------------------------------------------------|
| Click / drag     | Place the selected part at the cursor (planks drag to set direction) |
| 1-8              | Select part                                 |
| R (held)         | Rotate a plank / crate 15 degrees             |
| G                | Toggle snap-to-grid (20 px)                 |
| E / right-click  | Erase the body under the cursor             |
| Space            | Play / pause                                  |
| F                | Flip gravity                                 |
| W                | Toggle wind (adjust strength with [ and ])  |
| C                | Clear all player parts                        |
| Esc              | Pause menu                                    |
| M                | Mute                                          |

## Challenges & stars

Each level has a goal, a target zone, a parts budget and a win check. Stars are earned from how efficiently you solved it (3 stars if parts used ≤ 60% of budget, 2 if within budget, 1 if over but the goal was still met).

1. **Topple the Tower** — a 6-crate tower sits on a platform at right. Knock every crate below the platform's top line using at most 8 parts.
2. **Bridge the Gap** — a 260 px gap cuts the floor at centre. Roll the steel ball from the left ledge into the green target on the right ledge using at most 10 parts.
3. **Sky Hook** — a target ring floats high at right. Land the ball in the ring using at most 10 parts (balloons and ropes are encouraged).

Winning shows a banner with your star count, a score breakdown (1000 per star + 50 per part left + time bonus), the parts you used, and Retry / Next buttons.

## How the small rigid-body engine works

- **Bodies** are simple structs: `kind` (`circle` or `box`), position, velocity, angle, angular velocity, size, inverse mass, restitution, friction, a static flag and a `dead` flag.
- **Integration** runs on a fixed `1/60 s` step. Gravity is 900 px/s² (flippable); wind applies a horizontal acceleration.
- **Collision detection** covers circle-circle, circle-box (closest point) and box-box via Separating Axis Theorem on both boxes' axes.
- **Response** applies an impulse with restitution plus Coulomb friction, followed by positional correction (80% of the penetration depth, 0.5 px slop).
- **Solver** iterates all contacts **3** times for stability.
- **Pins** are distance constraints (rope links, balloon tethers, planks pinned to static anchors) solved **2** iterations.
- **Springs** use a Hooke force between two anchor points.
- **Bombs** fire a radial impulse to every body within 180 px and spawn debris plus a screen shake.
- **Sleeping**: a body nearly still for 0.5 s sleeps and skips integration until something contacts it, which keeps towers from jittering.
- **Bounds**: static floor at `y = 660`, left wall `x = 20`, right wall `x = 1260`, open ceiling.

Sim never calls `Date` or `Math.random`; all randomness (spawn spread, particles) is driven by a single seeded `mulberry32` generator.

## Run it

There is no build step and no package manager. The game is a set of static ES modules under `game/`.

1. Copy or clone the project.
2. Serve the `game/` folder (any static server keeps the file:// and CORS behavior clean):
   ```
   # Python
   python3 -m http.server 8000  # then open http://localhost:8000/game/

   # Node
   npx serve game               # then open the printed URL

   # VS Code
   # Open the folder, then "Open with Live Server"
   ```
3. Open `http://localhost:8000/game/` (or your equivalent) in a modern browser. `game/main.ts` is the entry point — it hands control to the engine, the renderer and the audio module.

Optionally use the screenshot staging query to freeze deterministic scenes:
`?shot=start|play|collapse|end&seed=N`

## Project layout

```
game/
  main.ts          # entry point, wires modules, screenshot staging
  index.html       # canvas + boot
  src/
    config.js      # palette, constants, world bounds
    random.js      # seeded mulberry32
    parts.js       # part definitions (cost, color, shape)
    physics.js     # integrator, collisions, solver, pins, springs
    audio.js       # procedural WebAudio (thud, boom, pop, chime, wind)
    world.js       # game state, levels, scoring, particles
    render.js      # scene, HUD, screens, grid, drag ghost
  ...
```

ES modules only; the only imports are this project's own `./src` files. No network, no `fetch`, no `Date`, no unseeded randomness in the simulation.

---
*Original 2D physics sandbox — TUMBLEYARD.*
