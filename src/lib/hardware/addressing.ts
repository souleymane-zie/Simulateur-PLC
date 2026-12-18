import { formatBit, formatWord } from "../plc/address";
import { getModuleDefinition } from "./catalog";

/**
 * Attribution automatique des adresses, calquée sur les valeurs par défaut de TIA Portal :
 *  - CPU (emplacement 1) : DI à partir de I0.0, DQ à partir de Q0.0, AI à partir de IW64, AQ à partir de QW64.
 *  - SM (emplacements 2 à 9) : TOR à partir de l'octet 8 + 4 × (emplacement − 2),
 *    analogique à partir du mot 96 + 16 × (emplacement − 2).
 */

export interface ModuleInstance {
  /** Identifiant unique dans le projet. */
  id: string;
  /** Référence dans MODULE_CATALOG. */
  catalogId: string;
  /** 1 = CPU, 2..9 = modules d'extension à droite du CPU. */
  slot: number;
}

export type TerminalKind = "DI" | "DQ" | "AI" | "AQ";

export interface Terminal {
  kind: TerminalKind;
  /** Adresse PLC, ex. I0.0, Q8.3, IW64. Sert aussi d'identifiant de borne pour le câblage. */
  address: string;
  /** Libellé court affiché sur le module (ex. "a.0", "0"). */
  label: string;
}

export function moduleBaseAddresses(slot: number): { digitalByte: number; analogByte: number } {
  if (slot <= 1) return { digitalByte: 0, analogByte: 64 };
  return { digitalByte: 8 + 4 * (slot - 2), analogByte: 96 + 16 * (slot - 2) };
}

function digitalTerminals(kind: "DI" | "DQ", count: number, startByte: number): Terminal[] {
  const area = kind === "DI" ? "I" : "Q";
  return Array.from({ length: count }, (_, i) => {
    const byte = startByte + Math.floor(i / 8);
    const bit = i % 8;
    return { kind, address: formatBit(area, byte, bit), label: `${byte}.${bit}` };
  });
}

function analogTerminals(kind: "AI" | "AQ", count: number, startByte: number): Terminal[] {
  const area = kind === "AI" ? "I" : "Q";
  return Array.from({ length: count }, (_, i) => ({
    kind,
    address: formatWord(area, startByte + 2 * i),
    label: `${kind}${i}`,
  }));
}

/** Liste toutes les bornes adressées d'un module. */
export function moduleTerminals(mod: ModuleInstance): Terminal[] {
  const def = getModuleDefinition(mod.catalogId);
  const { digitalByte, analogByte } = moduleBaseAddresses(mod.slot);
  return [
    ...digitalTerminals("DI", def.digitalInputs, digitalByte),
    ...digitalTerminals("DQ", def.digitalOutputs, digitalByte),
    ...analogTerminals("AI", def.analogInputs, analogByte),
    ...analogTerminals("AQ", def.analogOutputs, analogByte),
  ];
}

/** Vérifie une configuration matérielle et renvoie la liste des problèmes (vide si OK). */
export function validateRack(modules: ModuleInstance[]): string[] {
  const errors: string[] = [];
  const cpus = modules.filter((m) => getModuleDefinition(m.catalogId).family === "cpu");
  if (cpus.length !== 1) errors.push(`Il faut exactement un CPU (trouvé : ${cpus.length}).`);
  const cpu = cpus[0];
  if (cpu && cpu.slot !== 1) errors.push("Le CPU doit être à l'emplacement 1.");
  const slots = new Set<number>();
  for (const m of modules) {
    if (slots.has(m.slot)) errors.push(`Emplacement ${m.slot} utilisé plusieurs fois.`);
    slots.add(m.slot);
  }
  const sms = modules.filter((m) => getModuleDefinition(m.catalogId).family === "sm");
  const max = cpu ? (getModuleDefinition(cpu.catalogId).maxSignalModules ?? 0) : 0;
  if (sms.length > max) errors.push(`Trop de modules SM : ${sms.length} (max ${max} pour ce CPU).`);
  for (const sm of sms) {
    if (sm.slot < 2 || sm.slot > 9) errors.push(`Emplacement SM invalide : ${sm.slot} (2 à 9).`);
  }
  return errors;
}
