"use client";

import { isBitAddress } from "@/lib/plc/address";
import { useSimulationVersion, useSimulatorStore } from "@/store/simulatorStore";

/** Table de visualisation des variables (équivalent simplifié d'une table de visualisation TIA). */
export function WatchTable() {
  useSimulationVersion();
  const project = useSimulatorStore((s) => s.project);
  const simulator = useSimulatorStore((s) => s.simulator);
  const cpu = simulator.cpu;

  const wiredAddresses = new Set(project.wires.map((w) => w.address));
  const wireRows = project.wires.map((w) => ({
    key: w.id,
    address: w.address,
    label: project.devices.find((d) => d.id === w.deviceId)?.label ?? "",
    isPlantSensor: false,
  }));
  const sensorRows = (simulator.plant?.sensors ?? [])
    .filter((s) => !wiredAddresses.has(s.address))
    .map((s) => ({
      key: `plant-${s.address}`,
      address: s.address,
      label: s.label,
      isPlantSensor: true,
    }));

  const rows = [...wireRows, ...sensorRows].sort((a, b) =>
    a.address.localeCompare(b.address, undefined, { numeric: true }),
  );

  return (
    <div className="flex flex-col gap-4 p-3 text-xs">
      <table className="w-full">
        <thead className="text-left text-slate-400">
          <tr>
            <th className="py-1">Adresse</th>
            <th>Appareil / Capteur</th>
            <th className="text-right">Valeur</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {rows.map((row) => {
            const bit = isBitAddress(row.address);
            const value = bit ? cpu.memory.getBit(row.address) : cpu.memory.getWord(row.address);
            return (
              <tr key={row.key} className="border-t border-slate-800">
                <td className="py-1">{row.address}</td>
                <td className={`font-sans ${row.isPlantSensor ? "text-teal-300/90 italic" : "text-slate-300"}`}>
                  {row.label}
                </td>
                <td className={`text-right ${value === true ? "text-green-400" : "text-slate-300"}`}>
                  {bit ? (value ? "TRUE" : "FALSE") : value}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {(cpu.timers.size > 0 || cpu.counters.size > 0) && (
        <table className="w-full">
          <thead className="text-left text-slate-400">
            <tr>
              <th className="py-1">Instance</th>
              <th>Courant / Preset</th>
              <th className="text-right">Q</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {[...cpu.timers].map(([name, t]) => (
              <tr key={name} className="border-t border-slate-800">
                <td className="py-1">{name}</td>
                <td>
                  {t.elapsedMs.toFixed(0)} / {t.presetMs} ms
                </td>
                <td className={`text-right ${t.q ? "text-green-400" : ""}`}>{t.q ? "1" : "0"}</td>
              </tr>
            ))}
            {[...cpu.counters].map(([name, c]) => (
              <tr key={name} className="border-t border-slate-800">
                <td className="py-1">{name}</td>
                <td>
                  {c.value} / {c.preset}
                </td>
                <td className={`text-right ${c.q ? "text-green-400" : ""}`}>{c.q ? "1" : "0"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-slate-500">Cycles exécutés : {cpu.scanCount}</p>
    </div>
  );
}
