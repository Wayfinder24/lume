// Lume: built from src/js by scripts/build.sh. Edit the parts in src/js, not this file.
(() => {
  // the script is running: takes away the stylesheet's card saying it isn't (30-script-notice)
  document.documentElement?.setAttribute("lume-js", "");
  if (window.__lumeLoaded) {
    return;
  }

