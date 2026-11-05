# Mini Flight Trainer

A free drone flight simulator that runs in your browser. Plug in a DJI RC-N3 controller and practise
with the real sticks before you fly the real drone. No controller? The keyboard works too.

![Flying over the city](docs/city.png)

**Not affiliated with DJI.** This is an independent practice tool. See [NOTICE.md](NOTICE.md).

## Try it

Open the live version: `https://rnakranie.github.io/mini-flight-trainer/`
(or download `index.html` and open it in Chrome or Edge, no install needed).

You need **Chrome or Edge on a computer**. Firefox and Safari can't talk to USB controllers, so they
only work with the keyboard.

## What's in it

- **Real controller input** from a DJI RC-N3 over USB: both sticks, the camera dial, the C / N / S
  mode switch and the buttons.
- **Cine, Normal and Sport modes** with different speed and handling. Obstacle sensing works in
  Cine and Normal, and is off in Sport, like the real thing.
- **Takeoff, landing and Return Home**, including the stick combination that starts the motors.
- **Camera gimbal** you tilt with the dial, a Fn button to recenter, and a photo/video switch.
- **Three connected areas:** a garden with your H landing pad, a dense jungle with a river,
  waterfall, temple and treehouse, and a city with traffic, towers and a Ferris wheel.
- **Land on any flat roof.** Come down slowly onto a building, deck, bridge or the temple steps.
  Hit a wall, tree, car, person or water and it's a crash.
- **10 short lessons** from your first takeoff to landing on the H by hand.
- **Explore tab and golden orbs** to give you something to find.
- **Day, golden hour and night**, wind settings, and birds, people and traffic that react to you.

| | |
|---|---|
| ![Jungle temple](docs/temple.png) | ![Waterfall and lake](docs/lake.png) |
| ![City at night](docs/night.png) | |

## Connect your controller

1. Install **DJI Assistant 2 (Consumer Drones Series)** from DJI's website once. On Windows this
   adds the USB driver. Then close it completely, because only one program can use the port.
2. Turn the controller on and connect it to your computer with a USB-C **data** cable
   (some cables only charge).
3. Open the simulator in Chrome or Edge and click the controller button at the top, then
   **Connect controller**.
4. Pick the port named **DJI** or **"For Protocol"**. If you see more than one and no stick data
   arrives, disconnect and try the other.
5. The first time, a short setup asks you to move each stick, the camera dial and the mode switch,
   and press the buttons. Your answers are saved in your browser.

### If it doesn't connect

- **No DJI port in the list.** Check Windows **Device Manager**. A new "Unknown device" appearing
  when you plug the controller in usually means the DJI driver isn't installed yet. Install DJI
  Assistant 2 as above, unplug, plug back in, and reload the page.
- **Port is busy.** Close DJI Assistant 2 and any other drone software.
- **Nothing happens when you move the sticks.** Try the other DJI port, a different cable and a
  different USB port.
- **The dial, switch or a button isn't detected.** Skip it in setup and use the on-screen buttons
  or keys. Click **Copy controller data** in the controller panel and attach the result to an
  issue so support can be improved.

## Keyboard controls

| Key | Action |
|---|---|
| `W` `S` / `A` `D` | Left stick: climb and descend / turn |
| Arrow keys | Right stick: forward and back / sideways |
| `Q` `E` or mouse wheel | Tilt the camera |
| `1` `2` `3` | Cine, Normal, Sport |
| `T` / `L` | Take off / land |
| `H` | Return home |
| `Space` | Pause: brake and hover |
| `P` | Shutter (photo, or start/stop video) |
| `R` | Switch between photo and video |
| `F` | Recenter the camera |
| `V` | Change view |

## Honest limits

- **Tested hardware:** the sticks have been confirmed on one RC-N3. The camera dial, mode switch and
  buttons are detected automatically and haven't been confirmed on real hardware yet. Reports from
  other controllers (RC-N1, RC-N2 and others) are very welcome.
- **Windows only so far.** It may work on macOS or Linux, but that hasn't been tried.
- **Photo and video are simulated.** The buttons flash the screen and run a timer, but nothing is
  saved to your computer yet.
- **It's a practice tool, not a copy of your drone.** Speeds are approximate values for a small
  drone, and real GPS, sensors and wind behave differently. Follow your local drone rules before
  you fly for real.

## Build it yourself

```bash
npm install
npm run build   # writes index.html
```

The source is in `src/`: `main.js` (flight, lessons, setup), `world.js` (scenery and collisions),
`rc.js` (controller link) and `page.html` (layout and styles). `index.html` is the bundled result.

## License

[MIT](LICENSE). Credits for the controller protocol and bundled libraries are in
[NOTICE.md](NOTICE.md).
