"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { memo } from "react";
import { getModuleDefinition } from "@/lib/hardware/catalog";
import { moduleTerminals, type Terminal } from "@/lib/hardware/addressing";
import { useSimulationVersion, useSimulatorStore } from "@/store/simulatorStore";

export type ModuleNodeType = Node<{ moduleId: string }, "module">;

const ROW = 22;

function TerminalRow({ terminal, side }: { terminal: Terminal; side: "left" | "right" }) {
  const memory = useSimulatorStore((s) => s.simulator.cpu.memory);
  const isBit = terminal.kind === "DI" || terminal.kind === "DQ";
  const on = isBit && memory.getBit(terminal.address);
  const value = isBit ? null : memory.getWord(terminal.address);
  const isInput = terminal.kind === "DI" || terminal.kind === "AI";

  return (
    <div
      className={`relative flex items-center gap-1.5 px-2 font-mono text-[11px] ${side === "right" ? "flex-row-reverse" : ""}`}
      style={{ height: ROW }}
      title={terminal.address}
    >
      <Handle
        id={terminal.address}
        type={isInput ? "target" : "source"}
        position={side === "left" ? Position.Left : Position.Right}
        className="!h-2.5 !w-2.5 !border-slate-500 !bg-slate-200"
      />
      {isBit ? (
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full border ${
            on ? "border-green-300 bg-green-400 shadow-[0_0_6px_#4ade80]" : "border-slate-600 bg-slate-800"
          }`}
        />
      ) : (
        <span className="rounded bg-slate-900 px-1 text-[10px] text-amber-300">{value}</span>
      )}
      <span className="text-slate-200">{terminal.address}</span>
    </div>
  );
}

function ModuleNodeComponent({ data }: NodeProps<ModuleNodeType>) {
  useSimulationVersion();
  const mod = useSimulatorStore((s) => s.project.modules.find((m) => m.id === data.moduleId));
  const cpu = useSimulatorStore((s) => s.simulator.cpu);
  const removeModule = useSimulatorStore((s) => s.removeModule);
  if (!mod) return null;

  const def = getModuleDefinition(mod.catalogId);
  const terminals = moduleTerminals(mod);
  const inputs = terminals.filter((t) => t.kind === "DI" || t.kind === "AI");
  const outputs = terminals.filter((t) => t.kind === "DQ" || t.kind === "AQ");
  const isCpu = def.family === "cpu";

  return (
    <div className="w-[220px] rounded-md border border-slate-500 bg-slate-700 text-slate-100 shadow-lg">
      <div className="flex items-start justify-between gap-2 rounded-t-md bg-teal-800 px-2 py-1.5">
        <div>
          <div className="text-xs font-bold">{def.name}</div>
          <div className="font-mono text-[10px] text-teal-200">{def.orderNumber} · slot {mod.slot}</div>
        </div>
        {isCpu ? (
          <div className="flex flex-col items-end gap-0.5 text-[9px] font-bold">
            <span className={cpu.mode === "RUN" ? "text-green-400" : "text-slate-400"}>● RUN</span>
            <span className={cpu.mode === "STOP" ? "text-amber-400" : "text-slate-400"}>● STOP</span>
            <span className={cpu.lastError ? "text-red-500" : "text-slate-400"}>● ERROR</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => removeModule(mod.id)}
            className="nodrag text-xs text-teal-200 hover:text-red-300"
            title="Retirer le module"
          >
            ✕
          </button>
        )}
      </div>
      <div className="flex justify-between py-1">
        <div>{inputs.map((t) => <TerminalRow key={t.address} terminal={t} side="left" />)}</div>
        <div>{outputs.map((t) => <TerminalRow key={t.address} terminal={t} side="right" />)}</div>
      </div>
      {terminals.length === 0 && <div className="px-2 pb-2 text-[11px] text-slate-400">Aucune voie</div>}
    </div>
  );
}

export const ModuleNode = memo(ModuleNodeComponent);
