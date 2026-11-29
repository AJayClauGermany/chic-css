// The theme picker already works without JavaScript: styles.css switches
// color-scheme with :has() on the selected option. This only remembers the
// choice between pages and visits.
const key = "chic-theme";

for (const picker of document.querySelectorAll("select[data-theme-picker]")) {
  try {
    const saved = localStorage.getItem(key);
    if (saved && [...picker.options].some((option) => option.value === saved)) {
      picker.value = saved;
    }
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); the picker still works.
  }
  picker.addEventListener("change", () => {
    try {
      localStorage.setItem(key, picker.value);
    } catch {
      // Ignore: the choice applies to this page either way.
    }
  });
}
