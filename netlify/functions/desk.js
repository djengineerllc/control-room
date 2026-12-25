// What the approval page talks to. Every call checks who is asking.
import { setTimeout as wait } from "node:timers/promises";
import { purgeCache } from "@netlify/cache";
import { getIdentityConfig, getUser } from "@netlify/identity";
import { readFiles } from "../../lib/render.js";
import { deleteWaiting, listWaiting, readWaiting, readWall, saveWaiting, saveWall } from "../../lib/storage.js";
import { approve, takeDown } from "../../lib/wall.js";

const answer = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const sameEmail = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Says why this visitor can't use the desk, or nothing if they can
async function turnAway() {
  const user = await getUser();
  // Only Netlify's sign-in service can say when an account was confirmed. If it
  // couldn't be asked, this is missing, and nobody gets in.
  if (!user?.email || !user.confirmedAt) return answer(401, { error: "Sign in to open the desk." });
  const owner = process.env.STATION_OWNER;
  if (!owner) return answer(503, { error: "The desk doesn't know its owner yet. Add STATION_OWNER in Netlify, then publish again." });
  if (!sameEmail(user.email, owner)) return answer(403, { error: `${user.email} can't open this desk. Sign out, then use the station's own account.` });
  // With open sign-ups, somebody could register the owner's address first
  const settings = await fetch(`${getIdentityConfig().url}/settings`);
  if (!settings.ok) throw new Error(`Identity settings answered ${settings.status}`);
  if ((await settings.json()).disable_signup !== true) {
    return answer(503, { error: "Sign-ups are open to anyone. Set registration to \"Invite only\" under Identity in Netlify, and the desk will open." });
  }
}

// Netlify allows two of these every five seconds, so try again if it's busy
async function refreshPages() {
  for (let tries = 1; ; tries += 1) {
    try {
      await purgeCache({ tags: ["wall"] });
      return true;
    } catch (error) {
      if (tries === 4) {
        console.error("Couldn't refresh the pages:", error);
        return false;
      }
      await wait(2000);
    }
  }
}

const actions = {
  async approve(key, files) {
    const { wall, etag } = await readWall();
    const item = await readWaiting(key);
    if (!item) return answer(409, { error: "That entry isn't waiting any more." });
    let next;
    try {
      next = approve(wall, files, item);
    } catch (error) {
      return answer(422, { error: error.message });
    }
    if (next !== wall && !await saveWall(next, etag)) return answer(409, { error: "The desk changed in another window. Try again." });
    await deleteWaiting(key);
    return answer(200, { refreshed: await refreshPages() });
  },
  async reject(key) {
    await deleteWaiting(key);
    return answer(200, {});
  },
  async "take-down"(key) {
    const { wall, etag } = await readWall();
    const { wall: next, removed } = takeDown(wall, key);
    if (!removed.length) return answer(409, { error: "That entry isn't on the site any more." });
    // Save them first, so a failure can't lose one. Until the wall is saved,
    // the desk doesn't list them as waiting.
    await Promise.all(removed.map(saveWaiting));
    if (!await saveWall(next, etag)) return answer(409, { error: "The desk changed in another window. Try again." });
    return answer(200, { refreshed: await refreshPages() });
  },
};

async function openDesk() {
  const [{ items, total }, { wall }] = await Promise.all([listWaiting(), readWall()]);
  const up = new Set(wall.items.map(({ key }) => key));
  const waiting = items.filter(({ key }) => !up.has(key));
  return answer(200, { waiting, more: total - items.length, up: wall.items.toReversed(), signals: readFiles().signals });
}

export default async function desk(request) {
  try {
    if (request.method === "PUT" && request.headers.get("origin") !== new URL(request.url).origin) {
      return answer(403, { error: "That didn't come from the desk." });
    }
    const refusal = await turnAway();
    if (refusal) return refusal;
    if (request.method === "GET") return await openDesk();
    const { action, key } = await request.json().catch(() => ({}));
    if (!Object.hasOwn(actions, action) || !/^\d+-[\da-f-]{36}$/.test(key)) return answer(400, { error: "The desk didn't understand that." });
    return await actions[action](key, readFiles());
  } catch (error) {
    console.error(error);
    return answer(500, { error: "Something broke at the station. Try again in a minute." });
  }
}

export const config = {
  path: "/api/desk",
  // Not POST, because the form guard takes every POST for a form
  method: ["GET", "PUT"],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
