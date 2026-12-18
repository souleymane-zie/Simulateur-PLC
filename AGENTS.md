# AGENTS.md — Guide pour les agents IA (et les humains)

Ce fichier est la référence pour tout agent (Claude Code, Codex, Cursor, Copilot…) qui travaille sur ce dépôt.
Lis-le en entier avant de modifier du code. `CLAUDE.md` pointe ici.

## Le projet en une phrase

Application web (Next.js, déployée sur Vercel) qui simule des automates programmables : d'abord un
**Siemens S7-1200** avec ses modules d'extension, câblés à des appareils de terrain, programmés en
**LADDER**, visualisés en **2D** — puis en **3D** avec des scènes d'exemple prêtes à l'emploi.

État actuel et prochaines étapes : [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Commandes

| Commande            | Rôle                                                       |
| ------------------- | ---------------------------------------------------------- |
| `npm install`       | Installer les dépendances (Node ≥ 20.9, voir `.nvmrc`)     |
| `npm run dev`       | Serveur de dev sur http://localhost:3000                   |
| `npm run test`      | Tests unitaires (Vitest) du moteur et des exemples         |
| `npm run typecheck` | Vérification TypeScript stricte                            |
| `npm run lint`      | ESLint (config Next.js)                                    |
| `npm run build`     | Build de production (ce que Vercel exécute)                |
| `npm run check`     | lint + typecheck + test — **à lancer avant chaque commit** |

La CI GitHub (`.github/workflows/ci.yml`) exécute `check` puis `build` sur chaque push / PR.

## Architecture (résumé — détails dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md))

```
src/
├── lib/                 ← LOGIQUE PURE, sans React ni DOM. Testée avec Vitest.
│   ├── plc/             ← Moteur PLC : adresses, mémoire I/Q/M, modèle LADDER, CPU (cycle de scrutation)
│   ├── hardware/        ← Catalogue S7-1200 (CPU, SM) + adressage automatique des bornes
│   ├── simulation/      ← Appareils de terrain, format Project (JSON), Simulator (CPU + câblage)
│   └── examples/        ← Projets d'exemple complets (matériel + câblage + programme)
├── store/               ← Store Zustand : pont entre lib/ et l'UI
├── components/simulator ← UI 2D (React Flow) : canvas de câblage, nœuds, vue LADDER, variables
└── app/                 ← Routes Next.js (App Router) : `/` accueil, `/simulator` atelier
```

Flux : `Project` (JSON, source de vérité) → `Simulator` (exécution) → store Zustand (`version` ++ à chaque cycle) → composants React.

## Règles à respecter

1. **`src/lib/` reste pur** : aucun import de React, Next, Zustand ou du DOM. C'est ce qui permettra de
   réutiliser le même moteur pour la vue 3D, un Web Worker ou un export. Le linter ne le vérifie pas : c'est à toi.
2. **Le `Project` est la source de vérité** et doit rester sérialisable en JSON (pas de classes, pas de fonctions).
   Toute modification incompatible du format → incrémenter `schemaVersion` et prévoir une migration.
3. **Le store remplace le projet, il ne le mute jamais** (`update(p => ({ ...p, ... }))`).
   L'état d'exécution (mémoire CPU, tempos) vit dans `Simulator`, lui mutable.
4. **Toute logique PLC nouvelle = tests** dans un fichier `*.test.ts` à côté du code
   (instruction LADDER, module, appareil, exemple). Un exemple ajouté doit avoir un test de comportement
   dans `src/lib/examples/examples.test.ts`.
5. **Fidélité S7-1200** : adressage, plages analogiques (0–27648), comportement RUN/STOP doivent suivre le
   comportement réel. En cas de doute, documente l'hypothèse dans `docs/S7-1200.md` plutôt que d'inventer.
6. **Langue** : interface utilisateur, commentaires et docs en **français** ; identifiants de code en **anglais**.
7. **Pas de nouvelle dépendance lourde** sans justification dans la PR. La 3D utilisera
   `three` + `@react-three/fiber` + `@react-three/drei` (voir roadmap) — ne pas en introduire d'autres.
8. **Compatibilité Vercel** : pas de serveur persistant, pas d'accès disque à l'exécution. La simulation
   tourne entièrement dans le navigateur.
9. **Petits commits ciblés**, messages en français ou anglais à l'impératif (`feat: ajoute l'instruction CTD`).

## Recettes fréquentes

- **Ajouter une instruction LADDER** : type dans `src/lib/plc/program.ts` → exécution dans
  `PlcCpu.execute`/`evaluate` (`src/lib/plc/cpu.ts`) → rendu dans `components/simulator/LadderView.tsx` → test dans `cpu.test.ts`.
- **Ajouter un module S7-1200** : entrée dans `MODULE_CATALOG` (`src/lib/hardware/catalog.ts`) ; les bornes et
  adresses sont calculées automatiquement (`addressing.ts`). Ajouter un test d'adressage si le module est particulier.
- **Ajouter un appareil de terrain** : `DeviceKind` + `DEVICE_CATALOG` (`src/lib/simulation/devices.ts`) →
  signal dans `Simulator.deviceSignal`/`deviceOutput` → rendu dans `components/simulator/nodes/DeviceNode.tsx`.
- **Ajouter un exemple** : `buildExample({...})` dans `src/lib/examples/index.ts`, l'ajouter à `EXAMPLES`, plus un test.

## Vérifier visuellement

`npm run build && npx next start` puis ouvrir `/simulator?example=start-stop-motor`.
Les exemples sont chargeables par l'URL : `?example=<id>` (ids dans `src/lib/examples/index.ts`).
