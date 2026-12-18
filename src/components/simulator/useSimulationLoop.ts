"use client";

import { useEffect } from "react";
import { useSimulatorStore } from "@/store/simulatorStore";

/** Période de la boucle de simulation (≈ temps de cycle simulé). */
export const SCAN_PERIOD_MS = 20;

/** Fait tourner la simulation tant que le composant est monté. */
export function useSimulationLoop(): void {
  const tick = useSimulatorStore((s) => s.tick);
  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      // Le temps réel écoulé est utilisé pour que les tempos restent justes si l'onglet ralentit.
      tick(Math.min(now - last, 250));
      last = now;
    }, SCAN_PERIOD_MS);
    return () => window.clearInterval(id);
  }, [tick]);
}
