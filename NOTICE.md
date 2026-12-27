# Credits and third-party notices

## Controller protocol

The way this project talks to a DJI remote over USB (the "simulator mode" request, the packet
layout and the checksums) was learned from the community projects below. This repository contains
its own JavaScript implementation (`src/rc.js`), not copied code.

- [Miniontoby/DJI_RC-N1_SIMULATOR_FLY_DCL](https://github.com/Miniontoby/DJI_RC-N1_SIMULATOR_FLY_DCL)
- [IvanYaky/DJI_RC-N1_SIMULATOR_FLY_DCL](https://github.com/IvanYaky/DJI_RC-N1_SIMULATOR_FLY_DCL)
- [Matsemann/mDjiController](https://github.com/Matsemann/mDjiController)

These projects are licensed under the Apache License 2.0. Thank you to their authors.

## Building data

Building footprints and roof heights come from [NYC Open Data, Building Footprints](https://data.cityofnewyork.us/City-Government/Building-Footprints/5zhs-2jue),
read from the packed copy in [anchitjaincfa/manhattan-3d](https://github.com/anchitjaincfa/manhattan-3d).

## Bundled library

- [three.js](https://threejs.org) 0.160.0, MIT License, Copyright © 2010-2023 three.js authors.
  It is included in the built `index.html`.

## Trademarks

DJI, RC-N3, Mini and related names are trademarks of SZ DJI Technology Co., Ltd. This project is
not affiliated with, endorsed by or sponsored by DJI. The names are used only to describe which
hardware the simulator is meant to work with.
