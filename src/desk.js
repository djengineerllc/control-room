// The approval page. The server decides who may use it; this only shows what
// the server sends. The build packs it into assets/js/desk.js.
import { getUser, handleAuthCallback, logout, oauthLogin, refreshSession } from "@netlify/identity";

const $ = (id) => document.getElementById(id);
const status = $("desk-status");
const say = (words) => { status.textContent = words; };

const KINDS = { "mix-request": "Mix request", "mix-answer": "DJ mix", guestbook: "Guestbook" };
const LABELS = {
  request: "Made for", for: "Made for", title: "Title", link: "Mix", dj: "DJ", site: "DJ's site",
  songs: "Songs", theme: "Theme", who: "Made for", playlist: "Playlist", note: "Note",
  from: "From", place: "Listening from", signal: "Signal", message: "Message",
};
let signals = {};

async function call(options) {
  await refreshSession(); // sign-ins last an hour, and a tab can sleep past that
  const response = await fetch("/api/desk", options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(body.error ?? "The station didn't answer. Try again in a minute."), { status: response.status });
  return body;
}

// Everything goes in as text, never as HTML, because strangers wrote it
function fact(field, value) {
  const name = document.createElement("dt");
  name.textContent = LABELS[field] ?? field;
  const detail = document.createElement("dd");
  detail.dir = "auto";
  if (["link", "site", "playlist"].includes(field)) {
    const link = document.createElement("a");
    Object.assign(link, { href: value, textContent: value, target: "_blank", rel: "noopener noreferrer nofollow" });
    detail.append(link);
  } else if (field === "signal") {
    detail.textContent = signals[value] ?? value;
  } else if (field === "request") {
    detail.textContent = `Request No. ${value}`;
  } else {
    detail.textContent = Array.isArray(value) ? value.join("\n") : value;
  }
  return [name, detail];
}

function button(words, name, red) {
  const key = document.createElement("button");
  key.type = "button";
  key.className = red ? "key key-red" : "key";
  key.textContent = words;
  key.setAttribute("aria-label", `${words}: ${name}`);
  return key;
}

function card(item, isUp) {
  const slip = $("item").content.cloneNode(true).firstElementChild;
  const { kind, id, received, entry } = item;
  const name = `${KINDS[kind]}${id ? ` No. ${id}` : ""}, ${entry.dj ?? entry.from}`;
  slip.dataset.kind = kind;
  slip.querySelector("h3").textContent = `${KINDS[kind]}${id ? ` No. ${id}` : ""}`;
  const facts = slip.querySelector("dl");
  for (const [field, value] of Object.entries(entry)) {
    if (field !== "request" || value !== "none") facts.append(...fact(field, value));
  }
  facts.append(...fact("Sent", new Date(received).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })));

  const keys = slip.querySelector(".tray-keys");
  const act = async (action, done) => {
    const problem = slip.querySelector(".problem");
    problem.hidden = true;
    slip.inert = true;
    say("Working on it...");
    try {
      const { refreshed } = await call({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, key: item.key }),
      });
      await show();
      say(refreshed === false ? `${done} The site can take up to an hour to catch up.` : done);
      $(isUp ? "up" : "waiting").querySelector("h2").focus();
    } catch (error) {
      slip.inert = false;
      if (error.status === 401) return signedOut("You've been signed out. Sign in again to carry on.");
      say("");
      problem.textContent = error.message;
      problem.hidden = false;
    }
  };

  if (isUp) {
    const down = button("Take down", name);
    down.addEventListener("click", () => act("take-down", "Taken down. It's back under Waiting."));
    keys.append(down);
  } else {
    const yes = button("Approve", name, true);
    yes.addEventListener("click", () => act("approve", "Approved. It's on the site."));
    // Rejecting deletes it, so it takes two presses
    const no = button("Reject", name);
    let sure = false;
    const relabel = (words) => {
      no.textContent = words;
      no.setAttribute("aria-label", `${words}: ${name}`);
    };
    no.addEventListener("click", () => {
      if (sure) return act("reject", "Rejected and deleted.");
      sure = true;
      relabel("Press again to delete");
    });
    no.addEventListener("blur", () => {
      sure = false;
      relabel("Reject");
    });
    keys.append(yes, no);
  }
  return slip;
}

function fill(name, items, isUp, count = items.length) {
  $(name).hidden = false;
  $(`${name}-count`).textContent = count;
  $(`${name}-empty`).hidden = items.length > 0;
  $(`${name}-list`).replaceChildren(...items.map((item) => card(item, isUp)));
}

async function show() {
  const desk = await call();
  signals = desk.signals;
  fill("waiting", desk.waiting, false, desk.waiting.length + desk.more);
  fill("up", desk.up, true);
  $("up-note").hidden = desk.up.length === 0;
  $("sign-in").hidden = true;
  $("sign-out").hidden = false;
}

function signedOut(words) {
  say(words);
  $("sign-in").hidden = false;
  for (const id of ["sign-out", "waiting", "up"]) $(id).hidden = true;
}

$("sign-in").addEventListener("click", () => {
  say("Off to Google...");
  try { oauthLogin("google"); } catch { /* it always throws once the page is on its way */ }
});
$("sign-out").addEventListener("click", async () => {
  await logout().catch(() => {});
  signedOut("Signed out.");
});

async function start() {
  try {
    // Coming back from Google. Its refusals arrive in the address too.
    const refused = new URLSearchParams(location.hash.slice(1)).get("error_description");
    if (refused) history.replaceState(null, "", location.pathname);
    else await handleAuthCallback();
    if (!await getUser()) {
      signedOut(refused ? `That didn't work: ${refused}` : "Only the station's owner can open this one.");
    } else {
      await show();
      say("You're in.");
    }
  } catch (error) {
    if (error.status === 401) {
      signedOut("Sign in to open the desk.");
    } else {
      say(error.message);
      $("sign-out").hidden = false;
    }
  }
}
start();
