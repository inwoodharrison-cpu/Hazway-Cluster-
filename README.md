<h1 align="center">Hazway Cluster</h1>

<p align="center">An original instrument cluster in black, white and Portimao Blue with the Hazway logo, for BMW iDrive 7 (MGU) head units, installed through the community MGU Store.</p>

<p align="center"><img src="docs/images/hazway.png" width="900" alt="The Hazway cluster at 45 mph in fourth, playing music"></p>

## What it shows

An original design, not a copy of any BMW cluster:

- **Middle:** the Hazway H, large,, with a road running into it. The road's centre dashes move with your speed.
- **Speed and gear:** on one row either side of the logo, the same size: the speed in mph on the left with a blue line under it that fills with speed, the gear on the right with a matching line that fills with the revs and the drive mode (COMFORT, SPORT ...) under it.
- **Bottom:** a rising wedge of rev segments, 0 to 8000 rpm: Portimao Blue, white in the shift zone, red past the redline.
- **Now playing:** the song title and artist in the middle, on both layouts, from whatever the car itself shows as playing (Spotify or any app over CarPlay or Bluetooth). There's room for long names in full; only a very long one drops to a smaller size and, past that, ends in "...". Empty when nothing plays; it never touches the rev bars. Where the car gives only the artist and the album, the title is taken from the phone itself or the media tile, never the album in its place.
- **Far sides:** slim fuel (left) and oil temperature (right) bars. Low fuel and hot oil turn red; cold oil is blue.
- **Bottom strip:** the clock, the range in miles and the outside temperature. BMW's own gear letter and warning lights stay visible.
- **Font:** Outfit, a clean geometric typeface. **Colours:** black, white and Portimao Blue.

### Hazway Track (Sport and Sport Plus)

<p align="center"><img src="docs/images/hazway-track.png" width="900" alt="Hazway Track in Sport"></p>

The same style for spirited driving: a smaller H, and in the middle live **torque in Nm** and **power in bhp**, each with a bar that fills as you accelerate and holds its peak for a moment. The 0-60 mph timer (with your best) sits under the speed, boost and oil temperature under the gear. Torque comes from the car's own engine torque signal; power is worked out from torque and revs, and the bars are scaled to the B58's 500 Nm and 285 kW (`config.engine` in app.json).

### Hazway M

Two rev brackets after BMW's M view, with the Hazway H in the middle. Pick it once on the **Themes** page: it changes with the drive mode by itself.

<p align="center"><img src="docs/images/hazway-m.png" width="900" alt="Hazway M in Sport"></p>

<p align="center"><img src="docs/images/hazway-m-sport-plus.png" width="900" alt="Hazway M in Sport Plus at the shift point"></p>

- **Eight outline colours:** blue, red, yellow, green, orange, purple, ice and white. Tap the design on the Themes page, then tap a colour beside it. Your colour stays in every mode and turns red in Sport Plus (Settings can turn that off, or make Comfort white).
- **Sport Plus** widens the brackets and clears the sides away. At the shift point the outline and the gear light up red.
- **Phone map** (with Maps on cluster): the brackets run out to the sides and the map fills the screen behind them.
- **Cabin lights:** with Hazway Ambient on, they change to the colour you pick on the dash, by themselves. Picking a look in Hazway Ambient takes over until your next pick on the dash (its setting *Match the dash* turns this off).
- Tyre pressures and temperatures, oil, fuel, now playing, clock, range, outside temperature.

### Neon, GT, Classic, Curve and Toolkit

Drawn live by the display like Hazway M, each in the same eight colours (buttons beside the design), with a start-up sweep, shift lights, the phone map, full brightness day and night and cabin lights that match. A tap on one picks it for every drive mode.

<p align="center"><img src="docs/images/hazway-neon.png" width="900" alt="Hazway Neon"></p>

**Neon** - one glowing outline round each side, everything in one colour, the map between them.

<p align="center"><img src="docs/images/hazway-gt.png" width="900" alt="Hazway GT"></p>

**GT** - a big rev ring over honeycomb mesh that turns amber, then red, towards the shift; power, torque, boost and temperatures beside it.

<p align="center"><img src="docs/images/hazway-classic.png" width="900" alt="Hazway Classic"></p>

**Classic** - round dials in polished rings over a lit panel, after BMW's of the nineties.

