"use client";

import { ReactFlowProvider } from "@xyflow/react";
import { useEffect, useState } from "react";
import { useSimulatorStore } from "@/store/simulatorStore";
import { LadderView } from "./LadderView";
import { Palette } from "./Palette";
import { Toolbar } from "./Toolbar";
import { WatchTable } from "./WatchTable";
import { WiringCanvas } from "./WiringCanvas";
import { useSimulationLoop } from "./useSimulationLoop";

type Tab = "program" | "watch";

export function SimulatorWorkspace({ exampleId }: { exampleId?: string }) {
  const loadExample = useSimulatorStore((s) => s.loadExample);
  const [tab, setTab] = useState<Tab>("program");

  useEffect(() => {
    if (exampleId) loadExample(exampleId);
  }, [exampleId, loadExample]);

  useSimulationLoop();

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <aside className="w-60 shrink-0 overflow-y-auto border-r border-slate-800 bg-slate-900">
          <Palette />
        </aside>
        <main className="min-w-0 flex-1">
          <ReactFlowProvider>
            <WiringCanvas />
          </ReactFlowProvider>
        </main>
        <aside className="flex w-[380px] shrink-0 flex-col border-l border-slate-800 bg-slate-900">
          <nav className="flex border-b border-slate-800 text-sm">
            {(
              [
                ["program", "Programme LADDER"],
                ["watch", "Variables"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex-1 px-3 py-2 ${tab === id ? "border-b-2 border-teal-400 text-teal-300" : "text-slate-400 hover:text-slate-200"}`}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto">{tab === "program" ? <LadderView /> : <WatchTable />}</div>
        </aside>
      </div>
    </div>
  );
}
