// Netlify's storage for the desk. Entries wait one to a file, so two arriving
// at once can't overwrite each other. The wall is a single file.
import { getStore } from "@netlify/blobs";
import { emptyWall } from "./wall.js";

// Deploy previews get their own copy, so trying one out can't change the site.
// Netlify can leave the kind of deploy blank, so anything it doesn't call a
// preview counts as the real site.
export function storeName(name, context = globalThis.Netlify?.context?.deploy?.context) {
  return ["deploy-preview", "branch-deploy"].includes(context) ? `${name}-preview` : name;
}

const open = (name) => getStore({ name: storeName(name), consistency: "strong" });

// This runs in an edge function, where Netlify may not offer strong consistency.
// That only matters for reading, and the desk reads with it.
export const saveWaiting = (item) => getStore(storeName("waiting")).setJSON(item.key, item);
export const readWaiting = (key) => open("waiting").get(key, { type: "json" });
export const deleteWaiting = (key) => open("waiting").delete(key);

// Oldest first, because keys start with the time. A flood of entries shouldn't
// stop the desk from opening, so it gets the first hundred.
export async function listWaiting() {
  const { blobs } = await open("waiting").list();
  const keys = blobs.map(({ key }) => key).sort();
  const items = await Promise.all(keys.slice(0, 100).map(readWaiting));
  return { items: items.filter(Boolean), total: keys.length };
}

export async function readWall() {
  const saved = await open("wall").getWithMetadata("wall", { type: "json" });
  return { wall: saved?.data ?? emptyWall, etag: saved?.etag };
}

// Says whether it was saved. It isn't if the wall changed since it was read.
export async function saveWall(wall, etag) {
  const { modified } = await open("wall").setJSON("wall", wall, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
  return modified;
}
