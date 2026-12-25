// The forms work without this file. It only saves people some trouble.
const ask = document.getElementById("ask");
const ideas = [...ask.querySelectorAll("[data-idea]")];

// A request needs at least one idea, but any of them will do.
function checkIdeas() {
  const empty = ideas.every((field) => field.value.trim() === "");
  ideas[0].setCustomValidity(empty ? "Give the DJ something to work from: songs, a theme, a person or a playlist." : "");
}
ask.addEventListener("input", checkIdeas);
checkIdeas();

// Only a dedication needs a name typed in; a request already has one.
const request = document.getElementById("answer-request");
if (request) {
  const box = document.getElementById("answer-for");
  const name = box.querySelector("input");
  const showName = () => {
    const dedication = request.value === "none";
    box.hidden = !dedication;
    name.disabled = !dedication;
    name.required = dedication;
  };
  request.addEventListener("change", showName);
  // Going back or reloading can restore the choice without a change event
  window.addEventListener("pageshow", showName);
  showName();
}
