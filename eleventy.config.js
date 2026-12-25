// What an approved guestbook entry may hold, and how long each part can be
const guestbookLimits = { from: 60, place: 80, message: 500 };
const guestbookKeys = ["id", "posted", "signal", ...Object.keys(guestbookLimits)];

// Control characters and the invisible ones that flip text around
const hiddenCharacters = /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/;
const webAddress = /[a-z][a-z0-9+.-]*:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|net|org|info|biz|io|ru|xyz)\b/i;
const emailAddress = /[^\s@]+@[^\s@]+\.[^\s@]+/;

function checkGuestbookEntry(entry, signals) {
  const problem = (text) => new Error(`Guestbook entry ${entry.id ?? "with no id"}: ${text}`);
  if (!Number.isInteger(entry.id)) throw problem("id must be a whole number");
  for (const key of Object.keys(entry)) {
    if (!guestbookKeys.includes(key)) throw problem(`"${key}" doesn't belong here, take it out`);
  }
  if (!entry.from || !entry.message) throw problem("from and message are both needed");
  // February 31 parses as March 3, so check that the date comes back unchanged
  const date = new Date(`${entry.posted}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== entry.posted) {
    throw problem("posted must be a date like 2027-01-15");
  }
  if (entry.signal && !Object.hasOwn(signals, entry.signal)) throw problem(`unknown signal "${entry.signal}"`);
  for (const [key, limit] of Object.entries(guestbookLimits)) {
    const text = entry[key] ?? "";
    if (typeof text !== "string") throw problem(`${key} must be text`);
    if (text.length > limit) throw problem(`${key} is over ${limit} characters`);
    if (hiddenCharacters.test(text)) throw problem(`${key} has hidden characters in it`);
    if (webAddress.test(text)) throw problem(`${key} has a web address in it`);
    if (emailAddress.test(text)) throw problem(`${key} has an email address in it`);
  }
}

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

  // The guestbook, newest first. Entries come from strangers too, so a bad one
  // stops the build before it can go out.
  eleventyConfig.addFilter("guestbookEntries", (entries, signals) => {
    for (const entry of entries) checkGuestbookEntry(entry, signals);
    if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
      throw new Error("Two guestbook entries have the same id");
    }
    return entries.toSorted((a, b) => b.posted.localeCompare(a.posted) || b.id - a.id);
  });

  return {
    dir: { input: "src", output: "_site" },
    htmlTemplateEngine: "njk",
  };
}
