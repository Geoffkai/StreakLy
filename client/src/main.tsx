import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { BrowserRouter } from "react-router";
import AuthProvider from "./auth/AuthProvider";
import { listenForInstall } from "./lib/install";

// before the first render: the browser's install offer arrives early in the page load
listenForInstall();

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
