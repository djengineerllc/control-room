import { readFileSync } from "node:fs";
import { checkGuestbook, checkRequestLine } from "./lib/checks.js";

const readData = (name) => JSON.parse(readFileSync(new URL(`./src/_data/${name}.json`, import.meta.url)));
const byNewest = (a, b) => b.posted.localeCompare(a.posted);

// "https://www.Example.com/" and "https://example.com" are the same place, but
// capitals after the address matter: /DJ and /dj can be two pages
const sameSite = (link) => new URL(link).href.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addWatchTarget("./lib/");

  // Stop before building if an approved entry has something odd in it
  eleventyConfig.on("eleventy.before", () => {
    checkGuestbook(readData("guestbook"), readData("signals"));
    checkRequestLine(readData("requests"), readData("dedications"));
  });

  // 580 -> "9:40"
  eleventyConfig.addFilter("clock", (seconds) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);

  // "2025-04-12" -> "April 12, 2025"
  eleventyConfig.addFilter("longDate", (iso) =>
    new Date(iso).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" }));

  // The Request Line: a request is open until it has a mix
  eleventyConfig.addFilter("openRequests", (requests) => requests.filter((r) => !r.mixes?.length));

  // Every finished mix, newest first, with dedications nobody had to ask for
  eleventyConfig.addFilter("fulfilled", (requests, dedications) => requests
    .flatMap((r) => (r.mixes ?? []).map((mix) => ({ ...mix, from: r.from })))
    .concat(dedications)
    .sort(byNewest));

  // The guestbook, newest first
  eleventyConfig.addFilter("guestbookEntries", (entries) => entries.toSorted((a, b) => byNewest(a, b) || b.id - a.id));

  // Everyone who left a site with an approved request or mix, newest first.
  // Each site is listed once, with everything its owner sent in.
  eleventyConfig.addFilter("callerSites", (requests, dedications) => {
    const sites = new Map();
    const add = ({ site, posted }, name, kind, what) => {
      if (!site) return;
      const key = sameSite(site);
      if (!sites.has(key)) sites.set(key, { name, link: site, posted, mixes: [], requests: [] });
      const entry = sites.get(key);
      entry[kind].push(what);
      if (posted > entry.posted) Object.assign(entry, { name, posted });
    };
    for (const request of requests) {
      add(request, request.from, "requests", request.id);
      for (const mix of request.mixes ?? []) add(mix, mix.dj, "mixes", mix.title);
    }
    for (const mix of dedications) add(mix, mix.dj, "mixes", mix.title);
    return [...sites.values()].sort(byNewest);
  });

  // "https://www.example.com/" -> "example.com"
  eleventyConfig.addFilter("shortLink", (link) => link.replace(/^https:\/\/(www\.)?/i, "").replace(/\/$/, ""));

  return {
    dir: { input: "src", output: "_site" },
    htmlTemplateEngine: "njk",
  };
}
