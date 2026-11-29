// The theme picker already works without JavaScript: styles.css switches
// color-scheme with :has() on the checked option, radio, or checkbox. This file
// only remembers the choice between pages and visits.
const key = "chic-theme";

function read(picker) {
  if (picker instanceof HTMLSelectElement) return picker.value;
  if (picker instanceof HTMLInputElement) return picker.checked ? picker.value : "";
  return picker.querySelector("input:checked")?.value ?? "";
}

function write(picker, value) {
  if (picker instanceof HTMLSelectElement) {
    if ([...picker.options].some((option) => option.value === value)) picker.value = value;
  } else if (picker instanceof HTMLInputElement) {
    picker.checked = picker.value === value;
  } else {
    const radio = [...picker.querySelectorAll("input[type=radio]")].find((r) => r.value === value);
    if (radio) radio.checked = true;
  }
}

let saved = null;
try {
  saved = localStorage.getItem(key);
} catch {
  // Storage can be unavailable (private mode, blocked cookies); the picker still works.
}

for (const picker of document.querySelectorAll("[data-theme-picker]")) {
  if (saved !== null) write(picker, saved);
  picker.addEventListener("change", () => {
    try {
      localStorage.setItem(key, read(picker));
    } catch {
      // Ignore: the choice applies to this page either way.
    }
  });
}