<p align="center"><img src="docs/images/hazway-curve.png" width="900" alt="Hazway Curve"></p>

**Curve** - two long blades of light at the edges and a road at night that moves with your speed.

<p align="center"><img src="docs/images/hazway-toolkit.png" width="900" alt="Hazway Toolkit"></p>

**Toolkit** - a milled metal tray of instruments, modelled in 3D: thirty-two rev lights, a steel ball that rolls with the g, boost and fuel in glass, tyres that roll with your speed and steer in corners, their pressures, and a 0-60 clock. The front wheels are turned by the cornering force (the car sends the app no steering angle), so they don't move when parked. With the map on, it opens in the middle of the tray. Not yet tried on a car (3.5.0).

#### All eight colours

<p align="center"><img src="docs/images/hazway-theme-page.png" width="900" alt="The Themes page: tap a design, then a colour"></p>

<p align="center"><img src="docs/images/hazway-m-colours.jpg" width="900" alt="Hazway M in eight colours"></p>

<p align="center"><img src="docs/images/hazway-neon-colours.jpg" width="900" alt="Hazway Neon in eight colours"></p>

<p align="center"><img src="docs/images/hazway-gt-colours.jpg" width="900" alt="Hazway GT in eight colours"></p>

<p align="center"><img src="docs/images/hazway-classic-colours.jpg" width="900" alt="Hazway Classic in eight colours"></p>

<p align="center"><img src="docs/images/hazway-curve-colours.jpg" width="900" alt="Hazway Curve in eight colours"></p>

<p align="center"><img src="docs/images/hazway-toolkit-colours.jpg" width="900" alt="Hazway Toolkit in eight colours"></p>

