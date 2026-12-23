import { unlockVideosOnTap } from "./editor/iosUnlock";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import { CrashScreen, ErrorBoundary } from "./app/ErrorBoundary";

const root = document.getElementById("root");
if (!root) throw new Error("#root not found");

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary fallback={(error, reset) => <CrashScreen error={error} onReset={reset} />}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

// No page zoom: iOS ignores `user-scalable=no`, so cancel its pinch gesture too. The timeline's own pinch still
// works (it reads touch events).
document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
unlockVideosOnTap();
