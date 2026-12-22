"use client";
import { useEffect } from "react";
/** Cuenta la lectura tras 5 segundos con la pestaña visible. */
export function ViewPing({ id }: { id: string }) {
  useEffect(() => {
    let left = 5;
    const t = setInterval(() => {
      if (document.hidden || --left > 0) return;
      clearInterval(t);
      navigator.sendBeacon("/api/vistas", new Blob([JSON.stringify({ id })], { type: "application/json" }));
    }, 1000);
    return () => clearInterval(t);
  }, [id]);
  return null;
}
