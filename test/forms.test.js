import assert from "node:assert/strict";
import { test } from "node:test";
import { checkGuestbook, checkRequestLine } from "../lib/checks.js";
import eleventy from "../eleventy.config.js";
import formGuard from "../netlify/edge-functions/form-guard.js";

const home = "https://station.example";
const mix = { "form-name": "mix-answer", "station-id": "", request: "none", for: "Sam", title: "Night Mix", link: "https://soundcloud.com/a/b", dj: "DJ Test", site: "" };
const ask = { "form-name": "mix-request", "station-id": "", songs: "One\r\nTwo", theme: "", who: "", playlist: "", note: "", from: "Sam" };
const sign = { "form-name": "guestbook", "station-id": "", from: "Sam", place: "", message: "Loud up here. Great show" };

// Where the guard sends an entry, or "in" if it lets it through
async function send(fields, { path = "/request-line/thanks/", origin = home, type } = {}) {
  const headers = { ...(origin && { origin }), ...(type && { "content-type": type }) };
  const body = typeof fields === "string" ? fields : new URLSearchParams(fields);
  const request = new Request(home + path, { method: "POST", body, headers });
  const answer = await formGuard(request);
  if (!answer) assert.equal(request.bodyUsed, false, "Netlify Forms still needs the entry");
  return answer ? answer.headers.get("location").split("#")[1] : "in";
}

test("honest entries go through", async () => {
  assert.equal(await send(mix), "in");
  assert.equal(await send({ ...mix, site: "https://dj.example.com/" }), "in");
  assert.equal(await send(ask), "in");
  assert.equal(await send({ ...ask, songs: "", playlist: "https://open.spotify.com/playlist/abc" }), "in");
  assert.equal(await send({ ...ask, songs: "a\r\n".repeat(499) + "ab" }), "in");
  assert.equal(await send(sign, { path: "/guestbook/thanks/" }), "in");
});

test("spam is sent back", async () => {
  assert.equal(await send({ ...mix, "station-id": "x" }), "other");
  assert.equal(await send(mix, { origin: null }), "other");
  assert.equal(await send(mix, { origin: "https://spam.example" }), "other");
  assert.equal(await send(mix, { path: "/" }), "other");
  assert.equal(await send(sign), "other");
  assert.equal(await send({ ...mix, "form-name": "constructor" }), "other");
  assert.equal(await send({ ...mix, extra: "1" }), "other");
  assert.equal(await send({ ...ask, site: "https://a.com" }), "other", "only DJs leave a site");
  assert.equal(await send("dj=a&dj=b&form-name=mix-answer", { type: "application/x-www-form-urlencoded" }), "other");
  assert.equal(await send("{}", { type: "application/json" }), "other");
  assert.equal(await send({ ...ask, note: "cheap pills at http://spam.example" }), "links");
  assert.equal(await send({ ...sign, message: "write to me@spam.example" }, { path: "/guestbook/thanks/" }), "links");
});

test("mistakes are sent back with the right reason", async () => {
  assert.equal(await send({ ...mix, title: " " }), "missing");
  assert.equal(await send({ ...ask, songs: "" }), "missing");
  assert.equal(await send({ ...mix, dj: "x".repeat(61) }), "long");
  assert.equal(await send({ ...ask, playlist: "https://example.com/playlist/1" }), "address");
  for (const site of ["mysite", "http://a.com", "javascript:alert(1)", "https://bit.ly/x", "https://u:p@a.com", "https://1.2.3.4/", "https://localhost/", "https://a.com:8080/"]) {
    assert.equal(await send({ ...mix, site }), "address", site);
  }
});

test("the build refuses odd approved entries", () => {
  const done = { title: "Night Mix", dj: "DJ Test", link: "https://soundcloud.com/a/b", posted: "2027-01-20", site: "https://dj.example.com" };
  const request = { id: 1, from: "Sam", posted: "2027-01-15", songs: ["One"], mixes: [done] };
  checkRequestLine([request], [{ ...done, for: "Sam" }]);
  const bad = (change, words) => assert.throws(() => checkRequestLine([{ ...request, ...change }], []), words);
  bad({ note: "see www.spam.example" }, /web address/);
  bad({ site: "https://a.com" }, /doesn't belong/);
  bad({ mixes: [{ ...done, site: "http://a.com" }] }, /https/);
  bad({ email: "x" }, /doesn't belong/);
  bad({ posted: "2027-02-31" }, /date/);
  bad({ songs: [] }, /needs songs/);
  bad({ mixes: [{ ...done, link: "javascript:alert(1)" }] }, /mix 1: link/);
  assert.throws(() => checkRequestLine([request, request], []), /same id/);
  assert.throws(() => checkRequestLine([], [done]), /for is needed/);
  const card = { id: 1, from: "Sam", message: "Hi", posted: "2027-01-15", signal: "loud" };
  checkGuestbook([card], { loud: "Loud" });
  assert.throws(() => checkGuestbook([{ ...card, signal: "toString" }], { loud: "Loud" }), /signal/);
  assert.throws(() => checkGuestbook([{ ...card, message: "a\u202eb" }], { loud: "Loud" }), /hidden/);
});

test("sites on the Links page are the same only if they lead to the same place", () => {
  const filters = {};
  const nothing = () => {};
  eleventy({ addFilter: (name, filter) => { filters[name] = filter; }, addPassthroughCopy: nothing, addWatchTarget: nothing, on: nothing });
  const count = (...sites) => filters.djSites([], sites.map((site) => ({ site, dj: "DJ Test", title: "Mix", posted: "2027-01-01" }))).length;
  assert.equal(count("https://www.Example.com/", "https://example.com"), 1);
  assert.equal(count("https://example.com/DJ", "https://example.com/DJ/"), 1);
  assert.equal(count("https://example.com/DJ", "https://example.com/dj"), 2);
});
