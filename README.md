# Crease

A first-person, two-over browser cricket game. The innings ends after 12 balls or three wickets.

## Run locally

Use a recent Node.js version (22.12+ or 24 LTS), then run:

    npm ci
    npm run dev

Open the localhost address printed by Vite in a WebGL 2 browser. Use HTTPS for camera access on deployed sites or other devices. Build the static site with npm run build and serve the dist folder.

## Batter view

The default view puts your eyes in front of the stumps. Use fullscreen and stereo headphones for the stadium effect. Face the camera in a neutral stance when enabling it. The first clear view of your nose and ears sets the centre. Lean or turn slightly to look around. During a delivery the view tilts toward the incoming ball, then follows the shot from the crease.

Drag the pitch before playing, or hold Shift and drag or use the right mouse button during play. Release to recenter. Press V or click the camera-view button to switch between Batter and Broadcast. This is a single-screen first-person experience without a headset requirement or stereoscopic rendering. Use node eyes.test.mjs with the development server running to test view controls.

## Batting

Choose Enable camera and allow video access. Follow the prompts in the mirrored preview. Hold a green frame for just over a second to start, or choose Start now to skip alignment. Use How to play to adjust the resting bat angle. Keep the device still, face the light, and step back so both hands are visible. Leave space around you. Play empty-handed with hands together. Swing across the frame when the white contact ring turns green. The small bar below the mirrored preview shows motion. Shot power shows live swing strength and then the timing-adjusted power of a hit until the next delivery. Swing across your body to hit square on either side. A left or right arrow shows the direction detected in the mirrored preview. The tracker can bridge up to 140 ms with one wrist hidden after seeing both hands together. Fast, well-timed swings can score boundaries. After each delivery the timing label shows Perfect, Good, Early, Late or No swing. Timing is independent of swing power. The bat animation follows the line and height of the delivery. Contact uses a timing window, with launch speed and elevation estimated from the stroke and incoming ball.

Space or a tap plays straight. Arrow keys or a swipe aim left and right. Escape pauses and releases the camera. Resuming starts a fresh delivery with the existing score.

## Implementation and testing

Three.js renders the pitch, players, bat and ball. The game uses a generated stadium backdrop and simplified scoring. In Broadcast view, a field camera follows the ball to the rope or through the pickup and return throw. Nine fielders predict intercepts and chase with individual reaction delays. A ball reaching the boundary on the full scores six. A ball reaching it after a bounce scores four. When a fielder stops the shot, power and time to interception determine one or two runs. Pausing after contact completes the play. Run node fielding.test.js to verify interception and boundary outcomes. Deliveries slow near contact for camera play. Run node physics.test.js to verify flight and contact. Each ball is selected from yorkers, in-swing, out-swing, slower balls, good length, off spin, leg spin and bouncers. Consecutive balls differ. A missed bouncer above the stumps scores a dot ball. A mistimed loft can be caught.

## Camera tracking

The [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js) runs locally in a Web Worker using the [Lite model](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) in public/pose.task. The model and WebAssembly runtime load on camera activation. Keep both wrists, elbows and shoulders in view. Look for the green outline and Pose tracking indicator. Move your joined hands to line up the bat. The game estimates grip speed relative to shoulder width, accounts for torso rotation, and classifies high horizontal swings as pulls, low ones as sweeps, diagonal ones as cover drives and mostly vertical ones as straight drives. These are approximations. Run node gestures.test.js to check classification, catches and spin.

If the model cannot start or initially finds no player, Basic motion uses frame differences. A moving background can trigger a swing in this mode. Once pose tracking locks on, a lightweight wrist tracker follows motion between AI results. Missing joints suspend gesture detection until visible again. Repeated pose delays over 180 ms switch the session to Basic motion. No video is recorded or sent to a server.

Run node sides.test.js to verify side shots and node sidecamera.test.mjs with the local server running on port 5173 to check both directions in Chrome. Run node latency.test.js to measure simulated gesture onset. With Chrome and the dev server on port 5173, node input.test.mjs tests the wrist tracker against delayed and duplicate pose updates. These timings exclude physical camera latency.

With the dev server on port 5173 and Chrome installed, run node test.mjs for a Playwright smoke test using a synthetic moving video stream. This tests motion scoring, camera release, keyboard mode and a missed delivery. Actual responsiveness depends on frame rate, lighting and hardware.

## Development checks

See [ROADMAP.md](ROADMAP.md) for release plans. Run these checks from the project root.

    npm run build
    node --test *.test.js

With Chrome installed and the local server running on port 5173, run the following checks individually. Camera tests use simulated input.

    node gameplay.test.mjs
    node test.mjs
    node input.test.mjs
    node sidecamera.test.mjs
    node eyes.test.mjs