Ideas for the layouts came from other people's MIT-licensed cluster themes: supercrossed/artura-cluster (GT), markoni1408/mgu-e39-m5-cluster (Classic) and alexarghir98/AAR (Curve). They are drawn anew; none of their code or pictures is used. The brackets' shape follows the measurements published by [markwwd/BMW-Apps](https://github.com/markwwd/BMW-Apps) (MIT). No BMW artwork or font is used.

### Shift light

A row of Portimao Blue segments along the top fills from both ends in towards the logo as you near the shift point, then the whole row flashes. By default it counts in over the last second before the shift point, by how fast the revs are climbing; Settings → Shift lights can set it to a fixed rpm band instead. Set your redline and shift point in Settings.

### Start-up and mode change animation

Each time Hazway comes on (starting the car, or changing drive mode) the H draws itself in, the road runs out of it, and the revs and shift light sweep up and back down. While the car is moving, the revs and shift light always show the real values: only the logo draws in and a glint runs along the shift light.

<p align="center"><img src="docs/images/hazway-startup.png" width="480" alt="Start-up animation frames"></p>

### Drive modes

Out of the box **Change with SPORT / COMFORT / ECO PRO** is on: Comfort and Eco Pro show **Hazway**, Sport and Sport Plus show **Hazway Track**. Each one can be changed (or set to Off) in Settings.

It is set up for a UK G20 M340i: mph and miles, °C, psi, bhp, a 24-hour clock on UK time, a 59 L tank, and the B58's 500 Nm and 285 kW. With the Waze map turned on, the road and logo make way for the map in the middle.

## Hazway Music

<img src="docs/images/music-icon.png" width="72" align="left" alt="Hazway Music icon">

A second app for the centre screen: what's playing with its **lyrics, timed to the song**, and with your Spotify linked, **album art, play / pause / skip and your playlists**. 

<p align="center"><img src="docs/images/music-now.png" width="900" alt="Hazway Music: now playing with timed lyrics"></p>

The whole page takes the colours of the cover, and the record comes out of its sleeve while the music plays.

<p align="center"><img src="docs/images/music-title.png" width="900" alt="Hazway Music without lyrics: the song large beside its cover"></p>

- **Now Playing:** the song, artist and album, a progress bar, and the lyrics. The line being sung stands large and **fills word by word as it is sung**, on a steady clock that doesn't jump, hurry or fall behind. Where a song's lyrics have a time for each word those are used; most only have one for each line, and the words between are spaced by their syllables at the song's own pace. It all runs by itself; *Lyrics timing* in Settings moves them if your car's sound is always a little early or late.
- **Works without linking anything:** it follows whatever the car shows as playing (Spotify through CarPlay, the radio, Bluetooth, USB), finds the lyrics for it and shows the real album cover (looked up on Deezer) in place of the Hazway disc.
- **With Spotify linked (Premium):** album art, the buttons play, pause and skip on your phone's Spotify (so through CarPlay), and the **Playlists** tab starts any of your playlists. Spotify's own position makes the lyric timing exact.
- **Lyrics** come from [LRCLIB](https://lrclib.net), a free open lyrics database, and, when it has nothing timed, from NetEase Cloud Music's much bigger catalogue. Only the same song at the same length is used, so a live or radio version's timing never gets in. Songs you've played before are kept on the car and show without internet. The rare song neither has says so.
- **Settings:** lyrics while driving (on by default; turn off to hide them on the move), lyrics size, timing.

<p align="center"><img src="docs/images/music-playlists.png" width="900" alt="Your Spotify playlists"></p>

**Without internet** (no phone connected to the Store) the app still shows the song, artist, album, position and the **album cover**, all from the car itself, and the lyrics of every song saved before. A song without saved lyrics is noted, and its lyrics are fetched by themselves the next time the car is online. Play, skip and playlists go through Spotify, so those need internet; the car's own buttons always work.

**Internet:** new lyrics and Spotify need the car online through MGU Store's **internet uplink** (Store → Settings → Internet): your phone's hotspot over Wi-Fi, a USB Ethernet or LTE stick, or USB tethering. Note: tethering an iPhone **over USB** stops USB music from that phone while it tethers; Wi-Fi hotspot or a stick avoids that.

**Linking Spotify** (once): open the **Spotify** tab, tap **Link Spotify**, scan the code with your phone, sign in to Spotify and tap **Agree**. The car never sees your password: the page on this repository's GitHub Pages (`docs/spotify/`) just passes Spotify's one-time code to the car, which can only use it with a secret that never leaves the car. Unlink there any time.

<p align="center"><img src="docs/images/music-link.png" width="900" alt="Linking Spotify with a QR code"></p>

It needs a Spotify app of your own (free, at developer.spotify.com, needs Premium): its Client ID goes in `apps/hazway_music/app.json` → `config.spotify.clientId`, with the redirect URI `https://inwoodharrison-cpu.github.io/Hazway-Cluster-/spotify/` and this repository's GitHub Pages on (`main`, `/docs`).

## Hazway Ambient

<img src="apps/hazway_ambient/icon.png" width="72" align="left" alt="Hazway Ambient icon">

The cabin's ambient light, the Hazway way: **120 named colours** in 12 families, a mixer for **any other colour**, and **50 animated looks** (Hazway, Aurora, Dubai Nights, Synthwave, Lava, Thunderstorm ...), each at three speeds. **Reactive** looks follow the revs, your speed, the corners, the engine warming up, the weather, the time, the album cover in Hazway Music or your Hazway Cluster theme. The **Maker** builds your own from up to five colours and 14 movements. There are two-tone pairs, a look for the night, shuffle, and three welcome effects.

<p align="center"><img src="docs/images/ambient-looks.png" width="900" alt="Hazway Ambient: animations"></p>

<p align="center"><img src="docs/images/ambient-react.png" width="900" alt="Hazway Ambient: reactive looks"></p>

<p align="center"><img src="docs/images/ambient-maker.png" width="900" alt="Hazway Ambient: make your own"></p>

- **Whole car, or upper and lower lights** each in their own colour, with brightness in steps of 10%.
- **Driving modes:** Sport starts out red (Lava); any mode can have its own look, BMW's own light, or the usual one.
- **My looks:** ten places for your own.
- **On the move** the lively animations (Party, Heartbeat, Storm, Hot and Cold, Festive) hold back to a slow drift of the same colours.
- It starts with the car, gives the lights back to BMW when you lock the car, so the car can sleep. **Back to BMW's own light** does the same at any time.

**One ambient light app at a time:** remove Ambient config (or any other) before turning this one on, or the two overwrite each other's colours. The car takes about five light commands a second, so the animations are slow colour movements between the two sides of the cabin rather than fast effects. Built on the light control of [Ambient config](https://github.com/cauliflowermossgrape/idrive7-apps) (MIT), without its headlight functions. Tested on a simulated light controller, not yet on a car: try it parked first.

## Hazway Arcade

<img src="apps/hazway_arcade/icon.png" width="72" align="left" alt="Hazway Arcade icon">

Three games for when you're **parked**, on the iDrive knob or the touchscreen. Best scores are kept. No internet needed.

<p align="center"><img src="docs/images/arcade-menu.png" width="900" alt="Hazway Arcade: Motorway, Deep space and Brick breaker"></p>

- **Motorway:** weave through the traffic as it gets faster. Turn the knob to change lane; close passes and bolts fill the nitro, press to use it.
- **Deep space:** waves and meteors, triple shots, shields and bombs. Three lives.
- **Brick breaker:** the first wall is the H, five more after it.

<p align="center"><img src="docs/images/arcade-motorway.png" width="900" alt="Motorway"></p>

Push the knob left to pause. **It never plays while the car moves**, and there is no setting to change that. It needs the Store's Renderer. Pictures by [Kenney](https://kenney.nl) (CC0).

## HazTube

<img src="haztube/apps/jap_ridetube/icon.png" width="72" align="left" alt="HazTube icon">

YouTube in the car: search, your subscriptions and playlists, and downloads that play without internet. It is **[RideTube](https://github.com/JustAnotherPU/ridetube) by JustAnotherPU** (GPL-3.0) under another name. In the Store, add his source `JustAnotherPU/ridetube` (**Releases**) as well: the player comes from there. If RideTube is already installed, remove that app first. More in [haztube/](haztube/README.md).

## Install on the car

1. Put this folder's contents on the `main` branch of a GitHub repository of your own. `mgu-repo.json`, `apps/`, `shared/`, `kit/` and `tools/` must be at the top of the repository, not inside another folder.
2. In **MGU Store** on the car, open **Settings → Add source**, enter `your-github-name/your-repo-name` and pick the **main** branch. (A private repository needs a GitHub token in the Store.)
3. Keep the official `robertnisipeanu/idrive-apps` source added too: the Store installs the **cluster-render** dependency from it.
4. Install **Hazway Cluster** (and **Hazway Music** if you want it). The Store builds it on the head unit using the BMW SDK from a stock app already there, so no BMW files are in this repository.
5. **With the car parked**, open **Hazway Cluster** from the apps menu. It follows the drive mode buttons straight away (see Drive modes); turn that off on the Themes page to pick one layout, or Off for BMW's own cluster.

## First drive checklist (parked)

This has been built and run on the desktop test bench, not yet on a car. Before you drive with it:

- Check the speed, gear, fuel, range and oil temperature against BMW's own readouts.
- Check that BMW's warning lights still show on top.
- Keep **cluster-render** up to date in the Store: versions before 0.8.18 could drop every cluster layer about 10 seconds after it appeared and bring it back 30 seconds later, and 0.9.0 stopped shader-heavy themes restarting the cluster.
- Compare the torque and power readings with the M sport display on the centre screen, if you have it.
- Press Comfort, Sport and Sport Plus and check each shows the layout you expect.
- Check the shift light comes on before your redline (Settings: redline and shift point).
- Play something on Spotify and check the title and artist show in the middle (some cars or firmware may not share it).
- Check that picking **Off** brings back BMW's cluster, and again after switching the car off and on.
- The clock is set to UK time; change the time zone in Settings if the car is elsewhere (it also decides when the night colours come on).

Don't change settings while driving. This is an unofficial app, not approved or supported by BMW, and you use it at your own risk (see LICENSE).

## Updating it

Change the files, raise `"version"` in `apps/hazway_cluster/app.json`, and push. In MGU Store press **Check now** and update.

## Testing on a computer

Needs Node and Python 3.

```sh
node bench/server.js hazway_cluster      # then open http://localhost:8078
```

The bench builds the app the same way the Store does and shows the cluster with its real shaders. Pick Hazway in its settings panel and use the sliders to feed speed, revs and so on. `node tools/shader_budget.js --all` checks the shaders against limits seen on real cars.

## Credits

The design (shaders.js `hzdash`, layout `hazway.json`) is new. The engine underneath is [bimmer-lab/apps](https://github.com/bimmer-lab/apps) (Cluster Themes, MIT), which uses cauliflowermossgrape's MGU App Kit (MIT) and Robert Nisipeanu's cluster-render client (MPL 2.0). Fonts are under the SIL Open Font License. See `apps/hazway_cluster/NOTICE`.
