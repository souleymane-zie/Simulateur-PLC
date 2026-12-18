"use client";

import Link from "next/link";
import { EXAMPLES } from "@/lib/examples";
import { useSimulationVersion, useSimulatorStore } from "@/store/simulatorStore";

export function Toolbar() {
  useSimulationVersion();
  const cpu = useSimulatorStore((s) => s.simulator.cpu);
  const projectName = useSimulatorStore((s) => s.project.name);
  const error = useSimulatorStore((s) => s.error);
  const { run, stop, resetCpu, loadExample, newProject } = useSimulatorStore.getState();
  const running = cpu.mode === "RUN";

  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2 text-sm">
      <Link href="/" className="font-bold text-teal-400">
        Simulateur PLC
      </Link>
      <span className="text-slate-500">/</span>
      <span className="text-slate-200">{projectName}</span>

      <div className="ml-4 flex items-center gap-2">
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="rounded bg-green-600 px-3 py-1 font-semibold text-white hover:bg-green-500 disabled:opacity-40"
        >
          ▶ RUN
        </button>
        <button
          type="button"
          onClick={stop}
          disabled={!running}
          className="rounded bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-500 disabled:opacity-40"
        >
          ■ STOP
        </button>
        <button type="button" onClick={resetCpu} className="rounded border border-slate-600 px-3 py-1 text-slate-200 hover:bg-slate-800">
          ↺ Reset CPU
        </button>
        <span className={`ml-2 font-mono text-xs ${running ? "text-green-400" : "text-amber-400"}`}>{cpu.mode}</span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <select
          className="rounded border border-slate-600 bg-slate-800 px-2 py-1 text-slate-200"
          value=""
          onChange={(e) => {
            if (e.target.value === "__new") newProject();
            else if (e.target.value) loadExample(e.target.value);
          }}
        >
          <option value="">Charger un exemple…</option>
          {EXAMPLES.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
          <option value="__new">— Nouveau projet vide —</option>
        </select>
      </div>
      {error && <div className="w-full rounded bg-red-900/60 px-3 py-1 text-xs text-red-200">{error}</div>}
    </header>
  );
}
