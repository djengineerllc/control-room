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

// Rejecting deletes, so it takes two presses. Moving off the button resets it.
function pressTwice(key, act) {
  const words = key.textContent;
  const label = key.getAttribute("aria-label");
  let sure = false;
  key.addEventListener("click", () => {
    if (sure) return act();
    sure = true;
    key.textContent = "Press again to delete";
    if (label) key.setAttribute("aria-label", label.replace(words, key.textContent));
  });
  key.addEventListener("blur", () => {
    sure = false;
    if (key.id) return showPicked(); // its words depend on what's ticked
    key.textContent = words;
    key.setAttribute("aria-label", label);
  });
}

const DONE = { approve: "approved", reject: "rejected and deleted", "take-down": "taken down and back under Waiting" };

// Does one thing to a list of entries, then shows the desk as it is now
async function act(action, keys) {
  if (!keys.length) return;
  const lists = [$("waiting"), $("up")];
  for (const list of lists) list.inert = true;
  say("Working on it...");
  try {
    const { done, problems = {}, refreshed } = await call({
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, keys }),
    });
    await show();
    const stuck = Object.entries(problems);
    for (const [key, words] of stuck) {
      const problem = document.querySelector(`[data-key="${key}"] .problem`);
      if (!problem) continue;
      problem.textContent = words;
      problem.hidden = false;
    }
    say([
      done > 0 && `${done} ${DONE[action]}.`,
      stuck.length > 0 && `${stuck.length} couldn't go up. The reason is on each one.`,
      done === 0 && !stuck.length && "Those were already dealt with.",
      refreshed === false && "The site can take up to an hour to catch up.",
    ].filter(Boolean).join(" "));
    for (const list of lists) list.inert = false; // or it can't take the focus
    $(action === "take-down" ? "up" : "waiting").querySelector("h2").focus();
  } catch (error) {
    if (error.status === 401) signedOut(error.message);
    else say(error.message);
  } finally {
    for (const list of lists) list.inert = false;
  }
}

function card(item, isUp) {
  const slip = $("item").content.cloneNode(true).firstElementChild;
  const { key, kind, id, received, entry } = item;
  const title = `${KINDS[kind]}${id ? ` No. ${id}` : ""}`;
  const name = `${title}, ${entry.dj ?? entry.from}`;
  slip.dataset.kind = kind;
  slip.dataset.key = key;
  slip.querySelector("h3").textContent = title;
  const facts = slip.querySelector("dl");
  for (const [field, value] of Object.entries(entry)) {
    if (field !== "request" || value !== "none") facts.append(...fact(field, value));
  }
  facts.append(...fact("Sent", new Date(received).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })));

  const keys = slip.querySelector(".tray-keys");
  if (isUp) {
    const down = button("Take down", name);
    down.addEventListener("click", () => act("take-down", [key]));
    keys.append(down);
    return slip;
  }
  const yes = button("Approve", name, true);
  yes.addEventListener("click", () => act("approve", [key]));
  const no = button("Reject", name);
  pressTwice(no, () => act("reject", [key]));
  keys.append(yes, no);

  const tick = document.createElement("label");
  tick.className = "tick";
  const box = document.createElement("input");
  box.type = "checkbox";
  box.setAttribute("aria-label", `Select ${name}`);
  tick.append(box, " Select");
  slip.prepend(tick);
  return slip;
}

const boxes = () => [...$("waiting-list").querySelectorAll("input")];
const picked = () => boxes().filter((box) => box.checked).map((box) => box.closest("li").dataset.key);

function showPicked() {
  const count = picked().length;
  const all = boxes().length;
  $("pick-all").checked = count > 0 && count === all;
  $("pick-all").indeterminate = count > 0 && count < all;
  for (const [id, words] of [["approve-picked", "Approve"], ["reject-picked", "Reject"]]) {
    $(id).textContent = count ? `${words} ${count} selected` : `${words} selected`;
    $(id).disabled = count === 0;
  }
}

$("waiting-list").addEventListener("change", showPicked);
$("pick-all").addEventListener("change", () => {
  for (const box of boxes()) box.checked = $("pick-all").checked;
  showPicked();
});
$("approve-picked").addEventListener("click", () => act("approve", picked()));
pressTwice($("reject-picked"), () => act("reject", picked()));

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
  $("batch").hidden = desk.waiting.length < 2;
  showPicked();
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
    const refused = new URLSearchParams(location.hash.slice(1)).get("error_description")
      ?? new URLSearchParams(location.hash.slice(1)).get("error");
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
      signedOut(error.message);
    } else {
      say(error.message);
      $("sign-out").hidden = false;
    }
  }
}
start();
