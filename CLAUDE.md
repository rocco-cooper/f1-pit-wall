# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A 2D Formula 1 pit wall and strategy simulator: the user decides when their car pits and which tires to fit, racing three rivals in weather that changes from race to race. React 19, TypeScript, Tailwind 4, Vite, Vitest. `README.md` explains the behaviour of each system (wear, temperatures, fuel, rivals, ghost, weather) and has notes on extending weather and adding brake fade.

## Commands

```sh
npm run dev          # http://localhost:5173/f1-pit-wall/ (not the root, because of `base`)
npm test             # all tests, once
npm run typecheck    # both tsconfigs, see below
npm run build        # typecheck, then vite build

npx vitest run src/sim/ghost.test.ts                             # one file
npx vitest run src/sim/ghost.test.ts -t "is cleared by reset"    # one test
```

There is no linter.

Every push to `main` runs the tests and build, then deploys to https://rocco-cooper.github.io/f1-pit-wall/ (`.github/workflows/deploy.yml`). `base: '/f1-pit-wall/'` in `vite.config.ts` must match the repository name.

## Architecture

**The engine (`src/sim/`) is pure TypeScript**: no React and no browser APIs. `tsconfig.sim.json` type-checks it without DOM types, so a browser API there fails the build. The UI imports only from `src/sim/index.ts`.

**State flow:** `createSimulation(config)` in `simulation.ts` holds one immutable `SimState` and replaces it on every step. `useSimulation` calls `advance()` once per animation frame and puts the returned state in React. `App.tsx` creates each race (weather seeded by the race number in the URL, `SimConfig`, rivals) and passes state down to the components.

**Fixed step:** physics always advances by `FIXED_STEP` (1/240 s), so results don't depend on frame rate. Playback speed only multiplies the time passed to `advance()`; never change the step for it.

**One step** (`drive` in `simulation.ts`) computes grip from tires and wetness, then speed limit, speed and distance, then heat, wear and fuel. The other `sim` modules supply the pure functions it calls. A step that crosses the start line is split there, for lap times finer than one step.

**Values derived from state are not stored in it:** wetness, forecast, standings, ghost position and gap are computed from `SimState` by the caller (see `App.tsx`).

**Rivals are recordings.** `driveStrategy` runs each rival's whole race through the same engine before each new race, and `standings.ts` replays the resulting `LapRecord`s. This only works while cars don't affect each other; traffic would need all cars stepped together.

### Things that are easy to break

- **Corner limits** are computed once, at grip 1, then scaled by √grip each step. This is only valid while grip scales cornering and braking equally. An effect on just one of them needs `computeCornerLimits` rerun.
- **Pit stops** have no pit lane on the map: the car waits on the start line, and the stop's time counts towards the *following* lap.
- **Pinned lap times:** the last test in `ghost.test.ts` holds exact lap times. Retuning the car, tires or temperatures changes them; update them only when the change is intended.

## Conventions

- The engine uses SI units (metres, m/s, seconds, kg) with temperatures in °C. The UI converts for display and stays metric (`src/format.ts`).
- Colours are theme tokens in `src/index.css`.
