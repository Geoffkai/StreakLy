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
  const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY)) || null;
  if (!shouldReloadForChunkError(last, Date.now())) return;
  event.preventDefault();
  sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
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
