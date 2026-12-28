# Mini Flight Trainer: New York

A free drone flight game that runs in your browser. Fly Central Park and Billionaires' Row with a real
DJI RC-N3 controller, or with the keyboard.

![Central Park from the top of Central Park Tower](docs/top.jpg)

**Not affiliated with DJI.** This is an independent practice tool. See [NOTICE.md](NOTICE.md).

## Try it

Live version: https://rnakranie.github.io/mini-flight-trainer/ (or download `index.html` and open it in
Chrome or Edge; nothing to install, no internet needed). The first version, with its garden, jungle and
city, is still here as `classic.html`.

## What's in it

- **Real Manhattan:** about 8,000 real building footprints and heights around Central Park, from NYC Open
  Data, on the real street grid, plus the Midtown skyline to the south.
- **12 missions in 4 levels**, with stars, XP and ranks. Your progress is saved in your browser.
- **Free flight** with 10 beginner lessons, 9 landing spots to find and 20 golden orbs.
- **Land on any flat roof**, from a brownstone to Central Park Tower at 472 m.
- **Day, golden hour and night**, summer and autumn, and three wind settings.
- **Street, store and landmark names** over the view, like a satellite map (press `N` to hide them).
- **How to fly guide** on the home screen, with pictures for both the keyboard and the remote.
- **Settings** for wind, motor and city noise, stick response and motion blur.
- **Cine, Normal and Sport modes**, camera gimbal, Return Home, and obstacle sensing that is off in Sport.
- **Photos and videos are saved** to your computer, without the on-screen buttons.

| | |
|---|---|
| ![Menu](docs/menu.jpg) | ![Billionaires' Row by day](docs/day.jpg) |
| ![The Mall](docs/mall.jpg) | ![Bow Bridge](docs/bow.jpg) |
| ![Street and store names from above](docs/map.jpg) | ![Midtown at night](docs/night.jpg) |

## Connect your controller

1. Install **DJI Assistant 2 (Consumer Drones Series)** from DJI's website once. On Windows this
   adds the USB driver. Then close it completely, because only one program can use the port.
2. Turn the controller on and connect it to your computer with a USB-C **data** cable
   (some cables only charge).
3. Open the simulator in Chrome or Edge and click the controller button at the top, then
   **Connect controller**.
4. Pick the port named **DJI**, **"For Protocol"** or **"C5 - V1 ACM Ctrl"**. If you see more than one and no stick data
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

The keyboard works whenever a DJI remote isn't connected. Once it connects, the remote does the flying.

| Key | Action |
|---|---|
| `W` `S` | Fly forward and back |
| `A` `D` | Turn (slide sideways while mouse look is on) |
| `Q` `E` | Slide left and right |
| `Space` / `C` | Up / down (`Space` also takes off) |
| `Shift` (hold) | Go fast: Sport mode, with obstacle sensing off |
| Click the view | Mouse look. Click again for a photo, `Esc` to free the mouse |
| Arrow keys | Turn, and tilt the camera |
| `F` | Take off or land |
| `X` / `H` | Brake and hover / return home |
| `P` `B` `R` | Shutter, photo or video, recenter the camera |
| `1` `2` `3` | Cine, Normal, Sport |
| `V` `N` `K` `M` | View, names, key hints, mission menu |
| `Backspace` | Restart |

In menus, use the arrow keys or `W A S D` and `Enter`. On a remote, the right stick picks a mission and both
sticks down and inward starts it. To make the keys copy the two drone sticks instead, open **Settings**.

## Honest limits

- **Tested hardware:** used on one RC-N3 so far. This version was tested with a simulated controller.
  Reports from other controllers (RC-N1, RC-N2 and others) are very welcome.
- **Windows only so far.** It may work on macOS or Linux, but that hasn't been tried.
- **What is real on the map:** building shapes, roof heights and streets. Ponds, paths, trees and landmarks
  in the park are placed by hand, and the famous towers are simplified models.
- **It's a practice tool, not a copy of your drone.** Speeds are approximate values for a small
  drone, and real GPS, sensors and wind behave differently. Follow your local drone rules before
  you fly for real. Taking off or landing in Central Park is not allowed without a city permit.

Store and place names are only labels to help you find your way. They belong to their owners, who are not
involved in this project, and some positions are approximate.

## Build it yourself

```bash
npm install
npm run build   # writes index.html
```

The source is in `src/`: `main.js` (flight, lessons, setup), `game.js` (missions), `labels.js` (names),
`post.js` (final image effects), `nyc.js` (the city and
park), `citydata.js` (packed building data), `rc.js` (controller link) and `page.html` (layout).
`tools/` has the script that packed the building data and a controller test.

## License

[MIT](LICENSE). Credits for the controller protocol and bundled libraries are in
[NOTICE.md](NOTICE.md).
