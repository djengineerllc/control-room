import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import Eleventy from "@11ty/eleventy";
import { securityHeaders } from "../lib/headers.js";
import { livePages, readFiles, renderPage } from "../lib/render.js";
import { storeName } from "../lib/storage.js";
import { approve, emptyWall, readSubmission, takeDown, withWall } from "../lib/wall.js";

const files = { requests: [], dedications: [], guestbook: [], signals: { loud: "Loud" } };
const received = "2027-01-15T10:00:00.000Z";
const submit = (data, key = "a") => readSubmission(data, { key, received, signals: files.signals });
const sign = { from: "Sam", place: "", signal: "loud", message: "Hi" };
const ask = { songs: "One\r\n\r\n Two ", from: "Sam" };
const mix = { request: "none", for: "Sam", title: "Night Mix", link: "https://soundcloud.com/a/b", dj: "DJ Test" };

test("the desk gets clean entries, without the sender's address", () => {
  const extras = { ip: "203.0.113.9", user_agent: "x", referrer: "y" };
  assert.deepEqual(submit({ ...sign, ...extras }).entry, { from: "Sam", signal: "loud", message: "Hi" });
  assert.deepEqual(submit(ask).entry, { songs: ["One", "Two"], from: "Sam" });
  assert.equal(submit(mix).kind, "mix-answer");
  assert.equal(submit({ ...sign, message: "a\u202eb\tc" }).entry.message, "ab c");
  assert.equal(submit({ ...sign, signal: "toString" }).entry.signal, undefined);
  assert.equal(submit({ ...sign, message: "see http://spam.example" }), undefined);
  assert.equal(submit({ ...mix, link: "javascript:alert(1)" }), undefined);
  assert.equal(submit({ ...mix, for: "" }), undefined);
});

test("approved entries go up, and come down with their mixes", () => {
  let wall = approve(emptyWall, files, submit(ask, "r"));
  assert.equal(approve(wall, files, submit(ask, "r")), wall, "approving twice changes nothing");
  assert.throws(() => approve(wall, files, submit({ ...mix, request: "9" }, "x")), /No\. 9 isn't on the site/);
  wall = approve(wall, files, submit({ ...mix, request: "1" }, "m"));
  wall = approve(wall, files, submit(mix, "d"));
  const up = withWall(files, wall, Date.parse(received));
  assert.equal(up.requests[0].mixes[0].title, "Night Mix");
  assert.equal(up.dedications[0].for, "Sam");
  assert.equal(up.dedications[0].new, true);
  assert.equal(withWall(files, wall, Date.parse("2027-03-15")).dedications[0].new, undefined);

  const { wall: after, removed } = takeDown(wall, "r");
  assert.deepEqual(removed.map(({ key }) => key), ["r", "m"]);
  assert.deepEqual(after.items.map(({ key }) => key), ["d"]);
  const again = approve(approve(after, files, submit(ask, "n")), files, removed[0]);
  assert.deepEqual(withWall(files, again).requests.map(({ id }) => id), [2, 1], "a request keeps its number");
});

test("numbers don't clash with entries added by hand", () => {
  const wall = approve(emptyWall, { ...files, requests: [{ id: 7, from: "Al", posted: "2027-01-01", theme: "Rain" }] }, submit(ask));
  assert.equal(wall.items[0].id, 8);
});

test("the live pages match the built ones", async () => {
  const built = await new Eleventy("src", "_site", { configPath: "eleventy.config.js", quietMode: true }).toJSON();
  for (const url of Object.keys(livePages)) {
    assert.equal(renderPage(url, readFiles()).trim(), built.find((page) => page.url === url).content.trim(), url);
  }
});

test("the live pages send the same security headers as the files", () => {
  const block = readFileSync("netlify.toml", "utf8").split("[headers.values]")[1].split("\n\n")[0];
  const values = [...block.matchAll(/^\s+([\w-]+) = "(.*)"$/gm)].map(([, name, value]) => [name, value]);
  assert.deepEqual(Object.fromEntries(values), securityHeaders);
});

test("only deploy previews get their own storage", () => {
  assert.equal(storeName("waiting", "deploy-preview"), "waiting-preview");
  for (const context of ["production", "", undefined]) assert.equal(storeName("waiting", context), "waiting");
});
