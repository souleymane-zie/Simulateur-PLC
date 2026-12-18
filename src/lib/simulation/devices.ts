import type { TerminalKind } from "../hardware/addressing";

/**
 * Appareils de terrain câblés sur les bornes des modules.
 * - Les appareils "capteurs/commandes" écrivent dans l'image des entrées (DI/AI).
 * - Les appareils "actionneurs/voyants" lisent l'image des sorties (DQ/AQ).
 */
export type DeviceKind = "pushbutton" | "switch" | "potentiometer" | "lamp" | "motor" | "gauge";

export type LampColor = "green" | "red" | "orange" | "blue" | "white";

export interface DeviceProps {
  /** Bouton poussoir : contact NO (fermé quand appuyé) ou NC (ouvert quand appuyé). */
  contact?: "NO" | "NC";
  color?: LampColor;
}

export interface DeviceInstance {
  id: string;
  kind: DeviceKind;
  label: string;
  props?: DeviceProps;
}

export interface DeviceDefinition {
  kind: DeviceKind;
  name: string;
  /** Type de borne sur laquelle l'appareil peut être câblé. */
  terminal: TerminalKind;
  description: string;
}

export const DEVICE_CATALOG: readonly DeviceDefinition[] = [
  { kind: "pushbutton", name: "Bouton poussoir", terminal: "DI", description: "Contact momentané NO ou NC" },
  { kind: "switch", name: "Commutateur", terminal: "DI", description: "Contact maintenu (2 positions)" },
  { kind: "potentiometer", name: "Potentiomètre", terminal: "AI", description: "Consigne analogique 0–27648" },
  { kind: "lamp", name: "Voyant", terminal: "DQ", description: "Voyant lumineux 24 V" },
  { kind: "motor", name: "Moteur", terminal: "DQ", description: "Moteur commandé par contacteur" },
  { kind: "gauge", name: "Indicateur analogique", terminal: "AQ", description: "Affiche une sortie 0–27648" },
];

export function getDeviceDefinition(kind: DeviceKind): DeviceDefinition {
  const def = DEVICE_CATALOG.find((d) => d.kind === kind);
  if (!def) throw new Error(`Appareil inconnu : ${kind}`);
  return def;
}

export function isInputDevice(kind: DeviceKind): boolean {
  const t = getDeviceDefinition(kind).terminal;
  return t === "DI" || t === "AI";
}

/** Valeur nominale max d'une voie analogique S7 (plage nominale 0–27648). */
export const ANALOG_FULL_SCALE = 27648;
