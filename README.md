# control-room

DJ Engineer's Control Room: a personal site styled as a 1997 pirate radio
station run from a server closet. Built with Eleventy for Netlify.

    npm install
    npm start        # local server with reload
    npm run build    # writes _site/
    npm test         # checks the form rules and the desk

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
- `src/_data/requests.json`, `dedications.json` and `guestbook.json`: see The
  forms below.
- `src/_data/links.json`: DJ Engineer's own sites on the Links page.
- `src/_includes/`: the shared layout, header, footer and ring banner.
- `art/draw.py`: draws all the pixel art into `src/assets/img`. Only needed to
  change the art (`pip install pillow fonttools brotli`).

## The Desk

`/desk/` is a private page where the owner signs in with Google and approves
what visitors send in. Nothing links to it. Approved entries show up without a
new publish.

1. `netlify/edge-functions/new-entry.js` puts each form entry that gets past the
   form guard on the desk. It doesn't wait for Netlify's spam filter, which took
   honest entries for spam.
2. `netlify/functions/desk.js` lists, approves, rejects and takes down entries.
   It checks who is asking every time.
3. `netlify/functions/live-pages.js` serves Home, The Request Line, the
   Guestbook and Links, using the same templates as the build. Netlify keeps
   each page until the desk changes something, or for an hour.

Entries are kept in Netlify Blobs, in two stores called `waiting` and `wall`.
Deploy previews use their own copies. Several can be approved or rejected at
once. Rejecting an entry deletes it from the desk, and taking one down moves it
back to waiting. Netlify keeps its own copy of every entry under Forms, so
delete those there now and then.

A new page that shows approved entries has to be added to `livePages` in
`lib/render.js` and to `path` in `live-pages.js`.

### Setting it up

In the project on Netlify:

1. Under Identity, enable Identity.
2. Under Identity > Registration, set the registration preference to "Invite
   only". The desk stays shut while sign-ups are open.
3. In the same place, add Google as an external provider, with Netlify's default
   configuration.
4. Under Identity > Users, invite the owner's Google address. There's no need to
   open the invitation or pick a password.
5. Add an environment variable called `STATION_OWNER` with the same address.
   Keep it out of this repository.
6. Publish, then open `/desk/` and sign in.

## The forms

Three Netlify forms collect entries: `mix-request` from listeners, `mix-answer`
from DJs, and `guestbook`. Form detection has to be on under Forms in Netlify.

A mix answers a request, or is a dedication with a `for` name. A request moves
to the Fulfilled wall once it has a mix, and the newest three mixes show on the
homepage. `site` is the DJ's own site or page, and can be left out. Only mixes
have one, so the Links page is just for DJs. It shows up there by itself, once
per address. Open it before approving the mix: the checks can't tell what is on
the page.

`src/_data/requests.json`, `dedications.json` and `guestbook.json` hold entries
added by hand, such as the first dedications. The desk can't take those down.
`lib/checks.js` has the rules for them, and the build stops if one is broken.

## Spam

Every form goes through the same steps:

1. A hidden box called `station-id` catches simple bots.
2. `netlify/edge-functions/form-guard.js` checks each entry on the server. It
   turns away entries that didn't come from this site's own pages, have links
   where they don't belong, use shortened links, or are too long or incomplete.
   People who made an honest mistake land on `/sent-back/`, which says why.
3. `netlify/edge-functions/new-entry.js` allows 10 tries a minute from one
   address, and puts the entry on the desk.
4. Netlify's own spam filter only sorts the copies under Forms and decides which
   ones send an email. It has no say in what reaches the desk.
5. Nothing shows until it is approved at the desk, and the desk checks the rules
   again.

The rules are in `lib/entries.js`. When a form gets a new box, add it there too,
or the guard will send every entry back. If the guard itself fails, entries go
straight to step 3, which checks the same rules but not where they came from.

After the first deploy, send one good entry through each form and one with a web
address in the note, to see that the good ones arrive and the other is sent back.

## Security headers

`netlify.toml` sends a content security policy with every page. It only allows
scripts, styles, pictures and sound from this site, so inline scripts and
styles won't run, and anything loaded from another site has to be added there
first. Functions don't get these headers, so `lib/headers.js` has a copy. Netlify's own toolbar on deploy previews is blocked by it too.

The fonts are Silkscreen and VT323, both under the SIL Open Font License.
