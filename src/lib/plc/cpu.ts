import { COUNTER_RE, TIMER_RE, isBitAddress } from "./address";
import { PlcMemory } from "./memory";
import type { LogicNode, OutputNode, Program } from "./program";

export type CpuMode = "STOP" | "RUN";

export interface TimerState {
  /** Entrée IN lors du dernier cycle. */
  input: boolean;
  /** Temps écoulé (ET) en ms. */
  elapsedMs: number;
  presetMs: number;
  /** Sortie Q. */
  q: boolean;
}

export interface CounterState {
  input: boolean;
  /** Valeur courante (CV). */
  value: number;
  preset: number;
  q: boolean;
}

/**
 * CPU simulé : exécute un {@link Program} LADDER par cycles de scrutation.
 *
 * Un cycle (`scan(dtMs)`) :
 *  1. les entrées I ont déjà été écrites par le simulateur (image des entrées) ;
 *  2. chaque réseau est évalué dans l'ordre, les écritures sont immédiatement visibles
 *     pour les réseaux suivants (comme sur un vrai automate) ;
 *  3. les sorties Q sont lues par le simulateur après le cycle.
 *
 * Ce module est du TypeScript pur, sans dépendance à React : il doit rester testable
 * en Node et réutilisable par la vue 2D, la vue 3D ou un worker.
 */
export class PlcCpu {
  readonly memory = new PlcMemory();
  readonly timers = new Map<string, TimerState>();
  readonly counters = new Map<string, CounterState>();
  mode: CpuMode = "STOP";
  program: Program;
  scanCount = 0;
  /** Dernière erreur d'exécution (passe le CPU en STOP). */
  lastError: string | null = null;

  constructor(program: Program = { name: "vide", rungs: [] }) {
    this.program = program;
  }

  loadProgram(program: Program): void {
    this.program = program;
    this.resetRuntime();
  }

  run(): void {
    this.lastError = null;
    this.mode = "RUN";
  }

  /** Passage en STOP : les sorties sont remises à 0 (comportement par défaut S7-1200). */
  stop(): void {
    this.mode = "STOP";
    this.memory.clear("Q");
  }

  /** Remise à zéro complète (sorties, mémentos, tempos, compteurs). Les entrées sont conservées. */
  resetRuntime(): void {
    this.memory.clear("Q");
    this.memory.clear("M");
    this.timers.clear();
    this.counters.clear();
    this.scanCount = 0;
  }

  /** Exécute un cycle de scrutation de durée `dtMs`. Ne fait rien en STOP. */
  scan(dtMs: number): void {
    if (this.mode !== "RUN") return;
    try {
      for (const rung of this.program.rungs) {
        const rlo = this.evaluate(rung.condition);
        for (const out of rung.outputs) this.execute(out, rlo, dtMs);
      }
      this.scanCount++;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.stop();
    }
  }

  /** Lit un opérande booléen : adresse bit, tempo (T1) ou compteur (C1). */
  readBool(operand: string): boolean {
    const op = operand.trim().toUpperCase();
    if (TIMER_RE.test(op)) return this.timers.get(op)?.q ?? false;
    if (COUNTER_RE.test(op)) return this.counters.get(op)?.q ?? false;
    if (isBitAddress(op)) return this.memory.getBit(op);
    throw new Error(`Opérande booléen invalide : "${operand}"`);
  }

  private writeBool(operand: string, value: boolean): void {
    const op = operand.trim().toUpperCase();
    if (op.startsWith("I")) throw new Error(`Écriture interdite sur une entrée : ${operand}`);
    this.memory.setBit(op, value);
  }

  private readValue(v: string | number): number {
    return typeof v === "number" ? v : this.memory.getWord(v);
  }

  private evaluate(node: LogicNode): boolean {
    switch (node.type) {
      case "NO":
        return this.readBool(node.operand);
      case "NC":
        return !this.readBool(node.operand);
      case "series":
        return node.items.every((n) => this.evaluate(n));
      case "parallel":
        // Évaluer toutes les branches (pas de court-circuit nécessaire : pas d'effet de bord).
        return node.branches.some((n) => this.evaluate(n));
      case "compare": {
        const a = this.readValue(node.left);
        const b = this.readValue(node.right);
        switch (node.op) {
          case "==": return a === b;
          case "<>": return a !== b;
          case ">": return a > b;
          case ">=": return a >= b;
          case "<": return a < b;
          case "<=": return a <= b;
        }
      }
    }
  }

  private execute(out: OutputNode, rlo: boolean, dtMs: number): void {
    switch (out.type) {
      case "coil":
        this.writeBool(out.operand, rlo);
        return;
      case "coilNot":
        this.writeBool(out.operand, !rlo);
        return;
      case "set":
        if (rlo) this.writeBool(out.operand, true);
        return;
      case "reset":
        if (rlo) this.writeBool(out.operand, false);
        return;
      case "TON": {
        const t = this.timer(out.timer, out.presetMs);
        if (rlo) {
          t.elapsedMs = Math.min(t.presetMs, t.input ? t.elapsedMs + dtMs : 0);
          t.q = t.elapsedMs >= t.presetMs;
        } else {
          t.elapsedMs = 0;
          t.q = false;
        }
        t.input = rlo;
        return;
      }
      case "TOF": {
        const t = this.timer(out.timer, out.presetMs);
        if (rlo) {
          t.elapsedMs = 0;
          t.q = true;
        } else if (t.q) {
          t.elapsedMs = Math.min(t.presetMs, t.elapsedMs + dtMs);
          t.q = t.elapsedMs < t.presetMs;
        }
        t.input = rlo;
        return;
      }
      case "CTU": {
        const c = this.counter(out.counter, out.preset);
        if (rlo && !c.input) c.value = Math.min(32767, c.value + 1);
        c.input = rlo;
        c.q = c.value >= c.preset;
        return;
      }
      case "resetCounter": {
        if (!rlo) return;
        const c = this.counters.get(out.counter.toUpperCase());
        if (c) {
          c.value = 0;
          c.q = false;
        }
        return;
      }
      case "move":
        if (rlo) this.memory.setWord(out.destination, this.readValue(out.source));
        return;
    }
  }

  private timer(name: string, presetMs: number): TimerState {
    const key = name.toUpperCase();
    let t = this.timers.get(key);
    if (!t) {
      t = { input: false, elapsedMs: 0, presetMs, q: false };
      this.timers.set(key, t);
    }
    t.presetMs = presetMs;
    return t;
  }

  private counter(name: string, preset: number): CounterState {
    const key = name.toUpperCase();
    let c = this.counters.get(key);
    if (!c) {
      c = { input: false, value: 0, preset, q: false };
      this.counters.set(key, c);
    }
    c.preset = preset;
    return c;
  }
}
