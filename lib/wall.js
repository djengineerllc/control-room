// What the desk has approved, kept in Netlify's storage as one list:
//   { lastIds, items: [{ key, kind, received, id?, entry }] }
// `kind` is the form it came from. Requests and guestbook entries get an `id`
// when they're approved and keep it if they're taken down and put back.
import { checkGuestbook, checkRequestLine } from "./checks.js";
import { forms, hiddenCharacters, whatsWrong } from "./entries.js";

export const emptyWall = { lastIds: { "mix-request": 0, guestbook: 0 }, items: [] };
const NEW_FOR_DAYS = 30;

// Turns what Netlify Forms received into an item for the desk, or nothing if
// it breaks the rules. The form guard has already checked it by now, but the
// guard lets everything through if it ever fails.
export function readSubmission(data, { key, received, signals }) {
  // Only a mix has a link, and only the guestbook has a message
  const kind = data.link !== undefined ? "mix-answer" : data.message !== undefined ? "guestbook" : "mix-request";
  const { action, text, links } = forms[kind];
  const entry = {};
  for (const field of [...Object.keys(text), ...Object.keys(links)]) {
    const value = String(data[field] ?? "")
      .replace(/\r\n?/g, "\n")
      .replaceAll("\t", " ")
      .replace(new RegExp(hiddenCharacters, "g"), "")
      .trim();
    if (value) entry[field] = value;
  }
  const form = new URLSearchParams({ ...entry, "form-name": kind, "station-id": data["station-id"] ?? "" });
  if (whatsWrong(form, action)) return;
  if (entry.signal && !Object.hasOwn(signals, entry.signal)) delete entry.signal;
  if (entry.songs) entry.songs = entry.songs.split("\n").map((song) => song.trim()).filter(Boolean);
  if (entry.request && entry.request !== "none") delete entry.for;
  return { key, kind, received, entry };
}

// The entries in src/_data with the approved ones added, in the same shape, so
// the pages and the checks don't need to know where an entry came from
export function withWall(files, wall, now = Date.now()) {
  const requests = files.requests.map((request) => ({ ...request, mixes: [...(request.mixes ?? [])] }));
  const dedications = [...files.dedications];
  const guestbook = [...files.guestbook];
  for (const { kind, id, received, entry } of wall.items) {
    const posted = received.slice(0, 10);
    if (kind === "mix-request") requests.push({ ...entry, id, posted, mixes: [] });
    if (kind === "guestbook") guestbook.push({ ...entry, id, posted });
  }
  for (const { kind, received, entry } of wall.items) {
    if (kind !== "mix-answer") continue;
    const { request, ...mix } = entry;
    mix.posted = received.slice(0, 10);
    if (now - Date.parse(received) < NEW_FOR_DAYS * 24 * 60 * 60 * 1000) mix.new = true;
    if (request === "none") dedications.push(mix);
    else requests.find(({ id }) => String(id) === request)?.mixes.push(mix);
  }
  return { ...files, requests, dedications, guestbook };
}

// The wall with one more item on it. Throws, in words for the desk, if the
// item can't go up.
export function approve(wall, files, item) {
  if (wall.items.some(({ key }) => key === item.key)) return wall;
  const lastIds = { ...wall.lastIds };
  const added = { ...item };
  if (item.kind === "mix-answer") {
    const { request } = item.entry;
    if (request !== "none" && !withWall(files, wall).requests.some(({ id }) => String(id) === request)) {
      throw new Error(`Request No. ${request} isn't on the site. Approve it first, then this mix.`);
    }
  } else if (!item.id) {
    const byHand = item.kind === "guestbook" ? files.guestbook : files.requests;
    added.id = Math.max(lastIds[item.kind], ...byHand.map(({ id }) => id)) + 1;
    lastIds[item.kind] = added.id;
  }
  const next = { lastIds, items: [...wall.items, added] };
  const { requests, dedications, guestbook, signals } = withWall(files, next);
  checkRequestLine(requests, dedications);
  checkGuestbook(guestbook, signals);
  return next;
}

// The wall without an item, and what came off it. A request takes its mixes
// with it, since they'd have nowhere to hang.
export function takeDown(wall, key) {
  const target = wall.items.find((item) => item.key === key);
  const off = (item) => item === target
    || (target?.kind === "mix-request" && item.kind === "mix-answer" && item.entry.request === String(target.id));
  return {
    wall: { ...wall, items: wall.items.filter((item) => !off(item)) },
    removed: wall.items.filter(off),
  };
}
