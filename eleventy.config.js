export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });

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
    .sort((a, b) => b.posted.localeCompare(a.posted)));

  // Links here come from strangers, so stop the build on anything odd
  eleventyConfig.addFilter("webLink", (link) => {
    if (new URL(link).protocol !== "https:") throw new Error(`Not an https link: ${link}`);
    return link;
  });

  return {
    dir: { input: "src", output: "_site" },
    htmlTemplateEngine: "njk",
  };
}
