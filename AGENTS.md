# Street Cricket: Sri Lanka
## Run and verify
Use Node 22.12 or newer. Run npm ci, npm test and npm run build. Use npm run dev for local play. Vite emits a static site in dist/.
## Architecture
src/cricket.js owns the Rapier world, fixed 120 Hz simulation, delivery state machine, timing grades and innings. Dimensions are metres, +Y points up and the striker faces -Z. The striker's popping crease is at z=0. The playable contact window is measured in seconds relative to that crease. Angular and linear velocity drive shot feedback. Only the active ball needs a dynamic body.
src/scene.js owns the behind-batter camera, lighting, grouped placeholder characters and neighborhood geometry. Static geometry is merged by material to limit draw calls. Character roots use foot-level pivots. Future GLBs can replace these roots using Three.js GLTFLoader and AnimationMixer.
src/main.js maps pointer and keyboard input to cricket actions, advances fixed steps and projects match state into the HUD. The renderer and DOM must never award runs. Keep input responsive and cap catch-up after an inactive tab.
## Milestone rules
One innings lasts five overs or three wickets. Each completed delivery counts exactly once. A 27 m radial boundary scores four after a bounce or six on the full. Shorter shots use distance for zero, one or two runs. A missed delivery reaching the stump envelope below bail height is bowled. The bowler automatically starts the first delivery and continues after a short result pause. Each delivery is tuned to pitch once near the middle of the road before reaching the batter.
## Planned work
Tune batting with playtest feedback first. Then add GLB animation and richer shots, selectable pace and spin, fielders and running, street rules, audio and Sinhala commentary, environmental events, replays, game modes and local progression. Benchmark on ordinary desktops before adding costly rendering effects. Keep physics regression tests deterministic and run them before changing delivery or scoring constants.

src/software.js provides a Canvas 2D projection of the same Three.js geometry when WebGL 2 is unavailable. It caches the static neighborhood and redraws moving players and the ball.

The fixed batting camera composites live 3D equipment, players and ball over public/galle-sunset.webp, a clean environment plate based on the supplied Galle reference. The sunset, ocean, houses and palm shadows are baked into this plate. WebGL renders real-time actor shadows onto a transparent receiver. The software path uses projected contact shadows. A moving camera will require depth layers or a full 3D environment.

src/ocean.js animates the ocean portion of the Galle plate at 24 Hz in both renderer paths. Water patches are registered to the same centered cover transform as the background. Update these masks if the backdrop changes. Reduced-motion preferences show the still plate.


src/audio.js creates synthesized Web Audio effects for a quiet ocean bed, pitch bounce, bat strike and boundary cheer. Audio starts after the first user gesture to satisfy browser autoplay restrictions. The header sound control toggles all audio.

Batting uses the selected shot style in src/main.js and maps its bias, lift and power to the ball impulse in src/cricket.js. Players choose cover, straight, pull, cut or sweep from the HUD, then use left click for the selected ground shot, right click for a loft, or Space to block. The five-over chase target is 25 runs. The innings ends as soon as the target is reached, after 30 balls, or after three wickets, then shows a win or loss message.

The placeholder batter is assembled from pivoted leg groups and an arm group so a batting event can animate footwork, weight shift, swing arc and follow-through. Shot quality is adjusted by the delivery bounce location and contact height.

## Update: touch, delivery variety, fielding and running
Each delivery is planned in cricket.js planDelivery(): random line, pace, length (bouncer, full, good, short) and 8% wides. The release vertical speed is solved so the first bounce lands on the planned spot. The bowler runs in over the 1 s windup (state.runup). Six fielders (HOMES) chase the predicted landing point; a ball inside reach before its first bounce is a catch (80%), a low ball is fielded and thrown to the end of the first unfinished run. The player commits runs with match.run() (button, R key, or tap after contact): each run takes RUN_T seconds, up to 3, and a run still in progress when the throw arrives is a run out. Wides add a run and do not count as a ball. Touch: tap = selected shot (tap x aims), LOFT / BLOCK / RUN buttons in the dock. Rapier was not installed when this was written, so tests were run only against a stub physics engine: run npm ci, npm test and npm run build, then tune constants against the real ball.

## Update: automatic play and less UI
Bowling is always automatic: the first ball starts on load and each ball follows the result pause. The only button left is Play again after the innings ends. Options (persisted in localStorage key sc-opts, applied with match.setOptions): autoRun commits one run on a clean ground shot (quality above 0.55, never on a loft or block); fast shortens the windup to 0.55 s and the result pause to 0.4 s. Fielders always throw automatically once they have the ball. Controls appear only when relevant: LOFT and BLOCK while a ball is coming, RUN after contact, the timing meter only during a delivery. The footer is shown only on pointer devices.

## Update: contact effects, slow motion and batter stats
scene.js has a pool of 40 dust and spark puffs (burst, updated in render). main.js bursts dust on each bounce, a gold spark on a clean ground shot and a grey one on a block. Slow motion (opts.slowmo, default on) stretches real time to 0.35x for 0.7 s after a clean hit and 0.4x for 1.1 s after a wicket; it only changes the pace of the simulation loop, never the scoring. Batter stats in cricket.js: batRuns (runs off the bat, excluding wides), fours, sixes, dots. Average is batRuns per dismissal; strike rate is batRuns per 100 legal balls.

## Update: replays, fielder poses, pace and spin
scene.js adds fielder builds and poses (run, crouch, dive, throw), a bowler follow-through, and an umpire who raises both arms on a wicket or six (state.signal). setReplay swaps to a side camera on a plain background; main.js replays the recorded ball path for six and wicket results. cricket.js holds the result pause 1.8 s longer when state.big is set, so the replay fits. Pace options: mixed (default), fast (12.6 m/s and up) and spin (a sideways turn after the bounce, state.turn). The two nearest fielders chase the landing point; the others shift toward the same side to cover gaps.

## Update: single pitch and yorkers
A delivery may bounce only once before the stumps. After the first landing the ball can rise, but a second landing is absorbed in cricket.js (state.risen, the vertical velocity is zeroed) so the ball skids to the stumps. Yorker length pitches 1.4 to 2.2 m from the batter. A shot played at a ball pitching closer than 4 m loses half its quality, except a block, so a yorker must be blocked or its drive is mistimed. Tests check one landing per delivery and that a yorker's bounce is close to the batter.
