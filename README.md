# F1 Pit Wall

A 2D Formula 1 pit wall and strategy simulator. Your car laps a circuit, burning
fuel and wearing out its tires, and you decide when to pit and what to fit. You race
three rivals with strategies of their own, at Monaco, Spa or the made-up Madera Strip.

![Race debrief after a rainy race](docs/screenshot.png)

```sh
npm install
npm run dev      # start the app
npm test         # run the engine tests
npm run build    # type-check and build
```

## Structure

```
src/
  sim/                 Pure TypeScript engine. No React, no browser APIs.
    track.ts           Turns control points into an evenly sampled track
    geo.ts             Builds tracks from real coordinates, and leads back to them
    car.ts             Car limits, corner and braking speeds, acceleration, fuel
    tires.ts           Compounds, wear and grip
    thermal.ts         Tire and brake heating, cooling and working windows
    weather.ts         Kinds of weather, track wetness and forecast
    ghost.ts           Lap recordings, ghost position and gap
    rivals.ts          Rival strategies, driven in advance
    standings.ts       Race order, gaps to the leader, rival positions
    result.ts          Total time and stints of a race
    debrief.ts         Where a race was won or lost against another car
    bestPlan.ts        Searches for the fastest plan for a race
    simulation.ts      State, fixed-step loop, lap timing and history, pit stops
    tracks/            Circuit layouts, and each one's pit stops, tire wear and race length
    index.ts           Public API; the UI imports only from here
  hooks/useSimulation  Connects the engine to animation frames, sets playback speed
  hooks/useMediaQuery  Tells whether the page matches a media query, such as a phone's width
  hooks/useImage       Loads a map image before it's shown
  hooks/useBestPlan    Runs the search in a worker once a race is finished
  bestPlan.worker.ts   The worker
  bestPlanText.ts      Says how far off the fastest plan a race was
  raceLink.ts          Reads and writes the race number, track, tire plan and time to beat in the address
  challenge.ts         Compares a finished race with the time to beat
  mapStyle.ts          Remembers the chosen map style
  cornerNames.ts       Lists the named corners, and remembers whether to show them
  cornerSpeeds.ts      Works out speeds and time lost in the named corners
  mapImages.ts         Places the satellite and terrain images, and credits them
  maps/                The images, and where they come from
  mapLayout.ts         Sizes the road and cars to suit each track's map
  gapScale.ts          Scale and label positions of the gap chart
  components/          Track map, telemetry strip, lap history, debrief, gap chart and controls
```

The engine uses SI units and a fixed time step, so the same inputs give the same
result at any frame rate. The UI converts units for display.

## Architecture & design decisions

**The rivals are recordings.** A, B and C each drive a full race through the same
engine as you before each new race, and the app replays their laps against yours. I
didn't run four live cars because nothing they do depends on you, so the result would
be the same with more work every frame. The recordings also hold the time at every 5 m
of track, so gaps are real time gaps, not estimates from distance and speed. The catch:
this stops working once one car can hold up another.

**Wear and temperature are separate penalties that multiply.** A fully worn tire loses
40% of its grip. A tire outside 85–105 °C loses up to 8% more. Neither changes the
other directly, but they're linked through speed: less grip means slower corners, which
put less heat into the tire. That's why slicks go cold in the rain as well as sliding
around.

**Brake temperature is a gauge, not a mechanic.** Braking heats both the brakes and the
tires, but brake heat doesn't reach the tires or lengthen a stop. Speed limits are
worked out once and rescaled by grip, which only works while cornering and braking
change together. Brake fade would break that, so it needs its own change.

**Left out for now**

- **Traffic and overtaking.** Cars pass through each other. Fixing that means running
  all four together.
- **Repeat showers and full wet tires.** It rains at most once a race, and intermediates are
  the only wet tire.

## Tracks

| | Madera Strip | Monaco | Spa-Francorchamps |
|---|---|---|---|
| Lap | 5,200 m | 3,337 m | 7,004 m |
| Race | 20 laps | 20 laps | 13 laps |
| Time standing in the pits | 20 s | 20 s | 16.6 s |
| Pit exit speed | 80 km/h | 60 km/h | 80 km/h |
| Wear per km (S / M / H / I) | 1 / 1 / 1 / 1 | 2 / 1.2 / 1 / 1 | 1.6 / 1 / 0.8 / 1 |

- Races last about 25 minutes on every track, because that's what the weather is timed for.
- Lengths are official. Pit times give the total loss of a real stop, about 22.0 s at Monaco and
  18.4 s at Spa. Wear is tuned for interesting strategies, not measured.
