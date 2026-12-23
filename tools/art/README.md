The art designs' pictures (Tourbillon, Turbine, Viper, Touge, Arcade), all drawn by the scripts here.

1. `tourbillon.py us 150`, `tourbillon.py metric 150`, `turbine.py 170`, `viper3d.py` (Blender's `bpy`), `touge.py`, `arcade.py` (cairocffi, numpy, OpenCV) write PNGs into the folder they run in. The scripts want the full Japanese fonts (DelaGothicOne-Regular, YujiBoku-Regular, KaiseiTokumin-ExtraBold from Google Fonts) in tools/fonts-src; the repository keeps only their Latin letters.
2. `pack_art.py <folder>` packs them for the car: `apps/hazway_cluster/hud/art/`.
3. `gen_layouts.py` writes the layouts. `tools/bake_fonts.py hazway_cluster` bakes the fonts, `tools/previews.py` the settings page's pictures.
