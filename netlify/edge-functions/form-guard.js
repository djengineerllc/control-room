// Checks every form before Netlify Forms sees it. The checks on the page only
// stop honest mistakes, because bots post straight to the server.
import { emailAddress, forms, linkProblem, webAddress } from "../../lib/entries.js";

// Says why an entry can't go through, as one of the ids on the "sent back"
// page, or nothing if it's fine
export function whatsWrong(entry, path) {
  const name = entry.get("form-name");
  if (!Object.hasOwn(forms, name)) return "other";
  const { action, text, links, required, oneOf = [] } = forms[name];
  const known = ["station-id", ...Object.keys(text), ...Object.keys(links)];
  // Netlify adds form-name to the page itself when the site goes up
  const keys = [...entry.keys()].filter((key) => key !== "form-name");
  if (path !== action || entry.get("station-id")) return "other";
  if (keys.length !== new Set(keys).size || !keys.every((key) => known.includes(key))) return "other";
  if (![...entry.values()].every((value) => typeof value === "string")) return "other";

  // Browsers send line breaks as two characters but count them as one
  const read = (key) => (entry.get(key) ?? "").replaceAll("\r\n", "\n").trim();
  if (required.some((key) => !read(key))) return "missing";
  if (oneOf.length && !oneOf.some(read)) return "missing";
  for (const [key, limit] of Object.entries({ ...text, ...links })) {
    if (read(key).length > limit) return "long";
  }
  for (const key of Object.keys(text)) {
    if (webAddress.test(read(key)) || emailAddress.test(read(key))) return "links";
  }
  for (const key of Object.keys(links)) {
    if (read(key) && linkProblem(read(key), key)) return "address";
  }
}

export default async function formGuard(request) {
  const url = new URL(request.url);
  let problem = "other";
  // Browsers always say which site a form was on. Many bots don't.
  const from = request.headers.get("origin");
  if (URL.canParse(from) && new URL(from).host === url.host) {
    try {
      // Read a copy, so Netlify Forms still gets the original
      problem = whatsWrong(await request.clone().formData(), url.pathname);
    } catch { /* not a form at all */ }
  }
  if (problem) return new Response(null, { status: 303, headers: { Location: `/sent-back/#${problem}` } });
}

// Netlify Forms takes entries at any address on the site, so watch them all.
// If this ever breaks, entries still go through Netlify's own spam filter.
export const config = { path: "/*", method: "POST", onError: "bypass" };
