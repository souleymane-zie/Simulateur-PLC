/**
 * Catalogue des modules SIMATIC S7-1200 simulés.
 *
 * Les références (MLFB) et nombres de voies sont donnés à titre indicatif pour
 * l'identification ; vérifier la fiche technique Siemens avant d'ajouter des
 * comportements fins (tensions, temps de réponse…).
 *
 * Pour ajouter un module : ajouter une entrée ici, puis (si besoin) un rendu
 * spécifique dans src/components/simulator/nodes. Voir docs/S7-1200.md.
 */

export type ModuleFamily = "cpu" | "sm" | "pm";

export interface ModuleDefinition {
  id: string;
  family: ModuleFamily;
  /** Nom commercial court, affiché dans l'UI. */
  name: string;
  /** Référence Siemens (MLFB). */
  orderNumber: string;
  description: string;
  digitalInputs: number;
  digitalOutputs: number;
  analogInputs: number;
  analogOutputs: number;
  /** Nombre max de modules SM à droite du CPU (CPU uniquement). */
  maxSignalModules?: number;
}

export const MODULE_CATALOG: readonly ModuleDefinition[] = [
  {
    id: "cpu-1211c-dc",
    family: "cpu",
    name: "CPU 1211C DC/DC/DC",
    orderNumber: "6ES7211-1AE40-0XB0",
    description: "CPU compacte, 6 DI / 4 DQ / 2 AI intégrées",
    digitalInputs: 6,
    digitalOutputs: 4,
    analogInputs: 2,
    analogOutputs: 0,
    maxSignalModules: 0,
  },
  {
    id: "cpu-1212c-dc",
    family: "cpu",
    name: "CPU 1212C DC/DC/DC",
    orderNumber: "6ES7212-1AE40-0XB0",
    description: "CPU compacte, 8 DI / 6 DQ / 2 AI intégrées",
    digitalInputs: 8,
    digitalOutputs: 6,
    analogInputs: 2,
    analogOutputs: 0,
    maxSignalModules: 2,
  },
  {
    id: "cpu-1214c-dc",
    family: "cpu",
    name: "CPU 1214C DC/DC/DC",
    orderNumber: "6ES7214-1AG40-0XB0",
    description: "CPU compacte, 14 DI / 10 DQ / 2 AI intégrées",
    digitalInputs: 14,
    digitalOutputs: 10,
    analogInputs: 2,
    analogOutputs: 0,
    maxSignalModules: 8,
  },
  {
    id: "cpu-1215c-dc",
    family: "cpu",
    name: "CPU 1215C DC/DC/DC",
    orderNumber: "6ES7215-1AG40-0XB0",
    description: "CPU compacte, 14 DI / 10 DQ / 2 AI / 2 AQ intégrées",
    digitalInputs: 14,
    digitalOutputs: 10,
    analogInputs: 2,
    analogOutputs: 2,
    maxSignalModules: 8,
  },
  {
    id: "sm-1221-di8",
    family: "sm",
    name: "SM 1221 DI 8",
    orderNumber: "6ES7221-1BF32-0XB0",
    description: "8 entrées TOR 24 V DC",
    digitalInputs: 8,
    digitalOutputs: 0,
    analogInputs: 0,
    analogOutputs: 0,
  },
  {
    id: "sm-1221-di16",
    family: "sm",
    name: "SM 1221 DI 16",
    orderNumber: "6ES7221-1BH32-0XB0",
    description: "16 entrées TOR 24 V DC",
    digitalInputs: 16,
    digitalOutputs: 0,
    analogInputs: 0,
    analogOutputs: 0,
  },
  {
    id: "sm-1222-dq8",
    family: "sm",
    name: "SM 1222 DQ 8",
    orderNumber: "6ES7222-1BF32-0XB0",
    description: "8 sorties TOR 24 V DC",
    digitalInputs: 0,
    digitalOutputs: 8,
    analogInputs: 0,
    analogOutputs: 0,
  },
  {
    id: "sm-1222-dq16",
    family: "sm",
    name: "SM 1222 DQ 16",
    orderNumber: "6ES7222-1BH32-0XB0",
    description: "16 sorties TOR 24 V DC",
    digitalInputs: 0,
    digitalOutputs: 16,
    analogInputs: 0,
    analogOutputs: 0,
  },
  {
    id: "sm-1223-di8-dq8",
    family: "sm",
    name: "SM 1223 DI 8 / DQ 8",
    orderNumber: "6ES7223-1BH32-0XB0",
    description: "8 entrées + 8 sorties TOR 24 V DC",
    digitalInputs: 8,
    digitalOutputs: 8,
    analogInputs: 0,
    analogOutputs: 0,
  },
  {
    id: "sm-1231-ai4",
    family: "sm",
    name: "SM 1231 AI 4",
    orderNumber: "6ES7231-4HD32-0XB0",
    description: "4 entrées analogiques (0–27648)",
    digitalInputs: 0,
    digitalOutputs: 0,
    analogInputs: 4,
    analogOutputs: 0,
  },
  {
    id: "sm-1232-aq2",
    family: "sm",
    name: "SM 1232 AQ 2",
    orderNumber: "6ES7232-4HB32-0XB0",
    description: "2 sorties analogiques (0–27648)",
    digitalInputs: 0,
    digitalOutputs: 0,
    analogInputs: 0,
    analogOutputs: 2,
  },
];

export function getModuleDefinition(id: string): ModuleDefinition {
  const def = MODULE_CATALOG.find((m) => m.id === id);
  if (!def) throw new Error(`Module inconnu : ${id}`);
  return def;
}
