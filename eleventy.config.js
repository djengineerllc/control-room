export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });

  // 580 -> "9:40"
  eleventyConfig.addFilter("clock", (seconds) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);

  // "2025-04-12" -> "April 12, 2025"
  eleventyConfig.addFilter("longDate", (iso) =>
    new Date(iso).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" }));

  // For the Mash Machine: the two-song mashups, then one flask's songs, A to Z
  eleventyConfig.addFilter("pairsOnly", (mashups) => mashups.filter((m) => m.parts.length === 2));
  eleventyConfig.addFilter("songs", (pairs, part) => pairs
    .map((m) => ({ title: m.title, name: m.parts[part] }))
    .sort((a, b) => a.name.localeCompare(b.name)));

  return {
    dir: { input: "src", output: "_site" },
    htmlTemplateEngine: "njk",
  };
}
