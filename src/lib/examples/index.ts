import { NC, NO, coil, compare, ctu, parallel, resetCoil, series, setCoil, tof, ton } from "../plc/program";
import { buildExample, type Example } from "./helpers";

/**
 * Exemples livrés avec l'application. Chaque exemple est un projet complet
 * (matériel + appareils + câblage + programme LADDER + scène 3D optionnelle) chargeable en un clic.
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

export const conveyorSorting = buildExample({
  id: "conveyor-sorting",
  name: "Convoyeur avec détection et tri",
  description:
    "Tapis motorisé avec détection inductive : les pièces métalliques (I0.3) sont mémorisées puis aiguillées par le vérin (Q0.1) en zone de tri (I0.4).",
  modules: [{ catalogId: "cpu-1214c-dc", slot: 1 }],
  inputs: [
    { id: "s1", kind: "pushbutton", label: "S1 Marche tapis", props: { contact: "NO" }, address: "I0.0" },
    { id: "s2", kind: "pushbutton", label: "S2 Arrêt", props: { contact: "NC" }, address: "I0.1" },
    { id: "s3", kind: "pushbutton", label: "S3 RAZ compteur", props: { contact: "NO" }, address: "I0.5" },
  ],
  outputs: [
    { id: "h1", kind: "lamp", label: "H1 Tapis en marche", props: { color: "green" }, address: "Q0.2" },
    { id: "h2", kind: "lamp", label: "H2 Lot 5 pièces", props: { color: "blue" }, address: "Q0.3" },
  ],
  program: {
    name: "Main [OB1]",
    rungs: [
      {
        id: "r1",
        comment: "Auto-maintien moteur convoyeur",
        condition: series(parallel(NO("I0.0"), NO("Q0.0")), NO("I0.1")),
        outputs: [coil("Q0.0")],
      },
      {
        id: "r2",
        comment: "Mémorisation pièce métallique (capteur inductif)",
        condition: NO("I0.3"),
        outputs: [setCoil("M0.0")],
      },
      {
        id: "r3",
        comment: "Déclenchement vérin en zone de tri (impulsion TOF 0,9 s)",
        condition: series(NO("M0.0"), NO("I0.4")),
        outputs: [tof("T1", 900), resetCoil("M0.0")],
      },
      { id: "r4", comment: "Commande vérin de tri", condition: NO("T1"), outputs: [coil("Q0.1")] },
      { id: "r5", comment: "Comptage des pièces en entrée (lot 5)", condition: NO("I0.2"), outputs: [ctu("C1", 5)] },
      { id: "r6", comment: "RAZ compteur", condition: NO("I0.5"), outputs: [{ type: "resetCounter", counter: "C1" }] },
      { id: "r7", comment: "Voyant marche tapis", condition: NO("Q0.0"), outputs: [coil("Q0.2")] },
      { id: "r8", comment: "Voyant lot complet", condition: NO("C1"), outputs: [coil("Q0.3")] },
    ],
  },
  scene3d: {
    kind: "conveyor",
    motorAddress: "Q0.0",
    diverterAddress: "Q0.1",
    entrySensorAddress: "I0.2",
    metalSensorAddress: "I0.3",
    endSensorAddress: "I0.4",
  },
});

export const tankLevel = buildExample({
  id: "tank-level",
  name: "Remplissage / vidange de cuve",
  description:
    "Régulation automatique par hystérésis (25 % – 85 %) sur sonde analogique IW64, recopie sur indicateur QW96 et protection marche à sec.",
  modules: [
    { catalogId: "cpu-1214c-dc", slot: 1 },
    { catalogId: "sm-1232-aq2", slot: 2 },
  ],
  inputs: [
    { id: "s1", kind: "switch", label: "S1 Mode Auto", address: "I0.0" },
    { id: "s2", kind: "switch", label: "S2 Vidange", address: "I0.1" },
  ],
  outputs: [
    { id: "g1", kind: "gauge", label: "Indicateur niveau", address: "QW96" },
    { id: "h1", kind: "lamp", label: "H1 Pompe remplissage", props: { color: "green" }, address: "Q0.2" },
    { id: "h2", kind: "lamp", label: "H2 Niveau haut", props: { color: "red" }, address: "Q0.3" },
    { id: "h3", kind: "lamp", label: "H3 Niveau bas", props: { color: "orange" }, address: "Q0.4" },
  ],
  program: {
    name: "Main [OB1]",
    rungs: [
      {
        id: "r1",
        comment: "Recopie du niveau (IW64) vers l'indicateur analogique (QW96)",
        condition: series(),
        outputs: [{ type: "move", source: "IW64", destination: "QW96" }],
      },
      {
        id: "r2",
        comment: "Démarrage remplissage si Auto et niveau < 25 %",
        condition: series(NO("I0.0"), compare("<", "IW64", 6912), NC("I0.1")),
        outputs: [setCoil("M0.0")],
      },
      {
        id: "r3",
        comment: "Arrêt remplissage si niveau haut, arrêt Auto ou vidange",
        condition: parallel(NO("I0.2"), NC("I0.0"), NO("I0.1")),
        outputs: [resetCoil("M0.0")],
      },
      { id: "r4", comment: "Pompe de remplissage", condition: NO("M0.0"), outputs: [coil("Q0.0")] },
      {
        id: "r5",
        comment: "Vanne de vidange (protégée par niveau bas I0.3)",
        condition: series(NO("I0.1"), NC("I0.3")),
        outputs: [coil("Q0.1")],
      },
      { id: "r6", comment: "Voyant pompe", condition: NO("Q0.0"), outputs: [coil("Q0.2")] },
      { id: "r7", comment: "Voyant niveau haut", condition: NO("I0.2"), outputs: [coil("Q0.3")] },
      { id: "r8", comment: "Voyant niveau bas", condition: NO("I0.3"), outputs: [coil("Q0.4")] },
    ],
  },
  scene3d: {
    kind: "tank",
    fillValveAddress: "Q0.0",
    drainValveAddress: "Q0.1",
    levelSensorAddress: "IW64",
    highSwitchAddress: "I0.2",
    lowSwitchAddress: "I0.3",
  },
});

export const garageGate = buildExample({
  id: "garage-gate",
  name: "Portail motorisé (sécurité & fins de course)",
  description:
    "Ouverture commandée par S1, fermeture automatique après 5 s, fins de course I0.2/I0.3, verrouillage moteur et réouverture sur obstacle B3.",
  modules: [{ catalogId: "cpu-1214c-dc", slot: 1 }],
  inputs: [
    { id: "s1", kind: "pushbutton", label: "S1 Ouvrir", props: { contact: "NO" }, address: "I0.0" },
    { id: "s2", kind: "pushbutton", label: "S2 Fermer", props: { contact: "NO" }, address: "I0.1" },
    { id: "b3", kind: "switch", label: "B3 Cellule obstacle", address: "I0.4" },
  ],
  outputs: [
    { id: "h1", kind: "lamp", label: "H1 Gyrophare", props: { color: "orange" }, address: "Q0.2" },
    { id: "h2", kind: "lamp", label: "H2 Ouvert", props: { color: "green" }, address: "Q0.3" },
    { id: "h3", kind: "lamp", label: "H3 Fermé", props: { color: "red" }, address: "Q0.4" },
  ],
  program: {
    name: "Main [OB1]",
    rungs: [
      {
        id: "r1",
        comment: "Demande ouverture (S1 ou réouverture sur obstacle pendant fermeture)",
        condition: series(parallel(NO("I0.0"), series(NO("Q0.1"), NO("I0.4"))), NC("I0.2")),
        outputs: [setCoil("M0.0"), resetCoil("M0.1")],
      },
      { id: "r2", comment: "Arrêt ouverture sur FC ouvert", condition: NO("I0.2"), outputs: [resetCoil("M0.0")] },
      {
        id: "r3",
        comment: "Temporisation fermeture automatique (5 s)",
        condition: series(NO("I0.2"), NC("I0.4")),
        outputs: [ton("T1", 5000)],
      },
      {
        id: "r4",
        comment: "Demande fermeture (S2 ou fin de tempo) hors obstacle",
        condition: series(parallel(NO("I0.1"), NO("T1")), NC("I0.3"), NC("I0.4"), NC("M0.0")),
        outputs: [setCoil("M0.1")],
      },
      {
        id: "r5",
        comment: "Arrêt fermeture (FC fermé ou obstacle)",
        condition: parallel(NO("I0.3"), NO("I0.4")),
        outputs: [resetCoil("M0.1")],
      },
      { id: "r6", comment: "Moteur ouverture (verrouillé)", condition: series(NO("M0.0"), NC("M0.1")), outputs: [coil("Q0.0")] },
      { id: "r7", comment: "Moteur fermeture (verrouillé)", condition: series(NO("M0.1"), NC("M0.0")), outputs: [coil("Q0.1")] },
      { id: "r8", comment: "Gyrophare de manœuvre", condition: parallel(NO("Q0.0"), NO("Q0.1")), outputs: [coil("Q0.2")] },
      { id: "r9", comment: "Voyant portail ouvert", condition: NO("I0.2"), outputs: [coil("Q0.3")] },
      { id: "r10", comment: "Voyant portail fermé", condition: NO("I0.3"), outputs: [coil("Q0.4")] },
    ],
  },
  scene3d: {
    kind: "gate",
    openMotorAddress: "Q0.0",
    closeMotorAddress: "Q0.1",
    warningLightAddress: "Q0.2",
    openedLimitAddress: "I0.2",
    closedLimitAddress: "I0.3",
    safetyBeamAddress: "I0.4",
  },
});

export const intersectionLights = buildExample({
  id: "intersection-lights",
  name: "Carrefour à feux tricolores",
  description:
    "Carrefour Nord-Sud / Est-Ouest avec phases de dégagement tout-rouge et véhicules réactifs aux feux.",
  modules: [{ catalogId: "cpu-1214c-dc", slot: 1 }],
  inputs: [{ id: "s1", kind: "switch", label: "S1 Marche carrefour", address: "I0.0" }],
  outputs: [
    { id: "ns_g", kind: "lamp", label: "NS Vert", props: { color: "green" }, address: "Q0.0" },
    { id: "ns_o", kind: "lamp", label: "NS Orange", props: { color: "orange" }, address: "Q0.1" },
    { id: "ns_r", kind: "lamp", label: "NS Rouge", props: { color: "red" }, address: "Q0.2" },
    { id: "ew_g", kind: "lamp", label: "EO Vert", props: { color: "green" }, address: "Q0.3" },
    { id: "ew_o", kind: "lamp", label: "EO Orange", props: { color: "orange" }, address: "Q0.4" },
    { id: "ew_r", kind: "lamp", label: "EO Rouge", props: { color: "red" }, address: "Q0.5" },
  ],
  program: {
    name: "Main [OB1]",
    rungs: [
      { id: "r1", comment: "Phase 1 : NS Vert (4 s)", condition: series(NO("I0.0"), NC("T6")), outputs: [ton("T1", 4000)] },
      { id: "r2", comment: "Phase 2 : NS Orange (2 s)", condition: NO("T1"), outputs: [ton("T2", 2000)] },
      { id: "r3", comment: "Phase 3 : Tout rouge (1 s)", condition: NO("T2"), outputs: [ton("T3", 1000)] },
      { id: "r4", comment: "Phase 4 : EO Vert (4 s)", condition: NO("T3"), outputs: [ton("T4", 4000)] },
      { id: "r5", comment: "Phase 5 : EO Orange (2 s)", condition: NO("T4"), outputs: [ton("T5", 2000)] },
      { id: "r6", comment: "Phase 6 : Tout rouge (1 s)", condition: NO("T5"), outputs: [ton("T6", 1000)] },
      { id: "r7", comment: "Feu NS Vert", condition: series(NO("I0.0"), NC("T1")), outputs: [coil("Q0.0")] },
      { id: "r8", comment: "Feu NS Orange", condition: series(NO("T1"), NC("T2")), outputs: [coil("Q0.1")] },
      { id: "r9", comment: "Feu NS Rouge", condition: series(NO("I0.0"), NO("T2")), outputs: [coil("Q0.2")] },
      { id: "r10", comment: "Feu EO Vert", condition: series(NO("T3"), NC("T4")), outputs: [coil("Q0.3")] },
      { id: "r11", comment: "Feu EO Orange", condition: series(NO("T4"), NC("T5")), outputs: [coil("Q0.4")] },
      {
        id: "r12",
        comment: "Feu EO Rouge",
        condition: series(NO("I0.0"), parallel(NC("T3"), NO("T5"))),
        outputs: [coil("Q0.5")],
      },
    ],
  },
  scene3d: {
    kind: "intersection",
    nsGreenAddress: "Q0.0",
    nsOrangeAddress: "Q0.1",
    nsRedAddress: "Q0.2",
    ewGreenAddress: "Q0.3",
    ewOrangeAddress: "Q0.4",
    ewRedAddress: "Q0.5",
  },
});

export const elevator3F = buildExample({
  id: "elevator-3f",
  name: "Ascenseur 3 niveaux",
  description:
    "Ascenseur à 3 étages (RDC, 1er, 2e) avec mémorisation d'appels, porte automatique temporisée et verrouillage sécurité.",
  modules: [{ catalogId: "cpu-1214c-dc", slot: 1 }],
  inputs: [
    { id: "b1", kind: "pushbutton", label: "Appel RDC", props: { contact: "NO" }, address: "I0.0" },
    { id: "b2", kind: "pushbutton", label: "Appel 1er", props: { contact: "NO" }, address: "I0.1" },
    { id: "b3", kind: "pushbutton", label: "Appel 2e", props: { contact: "NO" }, address: "I0.2" },
  ],
  outputs: [
    { id: "h1", kind: "lamp", label: "Voyant RDC", props: { color: "green" }, address: "Q0.3" },
    { id: "h2", kind: "lamp", label: "Voyant 1er", props: { color: "green" }, address: "Q0.4" },
    { id: "h3", kind: "lamp", label: "Voyant 2e", props: { color: "green" }, address: "Q0.5" },
  ],
  program: {
    name: "Main [OB1]",
    rungs: [
      {
        id: "r1",
        comment: "Mémorisation position : RDC",
        condition: NO("I0.3"),
        outputs: [setCoil("M1.0"), resetCoil("M1.1"), resetCoil("M1.2")],
      },
      {
        id: "r2",
        comment: "Mémorisation position : 1er étage",
        condition: NO("I0.4"),
        outputs: [setCoil("M1.1"), resetCoil("M1.0"), resetCoil("M1.2")],
      },
      {
        id: "r3",
        comment: "Mémorisation position : 2e étage",
        condition: NO("I0.5"),
        outputs: [setCoil("M1.2"), resetCoil("M1.0"), resetCoil("M1.1")],
      },
      { id: "r4", comment: "Appel RDC mémorisé", condition: series(NO("I0.0"), NC("I0.3")), outputs: [setCoil("M0.0")] },
      { id: "r5", comment: "Appel 1er mémorisé", condition: series(NO("I0.1"), NC("I0.4")), outputs: [setCoil("M0.1")] },
      { id: "r6", comment: "Appel 2e mémorisé", condition: series(NO("I0.2"), NC("I0.5")), outputs: [setCoil("M0.2")] },
      {
        id: "r7",
        comment: "Arrivée étage demandé → ouverture porte 2,5 s",
        condition: parallel(
          series(NO("M0.0"), NO("I0.3")),
          series(NO("M0.1"), NO("I0.4")),
          series(NO("M0.2"), NO("I0.5")),
          series(NO("I0.0"), NO("I0.3")),
          series(NO("I0.1"), NO("I0.4")),
          series(NO("I0.2"), NO("I0.5")),
        ),
        outputs: [tof("T1", 2500)],
      },
      { id: "r8", comment: "Acquit appel RDC", condition: series(NO("M0.0"), NO("I0.3")), outputs: [resetCoil("M0.0")] },
      { id: "r9", comment: "Acquit appel 1er", condition: series(NO("M0.1"), NO("I0.4")), outputs: [resetCoil("M0.1")] },
      { id: "r10", comment: "Acquit appel 2e", condition: series(NO("M0.2"), NO("I0.5")), outputs: [resetCoil("M0.2")] },
      {
        id: "r11",
        comment: "Moteur montée (porte fermée et verrouillé)",
        condition: series(
          NC("T1"),
          NC("Q0.1"),
          parallel(series(NO("M0.2"), NC("I0.5")), series(NO("M0.1"), NO("M1.0"), NC("I0.4"))),
        ),
        outputs: [coil("Q0.0")],
      },
      {
        id: "r12",
        comment: "Moteur descente (porte fermée et verrouillé)",
        condition: series(
          NC("T1"),
          NC("Q0.0"),
          parallel(series(NO("M0.0"), NC("I0.3")), series(NO("M0.1"), NO("M1.2"), NC("I0.4"))),
        ),
        outputs: [coil("Q0.1")],
      },
      {
        id: "r13",
        comment: "Commande ouverture porte cabine",
        condition: series(NO("T1"), NC("Q0.0"), NC("Q0.1")),
        outputs: [coil("Q0.2")],
      },
      { id: "r14", comment: "Voyant RDC", condition: NO("I0.3"), outputs: [coil("Q0.3")] },
      { id: "r15", comment: "Voyant 1er", condition: NO("I0.4"), outputs: [coil("Q0.4")] },
      { id: "r16", comment: "Voyant 2e", condition: NO("I0.5"), outputs: [coil("Q0.5")] },
    ],
  },
  scene3d: {
    kind: "elevator",
    motorUpAddress: "Q0.0",
    motorDownAddress: "Q0.1",
    doorOpenAddress: "Q0.2",
    floor1SensorAddress: "I0.3",
    floor2SensorAddress: "I0.4",
    floor3SensorAddress: "I0.5",
  },
});

export const EXAMPLES: readonly Example[] = [
  startStopMotor,
  trafficLight,
  partCounter,
  analogSupervision,
  conveyorSorting,
  tankLevel,
  garageGate,
  intersectionLights,
  elevator3F,
];

export function getExample(id: string): Example | undefined {
  return EXAMPLES.find((e) => e.id === id);
}

export type { Example } from "./helpers";
