// Serves the pages that show approved entries, so approving one doesn't need a
// new publish. Netlify keeps each page until the desk changes something, or for
// an hour, so this runs rarely.
import { securityHeaders } from "../../lib/headers.js";
import { readFiles, renderPage } from "../../lib/render.js";
import { readWall } from "../../lib/storage.js";
import { withWall } from "../../lib/wall.js";

export default async function livePages(request) {
  const url = new URL(request.url).pathname.replace(/\/?$/, "/");
  let data = readFiles();
  let keep = "public, durable, s-maxage=3600";
  try {
    data = withWall(data, (await readWall()).wall);
  } catch (error) {
    // Better a page without the newest entries than no page
    console.error("Couldn't read the approved entries:", error);
    keep = "no-store";
  }
  return new Response(renderPage(url, data), {
    headers: {
      ...securityHeaders,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": keep,
      "Netlify-Cache-Tag": "wall",
      "Netlify-Vary": "query=none", // the same page whatever comes after a "?"
    },
  });
}

export const config = {
  path: ["/", "/request-line", "/request-line/", "/guestbook", "/guestbook/", "/links", "/links/"],
  method: ["GET", "HEAD"],
};
