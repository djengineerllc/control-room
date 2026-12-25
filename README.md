# control-room

DJ Engineer's Control Room: a personal site styled as a 1997 pirate radio
station run from a server closet. Built with Eleventy for Netlify.

    npm install
    npm start        # local server with reload
    npm run build    # writes _site/

## Where things are

- `src/_data/channels.json`: the pages in the tuning dial. Set `live` to
  `true` once a page exists; until then it shows as "soon" and is not a link.
- `src/_data/site.json`: site details. `ringUrl` is the Crossfade Ring
  address. While it is empty, the ring buttons are shown but not linked.
- `src/_includes/`: the shared layout, header, footer and ring banner.
- `art/draw.py`: draws all the pixel art into `src/assets/img`. Only needed to
  change the art (`pip install pillow fonttools brotli`).

The fonts are Silkscreen and VT323, both under the SIL Open Font License.
