"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { setIndiaTimezone } from "../src/lib/timezone";

const App = dynamic(() => import("../src/App"), { ssr: false });

export default function AppShell() {
  useEffect(() => {
    setIndiaTimezone();

    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js")
          .then((registration) => {
            console.log("Service Worker registered:", registration.scope);
          })
          .catch((error) => {
            console.error("Service Worker registration failed:", error);
          });
      });
    }
  }, []);

  return <App />;
}
