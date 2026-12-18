"use client";

import type { ReactNode } from "react";
import type { LogicNode, OutputNode } from "@/lib/plc/program";
import type { PlcCpu } from "@/lib/plc/cpu";
import { useSimulationVersion, useSimulatorStore } from "@/store/simulatorStore";

/**
 * Visualisation LADDER (lecture seule) avec état en ligne : les éléments passants sont en vert.
 * L'éditeur LADDER viendra remplacer/compléter ce composant (voir docs/ROADMAP.md).
 */

function Element({ symbol, label, active }: { symbol: string; label: string; active: boolean }) {
  return (
    <div className="flex flex-col items-center px-1">
      <span className="font-mono text-[10px] text-slate-300">{label}</span>
      <span className={`font-mono text-sm font-bold ${active ? "text-green-400" : "text-slate-400"}`}>{symbol}</span>
    </div>
  );
}

function renderLogic(node: LogicNode, cpu: PlcCpu, key: string): ReactNode {
  switch (node.type) {
    case "NO":
      return <Element key={key} symbol="—| |—" label={node.operand} active={cpu.readBool(node.operand)} />;
    case "NC":
      return <Element key={key} symbol="—|/|—" label={node.operand} active={!cpu.readBool(node.operand)} />;
    case "compare": {
      const read = (v: string | number) => (typeof v === "number" ? v : cpu.memory.getWord(v));
      const a = read(node.left);
      const b = read(node.right);
      const ok = { "==": a === b, "<>": a !== b, ">": a > b, ">=": a >= b, "<": a < b, "<=": a <= b }[node.op];
      return <Element key={key} symbol={`[${node.op}]`} label={`${node.left} ${node.op} ${node.right}`} active={ok} />;
    }
    case "series":
      if (node.items.length === 0) return <span key={key} className="font-mono text-slate-500">———</span>;
      return (
        <div key={key} className="flex items-center">
          {node.items.map((n, i) => renderLogic(n, cpu, `${key}.${i}`))}
        </div>
      );
    case "parallel":
      return (
        <div key={key} className="flex flex-col border-x-2 border-slate-500 px-1">
          {node.branches.map((n, i) => (
            <div key={i} className="flex items-center">
              {renderLogic(n, cpu, `${key}.${i}`)}
            </div>
          ))}
        </div>
      );
  }
}

function describeOutput(out: OutputNode, cpu: PlcCpu): { symbol: string; label: string; active: boolean } {
  switch (out.type) {
    case "coil":
      return { symbol: "—( )", label: out.operand, active: cpu.readBool(out.operand) };
    case "coilNot":
      return { symbol: "—(/)", label: out.operand, active: cpu.readBool(out.operand) };
    case "set":
      return { symbol: "—(S)", label: out.operand, active: cpu.readBool(out.operand) };
    case "reset":
      return { symbol: "—(R)", label: out.operand, active: !cpu.readBool(out.operand) };
    case "TON":
    case "TOF": {
      const t = cpu.timers.get(out.timer.toUpperCase());
      return {
        symbol: `[${out.type}]`,
        label: `${out.timer} ${((t?.elapsedMs ?? 0) / 1000).toFixed(1)}/${(out.presetMs / 1000).toFixed(1)} s`,
        active: t?.q ?? false,
      };
    }
    case "CTU": {
      const c = cpu.counters.get(out.counter.toUpperCase());
      return { symbol: "[CTU]", label: `${out.counter} ${c?.value ?? 0}/${out.preset}`, active: c?.q ?? false };
    }
    case "resetCounter":
      return { symbol: "[RC]", label: out.counter, active: false };
    case "move":
      return { symbol: "[MOVE]", label: `${out.source} → ${out.destination}`, active: false };
  }
}

export function LadderView() {
  useSimulationVersion();
  const program = useSimulatorStore((s) => s.project.program);
  const cpu = useSimulatorStore((s) => s.simulator.cpu);

  if (program.rungs.length === 0) {
    return <p className="p-3 text-sm text-slate-400">Programme vide. Chargez un exemple pour commencer.</p>;
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      <h3 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{program.name}</h3>
      {program.rungs.map((rung, i) => (
        <div key={rung.id} className="rounded border border-slate-700 bg-slate-900/60 p-2">
          <div className="mb-1 text-[11px] text-slate-400">
            Réseau {i + 1}
            {rung.comment ? ` — ${rung.comment}` : ""}
          </div>
          <div className="flex items-center overflow-x-auto border-l-4 border-slate-400 pl-1">
            {renderLogic(rung.condition, cpu, rung.id)}
            <div className="flex-1 border-t border-dashed border-slate-600" />
            <div className="flex flex-col">
              {rung.outputs.map((o, j) => (
                <Element key={j} {...describeOutput(o, cpu)} />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
