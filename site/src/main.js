// The only application state on the playground: a button-press counter.
const status = document.getElementById("count");
const increment = document.getElementById("increment");
const reset = document.getElementById("reset");
let count = 0;

function render() {
  status.textContent = `Button presses: ${count}`;
}

increment.addEventListener("click", () => {
  count += 1;
  render();
});
reset.addEventListener("click", () => {
  count = 0;
  render();
});
increment.disabled = false;
reset.disabled = false;
