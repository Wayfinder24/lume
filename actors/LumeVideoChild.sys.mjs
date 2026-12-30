// Whether this page (or frame) shows a video on screen, for the compact
// sidebar to go solid over it (16-compact-mode.css). Its see-through glass
// has Firefox draw the page itself on macOS, and a video drawn that way comes
// out duller than macOS shows it, playing or paused (#564).

export class LumeVideoChild extends JSWindowActorChild {
  #videos = new Set();
  #onScreen = new WeakSet();
  #observer = null;
  #showing = false;

  handleEvent(event) {
    if (event.type === "pagehide") {
      this.#observer?.disconnect();
      this.#videos.clear();
      this.#onScreen = new WeakSet();
      this.#report();
      return;
    }
    // Back or forward to a page Firefox kept: its videos are already loaded, so none
    // of the media events come again
    if (event.type === "pageshow") {
      for (const video of this.contentWindow?.document.querySelectorAll("video") ?? []) {
        this.#add(video);
      }
    } else if (event.target?.localName === "video") {
      this.#add(event.target);
    } else {
      return;
    }
    this.#report();
  }

  // (asked by the window after the tab has moved to another one)
  receiveMessage(message) {
    if (message.name === "LumeVideo:Report") {
      // Force reply even when false so the parent rebinds to the new browser and clears old state
      this.#report(true);
    }
  }

  #add(video) {
    if (!this.#videos.has(video)) {
      this.#videos.add(video);
      this.#watch(video);
    }
  }

  // (on screen as the page scrolls, or as a site hides it)
  #watch(video) {
    const win = this.contentWindow;
    if (!win) {
      return;
    }
    this.#observer ??= new win.IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          this.#onScreen.add(entry.target);
        } else {
          this.#onScreen.delete(entry.target);
        }
      }
      this.#report();
    });
    this.#observer.observe(video);
  }

  #report(force = false) {
    let showing = false;
    for (const video of this.#videos) {
      if (!video.isConnected) {
        this.#observer?.unobserve(video);
        this.#videos.delete(video);
      } else if (this.#onScreen.has(video) && video.readyState >= 2 && video.videoWidth > 0) {
        showing = true;
      }
    }
    if (!force && showing === this.#showing) {
      return;
    }
    this.#showing = showing;
    try {
      this.sendAsyncMessage("LumeVideo:Showing", { showing });
    } catch (err) {
    }
  }

  didDestroy() {
    this.#observer?.disconnect();
  }
}
