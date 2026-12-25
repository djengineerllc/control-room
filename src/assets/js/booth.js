// The deck in The Booth. Without this file, visitors get the browser's own
// player next to each mix instead.
const $ = (id) => document.getElementById(id);
const audio = $("audio");
const seek = $("seek");
const wave = $("wave");
const groove = $("groove");
const volume = $("volume");

const ARM_STEPS = 16; // matches art/draw.py
const crate = [...document.querySelectorAll(".records > li")].map((item) => ({
  ...item.dataset,
  seconds: Number(item.dataset.seconds),
  levels: item.dataset.levels.split(" ").map(Number),
  button: item.querySelector("[data-play]"),
  item,
}));

let current = 0;
let state = "idle"; // idle, loading, playing, paused, failed
let scrub = null; // seconds, while a pointer is dragging along the waveform

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const length = () => (Number.isFinite(audio.duration) ? audio.duration : crate[current].seconds);
const position = () => scrub ?? audio.currentTime;

function drawWave() {
  const unit = 2; // one art pixel is two CSS pixels, as in the other artwork
  const w = Math.floor(groove.clientWidth / unit);
  const h = Math.floor(groove.clientHeight / unit);
  if (wave.width !== w || wave.height !== h) {
    wave.width = w;
    wave.height = h;
  }
  const pen = wave.getContext("2d");
  pen.clearRect(0, 0, w, h);
  const { levels } = crate[current];
  const bars = Math.floor(w / 3);
  const needle = Math.round((position() / length()) * (w - 1));
  for (let i = 0; i < bars; i += 1) {
    const from = Math.floor((i * levels.length) / bars);
    const to = Math.max(from + 1, Math.floor(((i + 1) * levels.length) / bars));
    const tall = Math.max(1, Math.round((Math.max(...levels.slice(from, to)) / 99) * (h / 2 - 2)));
    pen.fillStyle = i * 3 < needle ? "#ffb52e" : "#4b8a94";
    pen.fillRect(i * 3, Math.floor(h / 2) - tall, 2, tall * 2);
  }
  pen.fillStyle = "#d8321f";
  pen.fillRect(Math.min(needle, w - 2), 0, 2, h);
}

function showTime() {
  const now = position();
  $("elapsed").textContent = clock(now);
  seek.value = Math.floor(now);
  seek.setAttribute("aria-valuetext", `${clock(now)} of ${clock(length())}`);
  const resting = now === 0 && state !== "playing" && state !== "loading";
  const step = resting ? 0 : 1 + Math.min(ARM_STEPS - 1, Math.floor((now / length()) * ARM_STEPS));
  $("tonearm").style.setProperty("--step", step);
  drawWave();
}

const LABELS = {
  idle: "Standing by",
  loading: "Tuning in",
  playing: "On air",
  paused: "Paused",
  failed: "No signal. Press play to try again.",
};

function setState(next) {
  if (next === state) return;
  state = next;
  const running = state === "playing" || state === "loading";
  $("state").textContent = LABELS[state];
  $("deck").dataset.state = state;
  $("play").textContent = running ? "Pause" : "Play";
  crate.forEach((mix, i) => {
    const on = running && i === current;
    mix.button.textContent = on ? "Pause" : "Play";
    mix.button.setAttribute("aria-label", `${on ? "Pause" : "Play"} ${mix.title}`);
  });
  if (state !== "idle" && state !== "loading") $("announce").textContent = `${crate[current].title}: ${LABELS[state]}`;
  showTime();
}

// The title only scrolls when it is too long for the display.
function fitTitle() {
  const box = $("title");
  const text = box.firstElementChild;
  const over = text.offsetWidth - box.clientWidth;
  box.classList.toggle("scrolls", over > 0);
  box.style.setProperty("--over", `${-over}px`);
}

function cue(index) {
  current = (index + crate.length) % crate.length;
  const mix = crate[current];
  audio.src = mix.src;
  $("title").firstElementChild.textContent = mix.title;
  $("total").textContent = clock(mix.seconds);
  $("record").dataset.record = mix.record;
  seek.max = mix.seconds;
  crate.forEach((other, i) => other.item.toggleAttribute("data-cued", i === current));
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: mix.title,
      artist: "DJ Engineer",
      artwork: [{ src: mix.sleeve }],
    });
  }
  state = "";
  setState("idle");
  fitTitle();
}

function play() {
  if (state === "failed") {
    const from = audio.currentTime;
    audio.load();
    audio.currentTime = from;
  }
  setState("loading");
  audio.play().catch((error) => {
    // AbortError only means another mix was cued before this one started
    if (error.name !== "AbortError") setState("failed");
  });
}

function toggle() {
  if (state === "playing" || state === "loading") {
    audio.pause();
    setState("paused");
  } else {
    play();
  }
}

function step(by) {
  const running = state === "playing" || state === "loading";
  cue(current + by);
  if (running) play();
  else $("announce").textContent = `Cued: ${crate[current].title}`;
}

function seekTo(seconds) {
  audio.currentTime = Math.min(Math.max(seconds, 0), length() - 0.5);
  showTime();
}

$("play").addEventListener("click", toggle);
$("prev").addEventListener("click", () => step(-1));
$("next").addEventListener("click", () => step(1));
crate.forEach((mix, i) => {
  mix.button.hidden = false;
  mix.button.addEventListener("click", () => {
    if (i === current) {
      toggle();
    } else {
      cue(i);
      play();
    }
  });
});

audio.addEventListener("playing", () => setState("playing"));
audio.addEventListener("waiting", () => { if (!audio.paused) setState("loading"); });
audio.addEventListener("pause", () => { if (state === "playing" && !audio.ended) setState("paused"); });
audio.addEventListener("timeupdate", showTime);
audio.addEventListener("seeked", showTime);
audio.addEventListener("error", () => { if (state === "loading" || state === "playing") setState("failed"); });
// Put the next record on, but let the visitor start it.
audio.addEventListener("ended", () => {
  cue(current + 1);
  $("announce").textContent = `Finished. Next up: ${crate[current].title}`;
});

// Arrow keys jump ten seconds; Page Up, Page Down, Home and End are built in.
seek.addEventListener("keydown", (event) => {
  const jump = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10 }[event.key];
  if (!jump) return;
  event.preventDefault();
  seekTo(audio.currentTime + jump);
});
seek.addEventListener("input", () => seekTo(Number(seek.value)));

// Pointers work on the whole waveform, not just the needle. The jump happens
// on release, so dragging does not fetch every spot along the way.
const pointed = (event) => {
  const box = groove.getBoundingClientRect();
  return Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1) * length();
};
groove.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  groove.setPointerCapture(event.pointerId);
  scrub = pointed(event);
  showTime();
});
groove.addEventListener("pointermove", (event) => {
  if (scrub === null) return;
  scrub = pointed(event);
  showTime();
});
groove.addEventListener("pointerup", () => {
  if (scrub === null) return;
  const target = scrub;
  scrub = null;
  seekTo(target);
});
groove.addEventListener("pointercancel", () => {
  scrub = null;
  showTime();
});

// iPhones only let the hardware buttons change the volume.
audio.volume = volume.value / 100;
if (audio.volume === 1) $("volume-box").hidden = true;
volume.addEventListener("input", () => { audio.volume = volume.value / 100; });

if ("mediaSession" in navigator) {
  navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
  navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
}

new ResizeObserver(() => { drawWave(); fitTitle(); }).observe(groove);
document.fonts?.ready.then(fitTitle);
cue(0);
