# Xbox Battery

[Decky Loader](https://decky.xyz) plugin for Xbox controllers connected through the official Xbox Wireless Adapter with the [xone](https://github.com/dlundqvist/xone) driver.

[Português](README.pt-BR.md)

## Features

- Steam's own battery icon in the header, one per controller
- Charging bolt while the controller is on a cable
- Steam's "Turn off controller" works
- Plug a controller in with a USB **data** cable and it registers to the adapter, so it connects wirelessly when unplugged

Languages: English, Português, Español, Français, Deutsch, Italiano, 日本語, 简体中文. It follows Steam's language.

## Install

1. Download `xbox-battery.zip` from this repository's Releases page.
2. In Decky settings, enable developer mode.
3. Developer → Install plugin from ZIP file.
4. Restart Steam.

For cable pairing, unplug and replug the adapter once after installing, so the plugin can read its address.

## Good to know

- **The plugin runs as root.** It needs that to power off controllers, enable one xone debug message (to read the adapter address) and send the pairing command over USB.
- Tested on one setup: Bazzite (deck, NVIDIA), Xbox Series controllers and the official adapter.
- It relies on Steam internals, so a Steam update can break it.
- Batteries are matched to controllers by connection order, so with several controllers the levels can end up swapped.
- Battery levels are the coarse steps xone reports. While on a power-only cable, the last known level is shown.
- When you plug in a data cable, the controller disconnects and reconnects once. It is then paired to this adapter, so a console it was paired with has to be paired again.

## Build

```sh
npm install
npm run package
```

## Credits

- [xone](https://github.com/dlundqvist/xone)
- [TheNathannator's GIP protocol notes](https://gist.github.com/TheNathannator/c5d3b41a12db739b7ffc3d8d1a87c60a), source of the wireless pairing command

Not affiliated with Microsoft or Valve.
