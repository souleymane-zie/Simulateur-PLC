"use client";

import { MODULE_CATALOG } from "@/lib/hardware/catalog";
import { DEVICE_CATALOG } from "@/lib/simulation/devices";
import { useSimulatorStore } from "@/store/simulatorStore";

/** Catalogue matériel : ajout de modules S7-1200 et d'appareils de terrain. */
export function Palette() {
  const addModule = useSimulatorStore((s) => s.addModule);
  const addDevice = useSimulatorStore((s) => s.addDevice);

  return (
    <div className="flex flex-col gap-4 p-3 text-xs">
      <section>
        <h3 className="mb-2 font-semibold tracking-wide text-slate-400 uppercase">S7-1200</h3>
        <ul className="flex flex-col gap-1">
          {MODULE_CATALOG.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => addModule(m.id)}
                className="w-full rounded border border-slate-700 px-2 py-1.5 text-left hover:border-teal-500 hover:bg-slate-800"
                title={m.family === "cpu" ? "Remplace le CPU actuel" : "Ajoute le module au prochain emplacement libre"}
              >
                <div className="font-medium text-slate-100">{m.name}</div>
                <div className="text-[10px] text-slate-400">{m.description}</div>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-2 font-semibold tracking-wide text-slate-400 uppercase">Appareils de terrain</h3>
        <ul className="flex flex-col gap-1">
          {DEVICE_CATALOG.map((d) => (
            <li key={d.kind}>
              <button
                type="button"
                onClick={() => addDevice(d.kind)}
                className="w-full rounded border border-slate-700 px-2 py-1.5 text-left hover:border-amber-500 hover:bg-slate-800"
              >
                <div className="font-medium text-slate-100">
                  {d.name} <span className="font-mono text-[10px] text-slate-400">({d.terminal})</span>
                </div>
                <div className="text-[10px] text-slate-400">{d.description}</div>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-[10px] leading-relaxed text-slate-500">
        Câblage : tirer un fil depuis la borne jaune d&apos;un appareil vers une borne du module. Double-clic sur un fil
        pour le supprimer.
      </p>
    </div>
  );
}
