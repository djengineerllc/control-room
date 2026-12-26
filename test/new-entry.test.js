import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import newEntry from "../netlify/edge-functions/new-entry.js";

test("an entry goes on the desk and carries on to Netlify Forms", async () => {
  const saved = [];
  const storage = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    saved.push({ url: request.url, item: JSON.parse(body) });
    response.end();
  });
  await new Promise((ready) => storage.listen(0, ready));
  // Like an edge function, this has no address for strong consistency
  const context = { edgeURL: `http://localhost:${storage.address().port}`, siteID: "site", token: "test" };
  globalThis.netlifyBlobsContext = btoa(JSON.stringify(context));

  const send = async (fields) => {
    const request = new Request("https://station.test/guestbook/thanks/", {
      method: "POST",
      body: new URLSearchParams({ "form-name": "guestbook", "station-id": "", ...fields }),
    });
    assert.equal(await newEntry(request), undefined);
    assert.equal(request.bodyUsed, false);
  };
  try {
    await send({ from: "Test", message: "Made-up hello" });
    assert.equal(saved.length, 1);
    assert.match(saved[0].url, /^\/site\/site:waiting\//);
    assert.ok(JSON.stringify(saved[0].item).includes("Made-up hello"));
    await send({ from: "Test", message: "Made-up hello", "station-id": "bot" });
    assert.equal(saved.length, 1);
  } finally {
    delete globalThis.netlifyBlobsContext;
    storage.close();
  }
});
