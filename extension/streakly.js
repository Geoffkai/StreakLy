// Runs on StreakLy only: tells the extension which timer is running. Reads the app's two timer keys, nothing else.
(() => {
  let sent;

  function send() {
    const timer = localStorage.getItem("streakly.timer");
    const pomodoro = localStorage.getItem("streakly.pomodoro");
    const now = `${timer} ${pomodoro}`;
    if (now === sent) return;
    sent = now;
    try {
      const again = () => (sent = undefined);
      chrome.runtime.sendMessage({ type: "session", timer, pomodoro }).then((saved) => saved || again(), again);
    } catch {
      clearInterval(id); // the extension was updated or removed; its new copy takes over
    }
  }

  // the app's own event for a change in this tab, and the browser's for one in another
  window.addEventListener("streakly:session", send);
  window.addEventListener("storage", send);
  // logging out clears the timers without an event, and the tab may close right after
  window.addEventListener("pagehide", send);
  const id = setInterval(send, 5000);
  send();
})();
