export class LumeParent extends JSWindowActorParent {
  receiveMessage(message) {
    const browser = this.browsingContext?.top?.embedderElement;
    // (the browser's window: ownerGlobal isn't there for this module in Firefox 159, so nothing
    // the page reported reached the window)
    const win = browser?.ownerGlobal || browser?.ownerDocument?.defaultView;
    if (message.name === "Lume:Scrolled") {
      win?.lumeOnPageScroll?.(browser, message.data);
    } else if (message.name === "Lume:Painted") {
      win?.lumeOnPagePainted?.(browser);
    } else if (message.name === "Lume:OpenLink") {
      win?.lumeOpenLink?.(browser, message.data);
    }
  }
}
