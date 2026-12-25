// Signing in to the desk can come back to another page, so pass it on.
if (/^#(access_token|invite_token|error)=/.test(location.hash) && location.pathname !== "/desk/") {
  location.replace(`/desk/${location.hash}`);
}

// Everything here is optional: the site works without it.
const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* storage is blocked */ }
  },
};

// Visit counter: one tick per browser session, kept on the visitor's machine.
let visits = Number(store.get("visits")) || 0;
let counted = false;
try {
  counted = sessionStorage.getItem("counted") === "yes";
  sessionStorage.setItem("counted", "yes");
} catch { /* storage is blocked */ }
if (!counted || visits === 0) {
  visits += 1;
  store.set("visits", visits);
}
document.getElementById("counter-digits").textContent = String(visits).padStart(6, "0");
document.getElementById("counter").hidden = false;

// Swap animated pictures for still ones. Reduced-motion visitors get the
// still ones from the markup and never need the button.
const stills = [...document.querySelectorAll("source[data-still]")];
const lights = document.getElementById("lights");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function setLights(stopped) {
  for (const source of stills) source.media = stopped ? "all" : "(prefers-reduced-motion: reduce)";
  document.documentElement.classList.toggle("lights-off", stopped);
  lights.setAttribute("aria-pressed", String(stopped));
}
function showButton() {
  lights.hidden = reduced.matches || stills.length === 0;
}

setLights(store.get("lights") === "off");
showButton();
reduced.addEventListener("change", showButton);
lights.addEventListener("click", () => {
  const stopped = lights.getAttribute("aria-pressed") !== "true";
  setLights(stopped);
  store.set("lights", stopped ? "off" : "on");
});
