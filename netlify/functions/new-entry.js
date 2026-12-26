// Netlify runs this for each form entry that gets past its spam filter. It
// puts a copy on the desk, without the sender's network address.
import { randomUUID } from "node:crypto";
import { readFiles } from "../../lib/render.js";
import { saveWaiting } from "../../lib/storage.js";
import { readSubmission } from "../../lib/wall.js";

export default {
  async formSubmitted({ data }) {
    const now = Date.now();
    const item = readSubmission(data, {
      key: `${now}-${randomUUID()}`,
      received: new Date(now).toISOString(),
      signals: readFiles().signals,
    });
    if (item) {
      await saveWaiting(item);
      console.log(`Put a ${item.kind} entry on the desk`);
      return;
    }
    console.warn("An entry broke the form rules, so it isn't on the desk. It's still under Forms in Netlify.");
  },
};
