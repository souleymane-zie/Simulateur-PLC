"use client";

import { useRef } from "react";
import { ANALOG_FULL_SCALE } from "@/lib/simulation/devices";
import { useSimulationVersion, useSimulatorStore } from "@/store/simulatorStore";

export type CameraPreset = "overview" | "rack" | "plant" | "desk";

export interface Scene3DHudProps {
  preset: CameraPreset;
  onSelectPreset: (preset: CameraPreset) => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  showWires: boolean;
  onToggleWires: () => void;
}

export function Scene3DHud({
  preset,
  onSelectPreset,
  showLabels,
  onToggleLabels,
  showWires,
  onToggleWires,
}: Scene3DHudProps) {
  useSimulationVersion();
  const project = useSimulatorStore((s) => s.project);
  const simulator = useSimulatorStore((s) => s.simulator);
  const { run, resetPlant, triggerPlantAction, setDeviceInput } = useSimulatorStore.getState();

  const pulseTimers = useRef<Record<string, number>>({});
  const plantState = simulator.plant?.getState() ?? null;
  const hasPlant = Boolean(plantState);
  const isStopped = simulator.cpu.mode === "STOP";
  const pots = project.devices.filter((d) => d.kind === "potentiometer");

  const pulseButton = (deviceId: string) => {
    setDeviceInput(deviceId, true);
    if (pulseTimers.current[deviceId]) window.clearTimeout(pulseTimers.current[deviceId]);
    pulseTimers.current[deviceId] = window.setTimeout(() => {
      useSimulatorStore.getState().setDeviceInput(deviceId, false);
    }, 140);
  };

  const presets: [CameraPreset, string][] = hasPlant
    ? [
        ["overview", "Vue globale"],
        ["plant", "Partie opérative"],
        ["rack", "Rack S7-1200"],
        ["desk", "Pupitre"],
      ]
    : [
        ["overview", "Vue globale"],
        ["rack", "Rack S7-1200"],
        ["desk", "Pupitre"],
      ];

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 text-xs">
      {/* Barre supérieure : caméras, alerte STOP, options */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap gap-1 rounded-md border border-slate-700/80 bg-slate-900/85 p-1 backdrop-blur">
          {presets.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPreset(id)}
              className={`rounded px-2 py-1 font-medium transition-colors ${
                preset === id ? "bg-teal-600 text-white" : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {isStopped && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-md border border-amber-500/50 bg-amber-950/85 px-3 py-1.5 text-amber-200 shadow-lg backdrop-blur">
            <span>CPU en STOP</span>
            <button
              type="button"
              onClick={run}
              className="rounded bg-green-600 px-2 py-0.5 font-semibold text-white hover:bg-green-500"
            >
              ▶ Passer en RUN
            </button>
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap gap-1 rounded-md border border-slate-700/80 bg-slate-900/85 p-1 backdrop-blur">
          <button
            type="button"
            onClick={onToggleLabels}
            className={`rounded px-2 py-1 font-medium transition-colors ${
              showLabels ? "bg-slate-700 text-teal-300" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            Étiquettes
          </button>
          <button
            type="button"
            onClick={onToggleWires}
            className={`rounded px-2 py-1 font-medium transition-colors ${
              showWires ? "bg-slate-700 text-teal-300" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            Câbles
          </button>
          {hasPlant && (
            <button
              type="button"
              onClick={resetPlant}
              className="rounded px-2 py-1 font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Réinitialiser l'état de la partie opérative"
            >
              ↺ Réinitialiser scène
            </button>
          )}
        </div>
      </div>

      {/* Barre inférieure : commandes contextuelles scène 3D + télémétrie + notice */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-2">
          {plantState?.kind === "conveyor" && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-md border border-slate-700/80 bg-slate-900/85 px-3 py-2 backdrop-blur">
              <button
                type="button"
                onClick={() => triggerPlantAction("spawnStandard")}
                className="rounded bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-500"
              >
                + Pièce standard
              </button>
              <button
                type="button"
                onClick={() => triggerPlantAction("spawnMetal")}
                className="rounded bg-slate-600 px-2.5 py-1 font-semibold text-white hover:bg-slate-500"
              >
                + Pièce métal
              </button>
              <span className="font-mono text-[11px] text-slate-300">
                Standard : <strong className="text-amber-300">{plantState.standardCount}</strong> · Métal triées :{" "}
                <strong className="text-teal-300">{plantState.divertedCount}</strong>
              </span>
            </div>
          )}

          {plantState?.kind === "tank" && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-md border border-slate-700/80 bg-slate-900/85 px-3 py-2 backdrop-blur">
              <button
                type="button"
                onClick={() => triggerPlantAction("toggleDrain")}
                className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                  plantState.continuousDrain
                    ? "bg-sky-600 text-white hover:bg-sky-500"
                    : "border border-slate-600 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {plantState.continuousDrain ? "Soutirage continu : ACTIF" : "Activer soutirage continu"}
              </button>
              <span className="font-mono text-[11px] text-slate-300">
                Niveau : <strong className="text-sky-300">{Math.round(plantState.level * 100)} %</strong> (IW64 ={" "}
                {plantState.analogValue})
              </span>
            </div>
          )}

          {plantState?.kind === "gate" && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-md border border-slate-700/80 bg-slate-900/85 px-3 py-2 backdrop-blur">
              <button
                type="button"
                onClick={() => setDeviceInput("b3", !(simulator.getDeviceInput("b3") === true))}
                className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                  plantState.obstacle
                    ? "bg-red-600 text-white hover:bg-red-500"
                    : "border border-slate-600 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {plantState.obstacle ? "Retirer obstacle (B3)" : "Simuler obstacle (B3)"}
              </button>
              <span className="font-mono text-[11px] text-slate-300">
                Course : <strong className="text-teal-300">{Math.round(plantState.position * 100)} %</strong>{" "}
                {plantState.openedLimit ? "· OUVERT" : plantState.closedLimit ? "· FERMÉ" : "· EN MANŒUVRE"}
              </span>
            </div>
          )}

          {plantState?.kind === "intersection" && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-md border border-slate-700/80 bg-slate-900/85 px-3 py-2 font-mono text-[11px] backdrop-blur">
              <span>
                Nord-Sud :{" "}
                <strong
                  className={
                    plantState.ns.green
                      ? "text-green-400"
                      : plantState.ns.orange
                        ? "text-amber-400"
                        : plantState.ns.red
                          ? "text-red-400"
                          : "text-slate-500"
                  }
                >
                  {plantState.ns.green ? "VERT" : plantState.ns.orange ? "ORANGE" : plantState.ns.red ? "ROUGE" : "ÉTEINT"}
                </strong>
              </span>
              <span>·</span>
              <span>
                Est-Ouest :{" "}
                <strong
                  className={
                    plantState.ew.green
                      ? "text-green-400"
                      : plantState.ew.orange
                        ? "text-amber-400"
                        : plantState.ew.red
                          ? "text-red-400"
                          : "text-slate-500"
                  }
                >
                  {plantState.ew.green ? "VERT" : plantState.ew.orange ? "ORANGE" : plantState.ew.red ? "ROUGE" : "ÉTEINT"}
                </strong>
              </span>
            </div>
          )}

          {plantState?.kind === "elevator" && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-md border border-slate-700/80 bg-slate-900/85 px-3 py-2 backdrop-blur">
              <span className="text-slate-400">Appels :</span>
              {(
                [
                  ["b1", "RDC"],
                  ["b2", "1er"],
                  ["b3", "2e"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => pulseButton(id)}
                  className="rounded border border-slate-600 bg-slate-800 px-2 py-1 font-semibold text-slate-100 hover:border-teal-400 hover:bg-slate-700"
                >
                  {label}
                </button>
              ))}
              <span className="ml-1 font-mono text-[11px] text-slate-300">
                Étage :{" "}
                <strong className="text-teal-300">
                  {plantState.currentFloor === 1 ? "RDC" : plantState.currentFloor === 2 ? "1er" : "2e"}
                </strong>{" "}
                · Porte : {plantState.doorOpen > 0.15 ? "Ouverte" : "Fermée"}
              </span>
            </div>
          )}

          {pots.length > 0 && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-md border border-slate-700/80 bg-slate-900/85 px-3 py-2 backdrop-blur">
              {pots.map((pot) => {
                const raw = simulator.getDeviceInput(pot.id);
                const val = typeof raw === "number" ? raw : 0;
                return (
                  <label key={pot.id} className="flex items-center gap-2">
                    <span className="text-slate-300">{pot.label}</span>
                    <input
                      type="range"
                      min={0}
                      max={ANALOG_FULL_SCALE}
                      step={1}
                      value={val}
                      onChange={(e) => setDeviceInput(pot.id, Number(e.target.value))}
                      className="w-32 accent-amber-400"
                    />
                    <span className="w-12 text-right font-mono text-amber-300">
                      {Math.round((val / ANALOG_FULL_SCALE) * 100)} %
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-md border border-slate-800/80 bg-slate-900/75 px-2.5 py-1 text-[10px] text-slate-400 backdrop-blur">
          Orbite : clic gauche · Déplacer : clic droit · Zoom : molette · Cliquer sur les commandes 3D
        </div>
      </div>
    </div>
  );
}
