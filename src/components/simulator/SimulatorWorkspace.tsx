"use client";

import { ReactFlowProvider } from "@xyflow/react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { getExample } from "@/lib/examples";
import { useSimulatorStore, type ViewMode } from "@/store/simulatorStore";
import { LadderView } from "./LadderView";
import { Palette } from "./Palette";
import { Toolbar } from "./Toolbar";
import { WatchTable } from "./WatchTable";
import { WiringCanvas } from "./WiringCanvas";
import { useSimulationLoop } from "./useSimulationLoop";

const Scene3DView = dynamic(() => import("@/components/simulator3d/Scene3DView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-slate-950 text-sm text-slate-400">
      Chargement de la scène 3D…
    </div>
  ),
});

type Tab = "program" | "watch";

export function SimulatorWorkspace({ exampleId, initialView }: { exampleId?: string; initialView?: ViewMode }) {
  const loadExample = useSimulatorStore((s) => s.loadExample);
  const viewMode = useSimulatorStore((s) => s.viewMode);
  const setViewMode = useSimulatorStore((s) => s.setViewMode);
  const [tab, setTab] = useState<Tab>("program");

  useEffect(() => {
    if (exampleId) {
      loadExample(exampleId);
      const ex = getExample(exampleId);
      if (initialView) setViewMode(initialView);
      else setViewMode(ex?.project.scene3d ? "3d" : "2d");
    } else if (initialView) {
      setViewMode(initialView);
    }
  }, [exampleId, initialView, loadExample, setViewMode]);

  useSimulationLoop();

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <aside className="w-60 shrink-0 overflow-y-auto border-r border-slate-800 bg-slate-900">
          <Palette />
        </aside>
        <main className="relative min-w-0 flex-1">
          {viewMode === "2d" ? (
            <ReactFlowProvider>
              <WiringCanvas />
            </ReactFlowProvider>
          ) : (
            <Scene3DView />
          )}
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
