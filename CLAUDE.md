# CLAUDE.md

2D F1 pit wall and strategy simulator: React 19, TypeScript, Tailwind 4, Vite, Vitest. `README.md` explains each system and how to extend it.

## Commands

```sh
npm run dev          # http://localhost:5173/f1-pit-wall/ (not the root)
npm test             # all tests, once
npm run typecheck    # both tsconfigs
npm run build        # typecheck, then vite build
npx vitest run src/sim/ghost.test.ts -t "is cleared by reset"    # one test; drop -t for the whole file
```

No linter.

Every push to `main` tests, builds and deploys to https://rocco-cooper.github.io/f1-pit-wall/ (`.github/workflows/deploy.yml`). `base: '/f1-pit-wall/'` in `vite.config.ts` must match the repository name.

## Invariants

- **Pure engine:** `src/sim/` has no React or browser APIs (`tsconfig.sim.json` enforces this). The UI imports only from `src/sim/index.ts`.
- **State:** `SimState` is immutable and replaced every step. Don't store what can be derived from it (wetness, forecast, standings, ghost, gaps, corner speeds).
- **Fixed step:** physics always advances by `FIXED_STEP` (1/240 s). Playback speed only scales the time passed to `advance()`.
- **Circuit IDs** are in shared links: never change one. A missing `track` means Madera.
- **Corner limits** are computed once at grip 1, then scaled by √grip. An effect on only cornering or only braking needs `computeCornerLimits` rerun.
- **Rivals are recordings** made by `driveStrategy` before the race. This only works while cars don't affect each other; traffic would need all cars stepped together.
- **Pit stops:** the car waits on the start line, and the stop's time counts towards the *following* lap.
- **`bestPlan.ts`** assumes a stop resets everything but race time and fuel, and that starting a lap later never means finishing it earlier. Other state that outlives a stop and affects speed (such as brake fade) breaks it.
- **Pinned results:** `ghost.test.ts` (last test) holds exact lap times; `bestPlan.test.ts` and `circuits.bestPlan.test.ts` hold exact best plans. Update them only for an intended change to the car, tires, temperatures or tracks.

## Conventions

- The engine uses SI units, with temperatures in °C. The UI converts for display in `src/format.ts` and stays metric.
- Colours are theme tokens in `src/index.css`.
- Check UI changes from 320px to 1920px: no horizontal scroll.

## Workflow & Reporting

Work in numbered slices; `git log` shows the latest.

**"Propose Slice N":** present the plan, then wait for approval before editing code.

**"Build it as proposed":** implement the slice, then run the tests and the build. List any changes from the proposal, and end with:

> Say "start the dev server" to try it, or "commit it as Slice N and push" to put it live.

**"Commit it as Slice N and push":** commit as `Slice N: short description`, push to `main`, and wait for the GitHub Pages deployment to succeed. Then reply with:

- "Slice N is live at https://rocco-cooper.github.io/f1-pit-wall/."
- Bullets for:
  - **Commit:** hash, `main`, and test count.
  - **Deployment:** status from the run log, and whether the live site matches the local build.
- A quick way to test the new feature: a specific race number and strategy.
- 2–3 short ideas for Slice N+1, with a top pick marked.

If the deployment fails, say so and show the error instead of reporting the slice as live. Debug it with `gh run list` and `gh run view <id> --log-failed`, or the GitHub API through `curl` if `gh` isn't installed.
