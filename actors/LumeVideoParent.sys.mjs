// Marks a tab's browser lume-video while any of its frames shows a video
// (LumeVideoChild.sys.mjs)

const showingFrames = new WeakMap();

export class LumeVideoParent extends JSWindowActorParent {
  #browser = null;

  receiveMessage(message) {
    if (message.name === "LumeVideo:Showing") {
      // looked up each time: a tab moved to another window has a new browser
      const browser = this.browsingContext?.top?.embedderElement;
      if (browser && browser !== this.#browser) {
        this.#mark(false);
        this.#browser = browser;
      }
      this.#mark(message.data?.showing);
    }
  }

  didDestroy() {
    this.#mark(false);
  }

  #mark(showing) {
    const browser = this.#browser;
    if (!browser) {
      return;
    }
    let frames = showingFrames.get(browser);
    if (!frames) {
      frames = new Set();
      showingFrames.set(browser, frames);
    }
    if (showing) {
      frames.add(this);
    } else {
      frames.delete(this);
    }
    browser.toggleAttribute("lume-video", frames.size > 0);
  }
}
