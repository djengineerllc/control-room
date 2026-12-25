# control-room

DJ Engineer's Control Room: a personal site styled as a 1997 pirate radio
station run from a server closet. Built with Eleventy for Netlify.

    npm install
    npm start        # local server with reload
    npm run build    # writes _site/
    npm test         # checks the form rules

## Where things are

- `src/_data/channels.json`: the pages in the tuning dial. Set `live` to
  `true` once a page exists; until then it shows as "soon" and is not a link.
- `src/_data/site.json`: site details. `ringUrl` is the Crossfade Ring
  address, with no slash at the end. If it is empty, the ring buttons are shown
  but not linked. `url` is this site's own address. The ring uses it to work out
  who is next, so it has to match the one the ring lists.
- `src/_data/mixes.json`: the mixes in The Booth. To add one, put
  `<slug>.mp3` in `src/assets/audio` and its sleeve in `src/assets/img`, add an
  entry, then run `art/waveforms.py` (needs Python and ffmpeg). `record` is the
  label colour: amber, red or petrol. An empty `tracks` list shows as a TODO.
- `src/_data/mashups.json`: the mashups on The Request Line page. `parts` is
  the songs that went in.
- `src/_data/requests.json` and `dedications.json`: see below.
- `src/_data/links.json`: DJ Engineer's own sites on the Links page.
- `src/_includes/`: the shared layout, header, footer and ring banner.
- `art/draw.py`: draws all the pixel art into `src/assets/img`. Only needed to
  change the art (`pip install pillow fonttools brotli`).

## The Request Line

Two Netlify forms collect entries: `mix-request` from listeners and
`mix-answer` from DJs. Turn on form detection under Forms in Netlify, then
deploy again. Nothing shows on the site until it is added here by hand.

To approve a request, add it to `src/_data/requests.json`. Only `id`, `from`
and `posted` are required, plus at least one idea:

    {
      "id": 1,
      "from": "their handle",
      "posted": "2027-01-15",
      "songs": ["Artist - Song"],
      "theme": "",
      "who": "",
      "playlist": "https://open.spotify.com/playlist/...",
      "note": "",
      "site": "https://...",
      "mixes": []
    }

To approve a DJ's mix, add it to that request's `mixes`. The request then moves
to the Fulfilled wall, and the newest three show on the homepage:

    { "title": "", "dj": "", "link": "https://...", "site": "https://...", "posted": "2027-01-20", "new": true }

Mixes made for someone without a request go in `dedications.json`, with a
`for` name.

`site` is the sender's own DJ site or page, and can be left out. Any `site` here
shows up on the Links page by itself, once per address. Open it before adding
it: the checks can't tell what is on the page.

## The Guestbook

Signatures collect in a third Netlify form, `guestbook`. Netlify checks them
for spam, and nothing shows on the site until it is added to
`src/_data/guestbook.json` by hand:

    {
      "id": 1,
      "from": "their handle",
      "place": "",
      "signal": "loud",
      "message": "what they wrote",
      "posted": "2027-01-15"
    }

`place` and `signal` can be left out. `signal` is one of the keys in
`src/_data/signals.json`. Entries show as plain text, and the build stops if
one has a web address, an email address, hidden characters, an unknown field or
too much text.

Delete submissions from Netlify once they are approved or turned down, so
visitors' messages aren't kept longer than needed.

## Spam

Every form goes through the same steps:

1. A hidden box called `station-id` catches simple bots.
2. `netlify/edge-functions/form-guard.js` checks each entry on the server. It
   turns away entries that didn't come from this site's own pages, have links
   where they don't belong, use shortened links, or are too long or incomplete.
   People who made an honest mistake land on `/sent-back/`, which says why.
3. `netlify/edge-functions/form-limit.js` allows 10 tries a minute from one
   address.
4. Netlify's own spam filter sorts what is left. Look in its spam list now and
   then, since real entries can land there.
5. Nothing shows until it is added here by hand, and the build stops if an added
   entry breaks the rules.

The rules are in `lib/entries.js`. When a form gets a new box, add it there too,
or the guard will send every entry back. If the guard itself fails, entries go
straight to step 4.

After the first deploy, send one good entry through each form and one with a web
address in the note, to see that the good ones arrive and the other is sent back.

## Security headers

`netlify.toml` sends a content security policy with every page. It only allows
scripts, styles, pictures and sound from this site, so inline scripts and
styles won't run, and anything loaded from another site has to be added there
first. Netlify's own toolbar on deploy previews is blocked by it too.

The fonts are Silkscreen and VT323, both under the SIL Open Font License.
