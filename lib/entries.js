// What visitors may send in. The site build and Netlify's form guard both use
// these rules, so change them here and they change in both places.

// Each form, the page it posts to, and its fields. The number is the most
// characters a field can hold, the same as its maxlength on the page.
export const forms = {
  "mix-request": {
    action: "/request-line/thanks/",
    text: { songs: 1000, theme: 120, who: 200, note: 500, from: 60 },
    links: { playlist: 300 },
    required: ["from"],
    oneOf: ["songs", "theme", "who", "playlist"],
  },
  "mix-answer": {
    action: "/request-line/thanks/",
    text: { request: 12, for: 120, title: 120, dj: 60 },
    links: { link: 300, site: 300 },
    required: ["request", "title", "link", "dj"],
  },
  guestbook: {
    action: "/guestbook/thanks/",
    text: { from: 60, place: 80, signal: 12, message: 500 },
    links: {},
    required: ["from", "message"],
  },
};

// Control characters and the invisible ones that flip text around
export const hiddenCharacters = /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/;
export const webAddress = /[a-z][a-z0-9+.-]*:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|net|org|info|biz|io|ru|xyz|ly|cc|tk|icu|vip)\b/i;
export const emailAddress = /[^\s@]+@[^\s@]+\.[^\s@]+/;

// These hide where a link really goes
const shorteners = ["bit.ly", "buff.ly", "cutt.ly", "goo.gl", "is.gd", "ow.ly", "rb.gy", "rebrand.ly", "shorturl.at", "t.co", "t.ly", "tiny.cc", "tinyurl.com"];
const playlistHosts = ["open.spotify.com", "spotify.link"];

// Says what's wrong with a link, or nothing if it's fine
export function linkProblem(link, field) {
  if (typeof link !== "string" || !URL.canParse(link)) return "isn't a full web address";
  const { protocol, username, password, port, hostname } = new URL(link);
  if (protocol !== "https:") return "doesn't start with https://";
  if (username || password || port) return "has a login or a port number in it";
  if (!/\.[a-z][a-z0-9-]*$/.test(hostname)) return "doesn't go to a named website";
  if (shorteners.includes(hostname.replace(/^www\./, ""))) return "is a shortened link, use the full one";
  if (field === "playlist" && !playlistHosts.includes(hostname)) return "isn't a Spotify playlist";
}

// Says why an entry can't go through, as one of the ids on the "sent back"
// page, or nothing if it's fine
export function whatsWrong(entry, path) {
  const name = entry.get("form-name");
  if (!Object.hasOwn(forms, name)) return "other";
  const { action, text, links, required, oneOf = [] } = forms[name];
  const known = ["station-id", ...Object.keys(text), ...Object.keys(links)];
  // form-name can come twice: once from the page, once added by Netlify
  const keys = [...entry.keys()].filter((key) => key !== "form-name");
  if (path !== action || entry.get("station-id")) return "other";
  if (keys.length !== new Set(keys).size || !keys.every((key) => known.includes(key))) return "other";
  if (![...entry.values()].every((value) => typeof value === "string")) return "other";

  // Browsers send line breaks as two characters but count them as one
  const read = (key) => (entry.get(key) ?? "").replaceAll("\r\n", "\n").trim();
  if (required.some((key) => !read(key))) return "missing";
  if (name === "mix-answer" && read("request") === "none" && !read("for")) return "missing";
  if (oneOf.length && !oneOf.some(read)) return "missing";
  for (const [key, limit] of Object.entries({ ...text, ...links })) {
    if (read(key).length > limit) return "long";
  }
  for (const key of Object.keys(text)) {
    if (webAddress.test(read(key)) || emailAddress.test(read(key))) return "links";
  }
  for (const key of Object.keys(links)) {
    if (read(key) && linkProblem(read(key), key)) return "address";
  }
}
