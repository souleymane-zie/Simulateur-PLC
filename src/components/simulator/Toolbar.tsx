"use client";

import Link from "next/link";
import { EXAMPLES, getExample } from "@/lib/examples";
import { useSimulationVersion, useSimulatorStore } from "@/store/simulatorStore";

export function Toolbar() {
  useSimulationVersion();
  const cpu = useSimulatorStore((s) => s.simulator.cpu);
  const projectName = useSimulatorStore((s) => s.project.name);
  const error = useSimulatorStore((s) => s.error);
  const viewMode = useSimulatorStore((s) => s.viewMode);
  const { run, stop, resetCpu, loadExample, newProject, setViewMode } = useSimulatorStore.getState();
  const running = cpu.mode === "RUN";

  const examples2d = EXAMPLES.filter((e) => !e.project.scene3d);
  const examples3d = EXAMPLES.filter((e) => Boolean(e.project.scene3d));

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

      <div className="ml-auto flex items-center gap-3">
        <div className="inline-flex rounded border border-slate-700 bg-slate-950 p-0.5 text-xs" role="group" aria-label="Mode de vue">
          <button
            type="button"
            onClick={() => setViewMode("2d")}
            className={`rounded px-2.5 py-1 font-medium transition-colors ${
              viewMode === "2d" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            2D Câblage
          </button>
          <button
            type="button"
            onClick={() => setViewMode("3d")}
            className={`rounded px-2.5 py-1 font-medium transition-colors ${
              viewMode === "3d" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            3D Vue
          </button>
        </div>

        <select
          className="rounded border border-slate-600 bg-slate-800 px-2 py-1 text-slate-200"
          value=""
          onChange={(e) => {
            const val = e.target.value;
            if (val === "__new") {
              newProject();
            } else if (val) {
              loadExample(val);
              const ex = getExample(val);
              if (ex?.project.scene3d) setViewMode("3d");
            }
          }}
        >
          <option value="">Charger un exemple…</option>
          <optgroup label="Scènes 3D (partie opérative)">
            {examples3d.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Exemples 2D (câblage)">
            {examples2d.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </optgroup>
          <option value="__new">— Nouveau projet vide —</option>
        </select>
      </div>
      {error && <div className="w-full rounded bg-red-900/60 px-3 py-1 text-xs text-red-200">{error}</div>}
    </header>
  );
}
