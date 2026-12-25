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
  startScope();
}

// The oscilloscope. It reads the sound through Web Audio, except on iPhones
// and iPads: there, that would cut the music when the screen locks, so the
// trace is drawn from the mix's measured loudness instead.
const scope = $("scope");
const stillness = matchMedia("(prefers-reduced-motion: reduce)");
audio.volume = 0.5;
const fixedVolume = audio.volume !== 0.5; // only true on iPhones and iPads
audio.volume = volume.value / 100;
let sound = null;
let samples = null;
let frame = 0;
let lastFrame = 0;

function openScope() {
  if (fixedVolume || !window.AudioContext) return;
  if (!sound) {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    context.createMediaElementSource(audio).connect(analyser).connect(context.destination);
    samples = new Float32Array(analyser.fftSize);
    sound = { context, analyser };
  }
  sound.context.resume();
}

const scopeRuns = () => state === "playing" && !stillness.matches
  && !document.documentElement.classList.contains("lights-off");

function drawScope(time = 0) {
  const w = Math.floor(scope.clientWidth / 2);
  const h = Math.floor(scope.clientHeight / 2);
  if (scope.width !== w || scope.height !== h) {
    scope.width = w;
    scope.height = h;
  }
  const pen = scope.getContext("2d");
  const mid = Math.floor(h / 2);
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = "#12401c";
  for (let x = Math.floor(w / 2) % 16; x < w; x += 16) pen.fillRect(x, 0, 1, h);
  for (let y = mid % 10; y < h; y += 10) pen.fillRect(0, y, w, 1);

  let level = () => 0;
  if (scopeRuns() && sound) {
    sound.analyser.getFloatTimeDomainData(samples);
    // Start where the wave rises through zero, so the trace holds still
    let start = 0;
    while (start < samples.length - w * 2 && !(samples[start] < 0 && samples[start + 1] >= 0)) start += 1;
    level = (x) => 1.5 * samples[Math.min(start + x * 2, samples.length - 1)];
  } else if (scopeRuns()) {
    const { levels } = crate[current];
    const loud = levels[Math.min(levels.length - 1, Math.floor((audio.currentTime / length()) * levels.length))] / 140;
    level = (x) => loud * Math.sin(x / 9 + time / 90) * Math.sin(x / 23 - time / 210);
  }
  pen.fillStyle = "#4fd66a";
  let last = null;
  for (let x = 0; x < w; x += 1) {
    const y = Math.round(mid - Math.max(-1, Math.min(1, level(x))) * (mid - 1));
    const from = last ?? y;
    pen.fillRect(x, Math.min(from, y), 1, Math.abs(from - y) + 1);
    last = y;
  }
}

function runScope(time) {
  if (time - lastFrame > 45) {
    lastFrame = time;
    drawScope(time);
  }
  if (scopeRuns()) frame = requestAnimationFrame(runScope);
  else drawScope();
}

function startScope() {
  cancelAnimationFrame(frame); // never run two loops at once
  frame = requestAnimationFrame(runScope);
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
  openScope();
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
// Media keys, headsets and phone calls can pause it too, even while it loads
audio.addEventListener("pause", () => {
  if (audio.paused && !audio.ended && (state === "playing" || state === "loading")) setState("paused");
});
audio.addEventListener("timeupdate", showTime);
audio.addEventListener("seeked", showTime);
// A failure can pause the mix first, so "paused" counts here too
audio.addEventListener("error", () => { if (state !== "idle") setState("failed"); });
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
$("volume-box").hidden = fixedVolume;
volume.addEventListener("input", () => { audio.volume = volume.value / 100; });

if ("mediaSession" in navigator) {
  navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
  navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
}

new ResizeObserver(() => { drawWave(); drawScope(); fitTitle(); }).observe(groove);
stillness.addEventListener("change", startScope);
$("lights").addEventListener("click", startScope);
document.fonts?.ready.then(fitTitle);
cue(0);
