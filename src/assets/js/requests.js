// Both forms work without this file. It only saves people some trouble.
const ask = document.getElementById("ask");
const ideas = [...ask.querySelectorAll("[data-idea]")];

// A request needs at least one idea, but any of them will do.
function checkIdeas() {
  const empty = ideas.every((field) => field.value.trim() === "");
  ideas[0].setCustomValidity(empty ? "Give the DJ something to work from: songs, a theme, a person or a playlist." : "");
}
ask.addEventListener("input", checkIdeas);
checkIdeas();

// "Make this mix" picks the request in the DJ form on the way there.
for (const link of document.querySelectorAll("[data-request]")) {
  link.addEventListener("click", () => {
    document.getElementById("answer-request").value = link.dataset.request;
  });
}
