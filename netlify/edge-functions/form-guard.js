// Checks every form before Netlify Forms sees it. The checks on the page only
// stop honest mistakes, because bots post straight to the server.
import { whatsWrong } from "../../lib/entries.js";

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

// Netlify Forms takes entries at any address on the site, so watch them all
// except Netlify's own, which the desk's sign-in posts to.
// If this ever breaks, entries skip it, and new-entry.js checks the rules.
export const config = { path: "/*", excludedPath: "/.netlify/*", method: "POST", onError: "bypass" };