- Monaco and Spa follow real coordinates from [f1-circuits](https://github.com/bacinger/f1-circuits)
  (MIT, see `src/sim/tracks/LICENSE-f1-circuits.md`). `buildGeoTrack` smooths out kinks, which
  would act as impossibly tight corners, and stays within 3 m of the source. Monaco's start line is
  approximate.
- Real tracks are drawn north up, and `toLatLng` turns any point on one into a latitude and
  longitude. Madera is made up, so it has none.
- Hills don't affect the cars.
- **To add one:** put its coordinates and wear in a file in `tracks/`, then add it to `CIRCUITS`. Its ID
  goes into links, so don't change it later.

## Map styles

- Monaco and Spa can be drawn over a satellite or terrain image. Night, the plain map, is the
  default. Madera is made up, so it only has that.
- The style is remembered on your device and isn't part of a race link.
- The images are in `src/maps/`, already darkened so that the cars stand out. I didn't use a live
  map service: the map doesn't move or zoom, and this needs no key, sends nothing to third parties
  and can't be switched off. An image only downloads once its style is chosen.
- If one fails to load, the plain map stays. Once loaded, it gets a credit below the map, because
  the licenses ask for it. Sources, licenses and edits are in `src/maps/CREDITS.md`.
- **To add one:** list it in `MAP_IMAGES` with the coordinates of its corners. `imageArea` puts it
  in place. It should be in Web Mercator with north up, and cover the whole map.
- Monaco's terrain includes buildings, where Spa's is bare ground.

### Corner names

- Named on the map, in every style: Sainte-Dévote, Casino, the hairpin and Rascasse at Monaco, and
  La Source, Eau Rouge, Raidillon, Pouhon and Blanchimont at Spa. The Corners checkbox hides them,
  and your choice is remembered on your device.
- A small map leaves out names it has no room for: Raidillon and Pouhon on phones, and Pouhon on tablets
  and short desktop windows. They're still in the corner speeds panel, and selecting one there names it.
- They stay the same size on any screen, and cars drive over them.
- **To add one:** put it in `CORNER_NAMES` in `cornerNames.ts`, with the coordinates of a point
  from the circuit's trace and which way its name should sit. Check that it's clear of the road and
  other names on a phone. If it can't be, set `minScale` to the smallest map it fits on, in pixels
  per metre.

### Corner speeds

- At Monaco and Spa, a panel above the lap history shows how fast you took each named corner, and
  the time lost there to your fastest lap. It updates once you're 75 m past the corner.
- The speed is the slowest within 75 m of the corner, and the time is over the same 150 m. Time
  lost further down the next straight isn't included. Speeds are averages over 5 m, so they read up
  to 3 km/h high.
- Eau Rouge and Raidillon are 90 m apart, so about 60 m of road counts towards both. Don't add their
  times together.
- There's a bar for each lap, blue if the track was wet there. Its height includes tire wear too.
- Tap a corner to light up those 150 m on the map, with its name alone, and again to clear it.
  Below 1024 px the page scrolls up to the map, except on phones (below 640 px), where a small map
  stays pinned above the rows instead. It's always the Night style, as an image would need its
  credit. After the finish there's no map, so you can't.
- Or tap a corner or its name on either map, which scrolls to its row. The nearest corner within 24
  pixels counts, named or not. Ones less than 12 pixels apart can't be told apart by touch, so taps
  step through them: on small maps, Eau Rouge, then Raidillon, then neither. The rules are
  in `cornerTap.ts`.
- It's all worked out from the times in each lap's `trace`, so the engine knows nothing about it.
  Corners added to `CORNER_NAMES` appear in the panel.

## How tires and pit stops work

- Wear runs from 0 (new) to 1 (fully worn) and grows with distance. Compound
  numbers are in `COMPOUNDS` in `tires.ts`.
- Grip scales the car's cornering and braking. Speed limits are rescaled from the
  current grip on every step.
- A requested stop happens at the end of the lap. The car waits on the start line
  for `PitSpec.laneTime`, then rejoins at `exitSpeed` on new tires. The stop counts
  towards the following lap.

## Temperatures and fuel

- Braking and cornering heat the tires; braking heats the brakes. Both cool towards
  the air temperature, faster at higher speed.
- New tires start at 70 °C, below their window, so an out lap is slightly slower.
- Fuel burns with distance and its weight slows acceleration. It isn't refilled in
  the pits, and an empty tank doesn't stop the car.

## Playback speed and lap history

- 1×, 5× and 20× change how much simulated time passes per frame. The physics step
  stays the same, so the race is identical at every speed.
- `SimState.laps` holds one record per completed lap, with the compound and wear it
  finished on. A stop is marked on the lap whose time includes it, which is the one
  after the car was called in.

## Race distance and finish

- `SimConfig.raceLaps` sets the length, which depends on the track. At the end of the last lap the car stops on
  the line, `SimState.finished` turns true and nothing changes until a reset.
- The result is the sum of the lap times, so it's exact at every playback speed.
- A stop can't be requested on the final lap, because it would never happen.
- The best total survives a reset, but not a new race or a page reload. It's kept in
  `useSimulation`, because the engine only knows about one attempt.

## Debrief

- After the finish, the readouts make way for a comparison with each rival: tires used, and
  time lost in the pit lane, on wet laps and on dry laps. The three always add up to the gap.
- Pit stops count only the time standing in the pit lane. Slow laps on cold tires count as
  wet or dry laps.
- Lap 7 is compared with lap 7, and is wet if your track was wet when you started or
  finished it. A rival far ahead or behind meets the same rain on another lap, so the split
  between wet and dry is approximate.
- The line below picks the costliest run of up to four laps against the winner, or the best
  one against second place if you won. It leaves out time in the pit lane.
- A chart of the gap to each rival replaces the map, where every car is parked by then. You are
  the line at zero, and a rival above it is ahead of you. Each line ends on its total.
- It has one point per lap, taken as each car completes it. Stops are left in, so the gap jumps
  by 20 s on the lap after one. Hover, tap or use the arrow keys to read a lap's gaps.

## Best plan

- After the finish, the debrief's top row shows the fastest plan for the race and what you lost to
  it. It isn't a competitor, so it's not in the standings or the gap chart.
- It knows the real weather, where you only had a forecast. The text says "with hindsight" when rain
  was forecast. It also ignores traffic, like everything else here.
- `bestPlan` drives cars through the real engine a lap at a time, with any number of stops. A stop
  leaves only the time behind, so just the first car to reach the line each lap is worth stopping. Cars
  clearly behind another on the same, fresher tires are dropped.
- That takes about 2 seconds on a desktop. Trying every plan would never finish, so tests compare it
  with trying every plan in short races.
- It runs in a worker, starting when you finish. The result is kept through a reset.

## Rivals and standings

- Each rival in `DEFAULT_RIVALS` drives your car with a strategy of its own. `App.tsx`
  runs their races with the same `SimConfig` as yours.
- Their stops follow the weather, not lap numbers. A goes to intermediates a lap or so
  before rain is due, so false alarms catch it out. B goes once it rains, even lightly.
  C waits for a soaked track, which pays off in light rain and costs time in heavy rain.
- If they stay on dry tires, they stop once, when the tires reach a set wear. They pick the next
  tires by the distance left and how fast the track wears them.
- They know exactly when real rain starts and stops, where you only get the forecast.
  They don't know that a forecast is a false alarm until you do.
- A gap is the time since the leader was at the same place on track. When you
  finish, the standings switch to total times, including for cars still driving.
- Starting tires can be changed until the race begins, and are kept by a reset.

## Sharing a race

- Every race has a number, which seeds its weather. The page address always holds it
  (`?race=482913`), so the link gives anyone the same shower, forecast and rivals.
- Tracks other than Madera are in the link too (`&track=monaco` or `&track=spa`). Links without one,
  including all older ones, are for Madera. So are links with an unknown track, but their plan or time
  is dropped.
- Changing track keeps the race number, so the weather stays the same, but drops F.
- Refreshing restarts the same race. A missing or invalid number gives a random one.
- After a finish, the copied link also holds the tire plan of your best attempt
  (`&plan=M5-I6-M9`: mediums for 5 laps, inters for 6, mediums for 9). Whoever opens it races
  your car as F, with its total as the time to beat. F is kept through a reset or refresh, and
  dropped by a new race.
- `planStrategy` drives the plan through the same engine, which repeats your race exactly. So
  the link needs no lap times, and nobody can make up a time.
- The link gives away your strategy, but not your name. Plans with unknown tires, or laps that
  don't add up to the race distance, are ignored.
- Older links hold only a time (`&beat=1623.837`, in seconds). They still work, without a car.
- Changing the car or tires changes F's time along with what you can reach. Times in older
  links stay as they were. The weather never changes.

## Ghost lap

- The fastest lap of the run replays on the map as a hollow purple dot, starting
  each lap with the car. If it finishes first, it waits on the start line.
- A recording holds the lap time at each track point (every 5 m), not at every
  physics step. That keeps it small and lets the gap compare the two laps at the
  same place on track.

## Weather

- `createWeather` turns a seed into one of four races: heavy rain (50%), light rain (20%),
  a false alarm (15%) or dry (15%). Rain is due 3 to 14 minutes in and lasts 4 to 7. The
  UI uses the race number as the seed. A reset keeps the weather, so you can compare
  strategies.
- Light rain wets the track to a peak of 30–70%. A switch to intermediates starts to pay
  off near 50%, sooner in a long shower.
- The forecast is a range that narrows as the rain gets closer. If the rain comes, the
  range always holds the real time.
- Until 45 seconds before, heavy rain, light rain and false alarms all read "Rain risk".
  Then the forecast is exact, or the rain has missed. Dry races say so from the start.
- Wetness is worked out from race time alone, so it isn't stored in the state. The
  track takes 90 s of heavy rain to soak and 4 minutes to dry.
- Each compound has a dry and a fully wet grip, blended by wetness. Intermediates
  overtake dry tires at roughly 30% (hard) to 50% (soft) wetness.

## Where the next features go

- **Repeat showers:** `weather.ts` holds a single `Shower`. The physics only asks for the
  wetness at a time, but the forecast and `teamStrategy` expect one shower.
- **Brake fade:** rescaling limits by grip assumes cornering and braking change
  together, so a brakes-only effect needs `computeCornerLimits` rerun.
