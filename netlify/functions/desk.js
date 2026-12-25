// What the approval page talks to. Every call checks who is asking.
import { setTimeout as wait } from "node:timers/promises";
import { purgeCache } from "@netlify/cache";
import { readFiles } from "../../lib/render.js";
import { deleteWaiting, listWaiting, readWaiting, readWall, saveWaiting, saveWall } from "../../lib/storage.js";
import { approve, takeDown } from "../../lib/wall.js";

const answer = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const busy = () => answer(409, { error: "The desk changed in another window. Reload the page and try again." });
const sameEmail = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Says why this visitor can't use the desk, or nothing if they can. It asks
// Netlify's sign-in service directly. getUser() from @netlify/identity can fall
// back to details that don't say if the account was ever confirmed.
async function turnAway(request, cookies) {
  const identity = new URL("/.netlify/identity", request.url).href;
  const token = cookies.get("nf_jwt");
  if (!token) return answer(401, { error: "Sign in to open the desk." });
  const reply = await fetch(`${identity}/user`, { headers: { Authorization: `Bearer ${token}` } });
  if (!reply.ok) {
    console.warn(`The sign-in service answered ${reply.status}`);
    return answer(401, { error: `Netlify didn't accept that sign-in (${reply.status}). Try signing in again.` });
  }
  const user = await reply.json();
  if (!user.email || !user.confirmed_at) return answer(403, { error: "Netlify hasn't confirmed this account yet. Open the invitation it sent, or invite the address again." });
  const owner = process.env.STATION_OWNER;
  if (!owner) return answer(503, { error: "The desk doesn't know its owner yet. Add STATION_OWNER in Netlify, then publish again." });
  if (!sameEmail(user.email, owner)) return answer(403, { error: `${user.email} can't open this desk. Sign out, then use the station's own account.` });
  // With open sign-ups, somebody could register the owner's address first
  const settings = await fetch(`${identity}/settings`);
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

// Each action takes a list of entries and answers with how many it handled, and
// what was wrong with any it couldn't. The wall is saved once for all of them.
const actions = {
  async approve(keys, files) {
    const { wall, etag } = await readWall();
    const items = (await Promise.all(keys.map(readWaiting))).filter(Boolean);
    // Requests first, so a mix can go up together with the request it answers
    items.sort((a, b) => (a.kind === "mix-answer") - (b.kind === "mix-answer"));
    let next = wall;
    const done = [];
    const problems = {};
    for (const item of items) {
      try {
        next = approve(next, files, item);
        done.push(item.key);
      } catch (error) {
        problems[item.key] = error.message;
      }
    }
    if (next !== wall && !await saveWall(next, etag)) return busy();
    await Promise.all(done.map(deleteWaiting));
    return answer(200, { done: done.length, problems, refreshed: next === wall || await refreshPages() });
  },
  async reject(keys) {
    await Promise.all(keys.map(deleteWaiting));
    return answer(200, { done: keys.length });
  },
  async "take-down"(keys) {
    const { wall, etag } = await readWall();
    let next = wall;
    const off = [];
    for (const key of keys) {
      const { wall: rest, removed } = takeDown(next, key);
      next = rest;
      off.push(...removed);
    }
    if (!off.length) return answer(200, { done: 0 });
    // Save them first, so a failure can't lose one. Until the wall is saved,
    // the desk doesn't list them as waiting.
    await Promise.all(off.map(saveWaiting));
    if (!await saveWall(next, etag)) return busy();
    return answer(200, { done: off.length, refreshed: await refreshPages() });
  },
};

async function openDesk() {
  const [{ items, total }, { wall }] = await Promise.all([listWaiting(), readWall()]);
  const up = new Set(wall.items.map(({ key }) => key));
  const waiting = items.filter(({ key }) => !up.has(key));
  return answer(200, { waiting, more: total - items.length, up: wall.items.toReversed(), signals: readFiles().signals });
}

export default async function desk(request, { cookies }) {
  try {
    if (request.method === "PUT" && request.headers.get("origin") !== new URL(request.url).origin) {
      return answer(403, { error: "That didn't come from the desk." });
    }
    const refusal = await turnAway(request, cookies);
    if (refusal) return refusal;
    if (request.method === "GET") return await openDesk();
    const { action, keys } = await request.json().catch(() => ({}));
    const understood = Object.hasOwn(actions, action) && Array.isArray(keys) && keys.length <= 100
      && keys.every((key) => /^\d+-[\da-f-]{36}$/.test(key));
    if (!understood) return answer(400, { error: "The desk didn't understand that." });
    return await actions[action]([...new Set(keys)], readFiles());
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
