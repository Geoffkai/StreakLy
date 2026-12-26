// Runs on the sites the student listed. Asks the extension whether to pause, and covers the page if so.
(() => {
  // a site taken off the list and added again while its page is open: the first copy is still at work
  if (typeof globalThis.streaklyFocusRuns === "function" && globalThis.streaklyFocusRuns()) return;
  let stopped = false;
  globalThis.streaklyFocusRuns = () => !stopped && Boolean(chrome.runtime?.id);

  const CHECK_MS = 5000;
  const STYLE = `
    :host { all: initial !important; }
    dialog {
      box-sizing: border-box; width: 100vw; max-width: none; height: 100dvh; max-height: none; margin: 0; border: 0;
      padding: 24px 16px; overflow-y: auto; overscroll-behavior: contain; display: grid; place-items: center;
      background: #16142a; color: #f4f1ea; font: 500 16px/1.5 system-ui, sans-serif; text-align: center;
    }
    dialog:focus { outline: none; }
    dialog::backdrop { background: #16142a; }
    div { width: 100%; max-width: 400px; }
    h1 { margin: 0; font-size: 28px; line-height: 1.2; font-weight: 750; letter-spacing: -0.02em; overflow-wrap: anywhere; }
    p { margin: 12px 0 0; color: #a9a3c0; overflow-wrap: anywhere; }
    button {
      box-sizing: border-box; width: 100%; min-height: 52px; margin-top: 12px; padding: 8px 16px; cursor: pointer;
      border: 1px solid #3a3556; border-radius: 16px; background: #24203d; color: #f4f1ea; font: inherit; font-weight: 700;
    }
    button:hover { background: #3a3556; }
    button.main { margin-top: 28px; border-color: #ff8a4c; background: #ff8a4c; color: #16142a; }
    button.main:hover { background: #ff9e6a; }
    button:focus-visible { outline: 3px solid #f4f1ea; outline-offset: 3px; }
    small { display: block; margin-top: 10px; color: #a9a3c0; font-size: 14px; }`;

  let cover = null; // the element holding the pause, while it shows
  let dialog = null;
  let shown = ""; // what the pause says, so the same answer doesn't redraw it and move focus
  let asked = 0;

  async function ask(type) {
    const mine = ++asked;
    let answer = null;
    try {
      answer = await chrome.runtime.sendMessage({ type, visible: !document.hidden });
    } catch {
      // the extension was updated, turned off or removed: never leave a page covered
      if (!chrome.runtime?.id) stop();
    }
    if (mine !== asked) return; // a newer question is on its way
    if (type === "back") return;
    if (answer?.pause) {
      show(answer);
      quiet(document);
    } else hide();
  }

  function element(name, text, parent) {
    const el = document.createElement(name);
    el.textContent = text;
    parent.append(el);
    return el;
  }

  function button(text, type, parent) {
    const el = element("button", text, parent);
    el.type = "button";
    el.addEventListener("click", (e) => e.isTrusted && ask(type)); // the student, not the site's code
    return el;
  }

  function show({ pause, site, kind, limit }) {
    const wanted = JSON.stringify([pause, site, kind, limit]);
    if (cover?.isConnected && onTop() && shown === wanted) return;
    hide();
    shown = wanted;
    // a plain div: the site could register an element of our own name and open the closed root through it
    cover = document.createElement("div");
    const root = cover.attachShadow({ mode: "closed" });
    // a sheet, not a <style>: the site's own security rules can block that
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(STYLE);
    root.adoptedStyleSheets = [sheet];

    dialog = document.createElement("dialog");
    dialog.lang = "en";
    dialog.tabIndex = -1;
    dialog.setAttribute("aria-labelledby", "title");
    dialog.setAttribute("aria-describedby", "why");
    const box = document.createElement("div");
    dialog.append(box);
    const studying = pause === "studying";
    const title = studying
      ? "You're in a study session."
      : `That's your ${limit} ${limit === 1 ? "minute" : "minutes"} for today.`;
    element("h1", title, box).id = "title";
    element("p", studying ? `${site} is on your list of distracting sites.` : `You set this limit for ${site} and the other sites on your list.`, box).id = "why";
    button(studying ? "Back to studying" : "Leave this site", "back", box).className = "main";
    if (studying) {
      button("This is for studying", "allow", box).setAttribute("aria-describedby", "note");
      const lasts = kind === "pomodoro" ? "this topic's Pomodoro sessions today" : "the rest of this session";
      element("small", `Opens ${site} for ${lasts}.`, box).id = "note";
    } else {
      button("5 more minutes", "more", box);
    }
    // Escape closes a dialog, a second one even when refused
    dialog.addEventListener("cancel", (e) => e.preventDefault());
    const mine = dialog;
    dialog.addEventListener("close", () => {
      if (dialog === mine && mine.isConnected) open(mine);
    });
    root.append(dialog);
    document.documentElement.append(cover);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    open(dialog);
  }

  function open(el) {
    el.showModal(); // the page behind can't be focused or clicked
    el.focus(); // not the first button: someone mid-sentence would press it with their next space
    el.scrollTop = 0; // showModal goes to that button first, past the title in a small window
  }

  // the site can open a dialog of its own over the pause
  function onTop() {
    const top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return !top || top === cover;
  }

  // players inside a component are out of reach of querySelector and of the play listener below
  function quiet(root) {
    for (const el of root.querySelectorAll("*")) {
      if (el instanceof HTMLMediaElement) el.pause();
      const inside = el instanceof HTMLElement && chrome.dom.openOrClosedShadowRoot(el);
      if (inside) quiet(inside);
    }
  }

  function hide() {
    const old = dialog;
    dialog = null;
    old?.close(); // puts focus back where it was
    cover?.remove();
    cover = null;
  }

  // the site's own shortcuts must not run behind the pause. The buttons still work: only the page's listeners are skipped
  function keepKeys(e) {
    if (cover) e.stopImmediatePropagation();
  }
  function keepQuiet(e) {
    if (cover) e.target.pause();
  }
  function check() {
    if (!document.hidden) ask("check");
  }

  const KEYS = ["keydown", "keypress", "keyup"];
  function stop() {
    stopped = true;
    clearInterval(id);
    KEYS.forEach((name) => window.removeEventListener(name, keepKeys, true));
    document.removeEventListener("play", keepQuiet, true);
    document.removeEventListener("visibilitychange", check);
    hide();
  }

  if (!(document.documentElement instanceof HTMLElement)) return; // an XML or image-only document
  KEYS.forEach((name) => window.addEventListener(name, keepKeys, true));
  document.addEventListener("play", keepQuiet, true); // autoplay, also while the page still loads
  document.addEventListener("visibilitychange", check);
  const id = setInterval(check, CHECK_MS);
  check();
})();
