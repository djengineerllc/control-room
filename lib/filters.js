// Used by the site build and by the function that serves the live pages
const byNewest = (a, b) => b.posted.localeCompare(a.posted);

// "https://www.Example.com/" and "https://example.com" are the same place, but
// capitals after the address matter: /DJ and /dj can be two pages
const sameSite = (link) => new URL(link).href.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");

export const filters = {
  // 580 -> "9:40"
  clock: (seconds) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,

  // "2025-04-12" -> "April 12, 2025"
  longDate: (iso) =>
    new Date(iso).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" }),

  // The Request Line: a request is open until it has a mix
  openRequests: (requests) => requests.filter((r) => !r.mixes?.length),

  // Every finished mix, newest first, with dedications nobody had to ask for
  fulfilled: (requests, dedications) => requests
    .flatMap((r) => (r.mixes ?? []).map((mix) => ({ ...mix, from: r.from })))
    .concat(dedications)
    .sort(byNewest),

  // The guestbook, newest first
  guestbookEntries: (entries) => entries.toSorted((a, b) => byNewest(a, b) || b.id - a.id),

  // Every DJ who left a site with an approved mix, newest first. Each site is
  // listed once, with all the mixes its owner sent in.
  djSites: (requests, dedications) => {
    const sites = new Map();
    for (const { site, dj, title, posted } of requests.flatMap((r) => r.mixes ?? []).concat(dedications)) {
      if (!site) continue;
      const key = sameSite(site);
      if (!sites.has(key)) sites.set(key, { name: dj, link: site, posted, mixes: [] });
      const entry = sites.get(key);
      entry.mixes.push(title);
      if (posted > entry.posted) Object.assign(entry, { name: dj, posted });
    }
    return [...sites.values()].sort(byNewest);
  },

  // "https://www.example.com/" -> "example.com"
  shortLink: (link) => link.replace(/^https:\/\/(www\.)?/i, "").replace(/\/$/, ""),
};
