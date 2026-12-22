import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { BrowserRouter } from "react-router";
import AuthProvider from "./auth/AuthProvider";
import { listenForInstall } from "./lib/install";
import { CHUNK_RELOAD_KEY, shouldReloadForChunkError } from "./lib/chunkReload";

// before the first render: the browser's install offer arrives early in the page load
listenForInstall();

// a page chunk from an old deploy is gone: reload once for the new build instead of a white screen
window.addEventListener("vite:preloadError", (event) => {
  // offline, a reload would land on the browser's offline page: let the page show its own message
  if (!navigator.onLine) return;
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY)) || null;
    if (!shouldReloadForChunkError(last, Date.now())) return;
    // write first: if storage throws we must not swallow the error or we could reload forever
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    return; // storage unavailable: let the error surface
  }
  event.preventDefault();
  window.location.reload();
});

// Order matters: AuthProvider must be inside BrowserRouter and around App,
// so every route and guard can read both the URL and the session.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
