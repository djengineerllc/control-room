// The Mash Machine. Each option's value is the title of the mashup that song
// belongs to, so two flasks match when their values do. Without this file the
// machine stays hidden, and the list below it has everything.
const $ = (id) => document.getElementById(id);
const flasks = [$("flask-a"), $("flask-b")];
const links = new Map([...document.querySelectorAll(".shelf a")].map((a) => [a.textContent, a.href]));
const total = flasks[0].options.length - 1;
const found = new Set();

function show(state, result, detail, title) {
  $("machine").dataset.state = state;
  $("result").textContent = result;
  $("detail").textContent = detail;
  $("listen").hidden = !title;
  if (title) {
    $("listen").href = links.get(title);
    $("listen").textContent = `Listen to ${title}`;
  }
}

$("flasks").addEventListener("submit", (event) => {
  event.preventDefault();
  const [a, b] = flasks.map((flask) => flask.value);
  if (!a || !b) {
    show("idle", "Flask empty", "It takes two. Load both flasks, then press Mash.");
  } else if (a !== b) {
    show("fizzle", "Fizzle", "I haven't mashed those two. Try another pair, or peek at the list below.");
  } else {
    found.add(a);
    $("found").textContent = found.size;
    const all = found.size === total;
    show("match", a, all ? "That's every pair. The lab is yours." : "It's a match!", a);
  }
});

$("machine").hidden = false;
