const stylesheets = {
  css: new URL(document.getElementById("active-stylesheet").href),
  scss: new URL("npm:@chic-css/scss/dist/styles.css", import.meta.url),
  less: new URL("npm:@chic-css/less/dist/styles.css", import.meta.url),
  stylus: new URL("npm:@chic-css/stylus/dist/styles.css", import.meta.url),
};

const selector = document.getElementById("stylesheet-choice");
const configPath = document.getElementById("config-path");
const status = document.getElementById("stylesheet-status");
let activeSheet = document.getElementById("active-stylesheet");
let activeValue = "css";
let pending;

selector.value = activeValue;
selector.addEventListener("change", () => {
  const requested = selector.value;
  const option = selector.selectedOptions[0];
  selector.value = activeValue;
  pending?.cancel();
  if (requested === activeValue) {
    status.textContent = `${option.textContent} is active.`;
    return;
  }

  const next = document.createElement("link");
  next.rel = "stylesheet";
  // Fetch and parse without applying it alongside the current stylesheet.
  next.media = "not all";
  next.href = stylesheets[requested].href;
  status.textContent = `Loading ${option.textContent}; the current stylesheet remains active.`;

  const cleanup = () => {
    clearTimeout(timeout);
    next.onload = null;
    next.onerror = null;
  };
  const fail = () => {
    if (pending?.sheet !== next) return;
    cleanup();
    next.remove();
    pending = undefined;
    status.textContent = `Could not load ${option.textContent}. ${selector.selectedOptions[0].textContent} is still active. Try again after checking the build or connection.`;
  };
  const timeout = setTimeout(fail, 15000);
  pending = {
    sheet: next,
    cancel() {
      cleanup();
      next.remove();
      pending = undefined;
    },
  };
  next.onerror = fail;
  next.onload = () => {
    if (pending?.sheet !== next) return;
    if (!next.sheet) {
      fail();
      return;
    }
    cleanup();
    activeSheet.remove();
    next.media = "all";
    next.id = "active-stylesheet";
    activeSheet = next;
    activeValue = requested;
    pending = undefined;
    selector.value = activeValue;
    configPath.textContent = option.dataset.config;
    status.textContent = `${option.textContent} is active.`;
  };
  document.head.append(next);
});
selector.disabled = false;
