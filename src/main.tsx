import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { setIndiaTimezone } from "./lib/timezone";
// Set India timezone as default
setIndiaTimezone();

// Register service worker for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('Service Worker registered:', registration.scope);
      })
      .catch((error) => {
        console.error('Service Worker registration failed:', error);
      });
  });
}

createRoot(document.getElementById("root")!).render(<App />);
