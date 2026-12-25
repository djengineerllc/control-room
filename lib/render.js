// Draws the pages that show approved entries, from the same templates and data
// files as the site build. Paths start from the project folder, which is where
// Netlify runs its functions.
import { readFileSync, readdirSync } from "node:fs";
import matter from "gray-matter";
import nunjucks from "nunjucks";
import { filters } from "./filters.js";

export const livePages = {
  "/": "index.njk",
  "/request-line/": "request-line.njk",
  "/guestbook/": "guestbook.njk",
  "/links/": "links.njk",
};

const read = (path) => readFileSync(`src/${path}`, "utf8");

export function readFiles() {
  const names = readdirSync("src/_data").filter((name) => name.endsWith(".json"));
  return Object.fromEntries(names.map((name) => [name.slice(0, -5), JSON.parse(read(`_data/${name}`))]));
}

export function renderPage(url, data) {
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader("src/_includes"));
  for (const [name, filter] of Object.entries(filters)) env.addFilter(name, filter);
  const { data: page, content } = matter(read(livePages[url]));
  const all = { ...data, ...page, page: { url } };
  return env.render(page.layout, { ...all, content: env.renderString(content, all) });
}
