// Approved entries were written by strangers, so anything odd in one stops the
// build before it can go out.
import { emailAddress, forms, hiddenCharacters, linkProblem, webAddress } from "./entries.js";

const { "mix-request": ask, "mix-answer": answer, guestbook } = forms;

function checkEntry(name, entry, { keys = [], text, links = {}, required }) {
  const problem = (what) => new Error(`${name}: ${what}`);
  for (const key of Object.keys(entry)) {
    if (![...keys, ...Object.keys(text), ...Object.keys(links)].includes(key)) {
      throw problem(`"${key}" doesn't belong here, take it out`);
    }
  }
  for (const key of required) if (!entry[key]) throw problem(`${key} is needed`);
  // February 31 parses as March 3, so check that the date comes back unchanged
  const date = new Date(`${entry.posted}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== entry.posted) {
    throw problem("posted must be a date like 2027-01-15");
  }
  for (const [key, limit] of Object.entries(text)) {
    const value = entry[key] ?? "";
    if (typeof value !== "string") throw problem(`${key} must be text`);
    if (value.length > limit) throw problem(`${key} is over ${limit} characters`);
    if (hiddenCharacters.test(value)) throw problem(`${key} has hidden characters in it`);
    if (webAddress.test(value)) throw problem(`${key} has a web address in it`);
    if (emailAddress.test(value)) throw problem(`${key} has an email address in it`);
  }
  for (const [key, limit] of Object.entries(links)) {
    if (!entry[key]) continue;
    const wrong = linkProblem(entry[key], key);
    if (wrong) throw problem(`${key} ${wrong}`);
    if (entry[key].length > limit) throw problem(`${key} is over ${limit} characters`);
  }
}

function checkIds(name, entries) {
  for (const { id } of entries) {
    if (!Number.isInteger(id)) throw new Error(`${name} ${id ?? "with no id"}: id must be a whole number`);
  }
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
    throw new Error(`${name}: two have the same id`);
  }
}

export function checkGuestbook(entries, signals) {
  checkIds("Guestbook entry", entries);
  const { signal, ...text } = guestbook.text;
  for (const entry of entries) {
    const name = `Guestbook entry ${entry.id}`;
    checkEntry(name, entry, { keys: ["id", "posted", "signal"], text, required: guestbook.required });
    if (entry.signal && !Object.hasOwn(signals, entry.signal)) throw new Error(`${name}: unknown signal "${entry.signal}"`);
  }
}

function checkMix(name, mix, who) {
  if (mix.new !== undefined && typeof mix.new !== "boolean") throw new Error(`${name}: new must be true or false`);
  const { title, dj } = answer.text;
  const text = { title, dj, ...who };
  checkEntry(name, mix, { keys: ["posted", "new"], text, links: answer.links, required: [...Object.keys(text), "link"] });
}

export function checkRequestLine(requests, dedications) {
  checkIds("Request", requests);
  for (const request of requests) {
    const name = `Request ${request.id}`;
    const { songs = [], mixes = [] } = request;
    if (!Array.isArray(songs) || !Array.isArray(mixes)) throw new Error(`${name}: songs and mixes must be lists`);
    // Songs are kept as a list here, and the form sends one per line
    const entry = { ...request, songs: songs.join("\n") };
    checkEntry(name, entry, { ...ask, keys: ["id", "posted", "mixes"] });
    if (!ask.oneOf.some((key) => entry[key])) throw new Error(`${name}: needs songs, a theme, a person or a playlist`);
    mixes.forEach((mix, i) => checkMix(`${name}, mix ${i + 1}`, mix, {}));
  }
  dedications.forEach((mix) => checkMix(`Dedication "${mix.title}"`, mix, { for: answer.text.for }));
}
