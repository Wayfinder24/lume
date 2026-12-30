// Lume: spots Firefox's PDF viewer and gives it Dia's look (LumePdf.sys.mjs,
// lume-pdf.css). Registered by lume.uc.js with a query string that changes
// every session, so Firefox never runs a cached copy of an older version.

export class LumePdfChild extends JSWindowActorChild {
  handleEvent(event) {
    if (event.type !== "DOMContentLoaded") {
      return;
    }
    const doc = this.document;
    const win = this.contentWindow;
    if (!doc || !win) {
      return;
    }
    // Firefox's own viewer: its page runs from resource://pdf.js, which a
    // website's copy of PDF.js can't.
    let isViewer = false;
    try {
      isViewer =
        !!doc.getElementById("outerContainer") &&
        !!doc.getElementById("toolbarViewer") &&
        ((doc.nodePrincipal?.spec || "").startsWith("resource://pdf.js") ||
          !!doc.querySelector('script[src^="resource://pdf.js/"]'));
    } catch (err) {
      isViewer = false;
    }
    if (!isViewer) {
      return;
    }
    console.info("[Lume] PDF view: found Firefox's PDF viewer");
    try {
      if (!Services.prefs.getBoolPref("lume.pdf.dia-style", true)) {
        console.info("[Lume] PDF view: switched off in Lume's settings");
        return;
      }
    } catch (err) {
      // no pref yet: on by default
    }
    try {
      const url = "chrome://sine/content/lume/actors/LumePdf.sys.mjs" + new URL(import.meta.url).search;
      ChromeUtils.importESModule(url).diaPdf(win);
      console.info("[Lume] PDF view: applied");
    } catch (err) {
      console.error("[Lume] PDF view:", err);
    }
  }
}
