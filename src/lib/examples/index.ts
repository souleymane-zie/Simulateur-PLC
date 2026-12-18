import { NC, NO, compare, coil, ctu, parallel, series, ton } from "../plc/program";
import { buildExample, type Example } from "./helpers";

/**
 * Exemples livrés avec l'application. Chaque exemple est un projet complet
 * (matériel + appareils + câblage + programme LADDER) chargeable en un clic.
 *
 * Ajouter un exemple : créer une entrée avec buildExample(), l'ajouter à EXAMPLES
 * et ajouter un test de comportement dans examples.test.ts.
 */

export const startStopMotor = buildExample({
  id: "start-stop-motor",
  name: "Marche / Arrêt moteur",
  description:
    "Démarrage d'un moteur avec auto-maintien. S1 (NO) démarre, S2 (câblé NC, sécurité positive) arrête.",
  modules: [{ catalogId: "cpu-1214c-dc", slot: 1 }],
  inputs: [
    { id: "s1", kind: "pushbutton", label: "S1 Marche", props: { contact: "NO" }, address: "I0.0" },
    { id: "s2", kind: "pushbutton", label: "S2 Arrêt", props: { contact: "NC" }, address: "I0.1" },
  ],
  outputs: [
    { id: "km1", kind: "motor", label: "KM1 Moteur", address: "Q0.0" },
    { id: "h1", kind: "lamp", label: "H1 En marche", props: { color: "green" }, address: "Q0.1" },
    { id: "h2", kind: "lamp", label: "H2 À l'arrêt", props: { color: "red" }, address: "Q0.2" },
  ],
  program: {
    name: "Main [OB1]",
    rungs: [
      {
        id: "r1",
        comment: "Auto-maintien : (Marche OU Moteur) ET Arrêt (NC)",
        condition: series(parallel(NO("I0.0"), NO("Q0.0")), NO("I0.1")),
        outputs: [coil("Q0.0")],
      },
      { id: "r2", comment: "Voyant marche", condition: NO("Q0.0"), outputs: [coil("Q0.1")] },
      { id: "r3", comment: "Voyant arrêt", condition: NC("Q0.0"), outputs: [coil("Q0.2")] },
    ],
  },
});

export const trafficLight = buildExample({
  id: "traffic-light",
  name: "Feu tricolore",
  description: "Cycle vert 5 s → orange 2 s → rouge 5 s, activé par le commutateur S1.",
  modules: [{ catalogId: "cpu-1214c-dc", slot: 1 }],
  inputs: [{ id: "s1", kind: "switch", label: "S1 Marche cycle", address: "I0.0" }],
  outputs: [
    { id: "green", kind: "lamp", label: "Vert", props: { color: "green" }, address: "Q0.0" },
    { id: "orange", kind: "lamp", label: "Orange", props: { color: "orange" }, address: "Q0.1" },
    { id: "red", kind: "lamp", label: "Rouge", props: { color: "red" }, address: "Q0.2" },
  ],
  program: {
    name: "Main [OB1]",
    rungs: [
      { id: "r1", comment: "Durée du vert", condition: series(NO("I0.0"), NC("T3")), outputs: [ton("T1", 5000)] },
      { id: "r2", comment: "Durée de l'orange", condition: NO("T1"), outputs: [ton("T2", 2000)] },
      { id: "r3", comment: "Durée du rouge", condition: NO("T2"), outputs: [ton("T3", 5000)] },
      { id: "r4", comment: "Feu vert", condition: series(NO("I0.0"), NC("T1")), outputs: [coil("Q0.0")] },
      { id: "r5", comment: "Feu orange", condition: series(NO("T1"), NC("T2")), outputs: [coil("Q0.1")] },
      { id: "r6", comment: "Feu rouge", condition: NO("T2"), outputs: [coil("Q0.2")] },
    ],
  },
});

export const partCounter = buildExample({
  id: "part-counter",
  name: "Comptage de pièces",
  description: "Le capteur B1 compte les pièces ; après 5 pièces le voyant « Lot complet » s'allume. S2 remet à zéro.",
  modules: [{ catalogId: "cpu-1214c-dc", slot: 1 }],
  inputs: [
    { id: "b1", kind: "pushbutton", label: "B1 Détection pièce", props: { contact: "NO" }, address: "I0.0" },
    { id: "s2", kind: "pushbutton", label: "S2 RAZ compteur", props: { contact: "NO" }, address: "I0.1" },
  ],
  outputs: [{ id: "h1", kind: "lamp", label: "H1 Lot complet", props: { color: "blue" }, address: "Q0.0" }],
  program: {
    name: "Main [OB1]",
    rungs: [
      { id: "r1", comment: "Comptage des pièces (preset 5)", condition: NO("I0.0"), outputs: [ctu("C1", 5)] },
      { id: "r2", comment: "RAZ du compteur", condition: NO("I0.1"), outputs: [{ type: "resetCounter", counter: "C1" }] },
      { id: "r3", comment: "Lot complet", condition: NO("C1"), outputs: [coil("Q0.0")] },
    ],
  },
});

export const analogSupervision = buildExample({
  id: "analog-supervision",
  name: "Supervision analogique (modules d'extension)",
  description:
    "CPU 1214C + SM 1222 DQ 8 + SM 1232 AQ 2. La consigne du potentiomètre (IW64) est recopiée sur l'indicateur (QW112) ; alarmes seuil haut et bas.",
  modules: [
    { catalogId: "cpu-1214c-dc", slot: 1 },
    { catalogId: "sm-1222-dq8", slot: 2 },
    { catalogId: "sm-1232-aq2", slot: 3 },
  ],
  inputs: [{ id: "p1", kind: "potentiometer", label: "P1 Consigne", address: "IW64" }],
  outputs: [
    { id: "g1", kind: "gauge", label: "Indicateur", address: "QW112" },
    { id: "hh", kind: "lamp", label: "Seuil haut", props: { color: "red" }, address: "Q8.0" },
    { id: "hl", kind: "lamp", label: "Seuil bas", props: { color: "orange" }, address: "Q8.1" },
  ],
  program: {
    name: "Main [OB1]",
    rungs: [
      {
        id: "r1",
        comment: "Recopie de la consigne vers la sortie analogique",
        condition: series(),
        outputs: [{ type: "move", source: "IW64", destination: "QW112" }],
      },
      { id: "r2", comment: "Alarme seuil haut (> 75 %)", condition: compare(">", "IW64", 20736), outputs: [coil("Q8.0")] },
      { id: "r3", comment: "Alarme seuil bas (< 20 %)", condition: compare("<", "IW64", 5530), outputs: [coil("Q8.1")] },
    ],
  },
});

export const EXAMPLES: readonly Example[] = [startStopMotor, trafficLight, partCounter, analogSupervision];

export function getExample(id: string): Example | undefined {
  return EXAMPLES.find((e) => e.id === id);
}

export type { Example } from "./helpers";
