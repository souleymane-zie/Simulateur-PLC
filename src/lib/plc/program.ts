/**
 * Modèle d'un programme LADDER (CONT) sous forme d'arbre sérialisable (JSON).
 *
 * Un réseau (rung) = une condition logique (contacts en série / parallèle)
 * qui pilote une ou plusieurs sorties (bobines, set/reset, temporisations, compteurs).
 *
 * Ce format est la source de vérité du programme : l'éditeur LADDER (à venir),
 * la vue 2D et la future vue 3D doivent tous le lire/écrire.
 */

/** Opérande booléen : adresse bit (I0.0, Q0.1, M0.0) ou bit Q d'une tempo/compteur (T1, C1). */
export type BoolOperand = string;

export type CompareOp = "==" | "<>" | ">" | ">=" | "<" | "<=";

export type LogicNode =
  /** Contact normalement ouvert (—| |—) */
  | { type: "NO"; operand: BoolOperand }
  /** Contact normalement fermé (—|/|—) */
  | { type: "NC"; operand: BoolOperand }
  /** Contacts en série (ET logique). Une série vide vaut VRAI (barre d'alimentation). */
  | { type: "series"; items: LogicNode[] }
  /** Branches en parallèle (OU logique). */
  | { type: "parallel"; branches: LogicNode[] }
  /** Comparateur sur mots (INT). Les opérandes sont des adresses mot (IW64, MW10) ou des constantes. */
  | { type: "compare"; op: CompareOp; left: string | number; right: string | number };

export type OutputNode =
  /** Bobine (—( )—) : recopie le résultat logique. */
  | { type: "coil"; operand: BoolOperand }
  /** Bobine inversée (—(/)—) */
  | { type: "coilNot"; operand: BoolOperand }
  /** Mise à 1 (—(S)—) */
  | { type: "set"; operand: BoolOperand }
  /** Mise à 0 (—(R)—) */
  | { type: "reset"; operand: BoolOperand }
  /** Temporisation à l'enclenchement (IEC TON). */
  | { type: "TON"; timer: string; presetMs: number }
  /** Temporisation au déclenchement (IEC TOF). */
  | { type: "TOF"; timer: string; presetMs: number }
  /** Compteur (IEC CTU), compte sur front montant. */
  | { type: "CTU"; counter: string; preset: number }
  /** Remise à zéro d'un compteur. */
  | { type: "resetCounter"; counter: string }
  /** Transfert d'une valeur (constante ou mot) vers un mot. */
  | { type: "move"; source: string | number; destination: string };

export interface Rung {
  id: string;
  comment?: string;
  condition: LogicNode;
  outputs: OutputNode[];
}

export interface Program {
  name: string;
  rungs: Rung[];
}

// --- Helpers de construction (rendent les exemples et les tests lisibles) ---

export const NO = (operand: string): LogicNode => ({ type: "NO", operand });
export const NC = (operand: string): LogicNode => ({ type: "NC", operand });
export const series = (...items: LogicNode[]): LogicNode => ({ type: "series", items });
export const parallel = (...branches: LogicNode[]): LogicNode => ({ type: "parallel", branches });
export const coil = (operand: string): OutputNode => ({ type: "coil", operand });
export const setCoil = (operand: string): OutputNode => ({ type: "set", operand });
export const resetCoil = (operand: string): OutputNode => ({ type: "reset", operand });
export const ton = (timer: string, presetMs: number): OutputNode => ({ type: "TON", timer, presetMs });
export const tof = (timer: string, presetMs: number): OutputNode => ({ type: "TOF", timer, presetMs });
export const ctu = (counter: string, preset: number): OutputNode => ({ type: "CTU", counter, preset });
export const compare = (op: CompareOp, left: string | number, right: string | number): LogicNode => ({
  type: "compare",
  op,
  left,
  right,
});
