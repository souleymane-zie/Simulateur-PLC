"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { memo } from "react";
import { ANALOG_FULL_SCALE, isInputDevice, type DeviceInstance, type LampColor } from "@/lib/simulation/devices";
import { useSimulationVersion, useSimulatorStore } from "@/store/simulatorStore";

export type DeviceNodeType = Node<{ deviceId: string }, "device">;

const LAMP_COLORS: Record<LampColor, string> = {
  green: "#22c55e",
  red: "#ef4444",
  orange: "#f59e0b",
  blue: "#3b82f6",
  white: "#f8fafc",
};

function DeviceBody({ device }: { device: DeviceInstance }) {
  const simulator = useSimulatorStore((s) => s.simulator);
  const setInput = useSimulatorStore((s) => s.setDeviceInput);
  const input = simulator.getDeviceInput(device.id);
  const output = simulator.deviceOutput(device.id);

  switch (device.kind) {
    case "pushbutton": {
      const pressed = input === true;
      const isNC = device.props?.contact === "NC";
      return (
        <button
          type="button"
          className={`nodrag h-12 w-12 rounded-full border-4 text-[10px] font-bold text-white transition-transform select-none ${
            isNC ? "border-red-900 bg-red-600" : "border-green-900 bg-green-600"
          } ${pressed ? "scale-90 brightness-75" : "shadow-lg"}`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setInput(device.id, true);
          }}
          onPointerUp={() => setInput(device.id, false)}
          onPointerCancel={() => setInput(device.id, false)}
          title={`Contact ${isNC ? "NC" : "NO"} – maintenir appuyé`}
        >
          {isNC ? "NC" : "NO"}
        </button>
      );
    }
    case "switch": {
      const on = input === true;
      return (
        <button
          type="button"
          className={`nodrag relative h-7 w-14 rounded-full transition-colors ${on ? "bg-green-500" : "bg-slate-500"}`}
          onClick={() => setInput(device.id, !on)}
          title="Basculer"
        >
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-8" : "left-1"}`} />
        </button>
      );
    }
    case "potentiometer": {
      const value = typeof input === "number" ? input : 0;
      return (
        <div className="nodrag flex w-36 flex-col items-center gap-1">
          <input
            type="range"
            min={0}
            max={ANALOG_FULL_SCALE}
            step={1}
            value={value}
            onChange={(e) => setInput(device.id, Number(e.target.value))}
            className="w-full accent-amber-400"
          />
          <span className="font-mono text-[11px] text-amber-300">
            {value} ({Math.round((value / ANALOG_FULL_SCALE) * 100)} %)
          </span>
        </div>
      );
    }
    case "lamp": {
      const on = output === true;
      const color = LAMP_COLORS[device.props?.color ?? "green"];
      return (
        <div
          className="h-10 w-10 rounded-full border-4 border-slate-600 transition-all"
          style={{
            background: on ? color : "#1e293b",
            boxShadow: on ? `0 0 18px 4px ${color}` : "none",
          }}
        />
      );
    }
    case "motor": {
      const on = output === true;
      return (
        <div className="flex flex-col items-center gap-1">
          <svg
            viewBox="0 0 40 40"
            className={`h-12 w-12 ${on ? "animate-spin" : ""}`}
            style={{ animationDuration: "0.6s" }}
          >
            <circle cx="20" cy="20" r="18" fill={on ? "#0f766e" : "#334155"} stroke="#94a3b8" strokeWidth="2" />
            {[0, 120, 240].map((a) => (
              <path key={a} d="M20 20 L20 5 A6 6 0 0 1 28 12 Z" fill="#e2e8f0" transform={`rotate(${a} 20 20)`} />
            ))}
            <circle cx="20" cy="20" r="3" fill="#0f172a" />
          </svg>
          <span className={`text-[10px] font-bold ${on ? "text-green-400" : "text-slate-400"}`}>{on ? "EN MARCHE" : "ARRÊT"}</span>
        </div>
      );
    }
    case "gauge": {
      const value = typeof output === "number" ? output : 0;
      const pct = Math.max(0, Math.min(100, (value / ANALOG_FULL_SCALE) * 100));
      return (
        <div className="flex w-36 flex-col gap-1">
          <div className="h-3 overflow-hidden rounded bg-slate-800">
            <div className="h-full bg-amber-400 transition-[width]" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-center font-mono text-[11px] text-amber-300">
            {value} ({Math.round(pct)} %)
          </span>
        </div>
      );
    }
  }
}

function DeviceNodeComponent({ data }: NodeProps<DeviceNodeType>) {
  useSimulationVersion();
  const device = useSimulatorStore((s) => s.project.devices.find((d) => d.id === data.deviceId));
  const address = useSimulatorStore((s) => s.project.wires.find((w) => w.deviceId === data.deviceId)?.address);
  const removeDevice = useSimulatorStore((s) => s.removeDevice);
  if (!device) return null;
  const input = isInputDevice(device.kind);

  return (
    <div className="flex min-w-[120px] flex-col items-center gap-2 rounded-md border border-slate-600 bg-slate-800/90 px-3 py-2 text-slate-100 shadow">
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-[11px] font-semibold">{device.label}</span>
        <button
          type="button"
          onClick={() => removeDevice(device.id)}
          className="nodrag text-[10px] text-slate-400 hover:text-red-300"
          title="Supprimer l'appareil"
        >
          ✕
        </button>
      </div>
      <DeviceBody device={device} />
      <span className="font-mono text-[10px] text-slate-400">{address ?? "non câblé"}</span>
      <Handle
        id="io"
        type={input ? "source" : "target"}
        position={input ? Position.Right : Position.Left}
        className="!h-3 !w-3 !border-slate-500 !bg-amber-300"
      />
    </div>
  );
}

export const DeviceNode = memo(DeviceNodeComponent);
