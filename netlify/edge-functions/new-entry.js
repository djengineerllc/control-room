// Puts each form entry on the desk. It runs after the form guard, because
// Netlify goes by file name, and only gets the entries the guard lets through.
// It doesn't wait for Netlify's spam filter, which takes honest entries for
// spam. The entry then carries on to Netlify Forms, which keeps its own copy.
import signals from "../../src/_data/signals.json" with { type: "json" };
import { saveWaiting } from "../../lib/storage.js";
import { readSubmission } from "../../lib/wall.js";

export default async function newEntry(request) {
  try {
    const data = Object.fromEntries(await request.clone().formData());
    const now = Date.now();
    const item = readSubmission(data, {
      key: `${now}-${crypto.randomUUID()}`,
      received: new Date(now).toISOString(),
      signals,
    });
    if (item) await saveWaiting(item);
  } catch (error) {
    console.error("Couldn't put an entry on the desk. It's still under Forms in Netlify:", error);
  }
}

// After 10 tries in a minute, Netlify answers "too many requests" until the
// minute is up. The guard turns away entries sent anywhere but the thanks
// pages, so only those need a limit.
export const config = {
  path: "/:section/thanks/",
  method: "POST", // looking at a thanks page isn't a try
  onError: "bypass",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
