"use client";

import { useEffect } from "react";

// Makes the app installable. Browsers only allow this over HTTPS or on localhost.
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
