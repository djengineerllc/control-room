import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { checkGuestbook, checkRequestLine } from "./lib/checks.js";
import { filters } from "./lib/filters.js";

const readData = (name) => JSON.parse(readFileSync(new URL(`./src/_data/${name}.json`, import.meta.url)));

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addWatchTarget("./lib/");

  // Stop before building if an approved entry has something odd in it
  eleventyConfig.on("eleventy.before", () => {
    checkGuestbook(readData("guestbook"), readData("signals"));
    checkRequestLine(readData("requests"), readData("dedications"));
  });

  // The desk's script needs Netlify's sign-in code packed in with it
  eleventyConfig.addWatchTarget("./src/desk.js");
  eleventyConfig.on("eleventy.after", ({ directories }) => build({
    entryPoints: ["src/desk.js"],
    outfile: `${directories.output}assets/js/desk.js`,
    bundle: true,
    minify: true,
    target: "es2022",
  }));

  for (const [name, filter] of Object.entries(filters)) eleventyConfig.addFilter(name, filter);

  return {
    dir: { input: "src", output: "_site" },
    htmlTemplateEngine: "njk",
  };
}
