# Architecture

## Principes

- **Tout tourne dans le navigateur.** Next.js sert les pages ; aucune API serveur n'est nécessaire pour simuler.
  Déploiement Vercel sans configuration.
- **Moteur séparé de la vue.** `src/lib/` ne connaît ni React ni le DOM. La vue 2D actuelle et la future vue 3D
  sont deux « peaux » au-dessus du même `Simulator`.
- **Un format de projet unique** (`Project`, JSON) pour l'éditeur, les exemples, la sauvegarde et la 3D.

## Couches

```
┌──────────────────────────────────────────────────────────────────┐
│ app/ (routes Next.js)                                            │
│   /             accueil + liste des exemples                     │
│   /simulator    atelier (?example=<id>)                          │
├──────────────────────────────────────────────────────────────────┤
│ components/simulator  (React, "use client")                      │
│   SimulatorWorkspace ─ Toolbar (2D/3D) · Palette ·               │
│                        WiringCanvas · LadderView · WatchTable    │
│   nodes/ModuleNode, nodes/DeviceNode (nœuds React Flow)          │
│   useSimulationLoop  (setInterval ≈ 20 ms → store.tick(dt))      │
├──────────────────────────────────────────────────────────────────┤
│ components/simulator3d  (Three.js / R3F, import dynamique no-SSR)│
│   Scene3DView · PlcRack3D · FieldDevices3D · Wiring3D · HUD      │
│   scenes/{Conveyor,Tank,Gate,Intersection,Elevator}Scene3D       │
├──────────────────────────────────────────────────────────────────┤
│ store/simulatorStore (Zustand)                                   │
│   project (immuable) · simulator (mutable) · viewMode · version  │
├──────────────────────────────────────────────────────────────────┤
│ lib/simulation   Simulator + plant/ (parties opératives pures)   │
│ lib/hardware     catalogue S7-1200 + adressage des bornes        │
│ lib/plc          adresses, PlcMemory, Program (LADDER), PlcCpu   │
│ lib/examples     projets prêts à l'emploi (2D et 3D)             │
└──────────────────────────────────────────────────────────────────┘
```

## Moteur PLC (`src/lib/plc`)

- **`address.ts`** — parse `I0.0`, `Q1.7`, `M10.3` (bits) et `IW64`, `QW80`, `MW20` (mots 16 bits).
- **`memory.ts`** — `PlcMemory` : zones I, Q, M de 1024 octets ; mots en big-endian comme sur S7.
- **`program.ts`** — modèle LADDER sérialisable :
  - `LogicNode` : `NO`, `NC`, `series` (ET), `parallel` (OU), `compare` ;
  - `OutputNode` : `coil`, `coilNot`, `set`, `reset`, `TON`, `TOF`, `CTU`, `resetCounter`, `move` ;
  - `Rung` = condition + sorties ; `Program` = liste de rungs (équivalent de l'OB1).
- **`cpu.ts`** — `PlcCpu` : mode RUN/STOP, `scan(dtMs)` évalue les réseaux dans l'ordre, écritures
  immédiatement visibles pour les réseaux suivants. Tempos (`T1`…) et compteurs (`C1`…) sont des instances
  nommées dont le bit Q est lisible comme un contact. Erreur d'exécution → STOP + `lastError`.

## Matériel (`src/lib/hardware`)

- `MODULE_CATALOG` : CPU 1211C/1212C/1214C/1215C, SM 1221, 1222, 1223, 1231, 1232.
- `moduleTerminals(module)` calcule les bornes et leurs adresses selon l'emplacement (voir `docs/S7-1200.md`).
- `validateRack()` vérifie : un seul CPU en slot 1, slots uniques, nombre max de SM.

## Simulation (`src/lib/simulation`)

`Simulator.step(dt)` :
1. remet l'image des entrées à zéro puis y écrit le signal de chaque capteur câblé
   (bouton NO/NC, commutateur, potentiomètre) et celui de l'éventuelle partie opérative (`plant.writeSensors`).
   Plusieurs capteurs sur la même entrée = OU ;
2. exécute un cycle CPU ;
3. les actionneurs (voyant, moteur, indicateur) lisent ensuite les sorties via `deviceOutput(id)`, et
   `plant.step(dt, memory)` fait évoluer la physique de la partie opérative.

Les entrées utilisateur (appui sur un bouton…) sont mémorisées par `setDeviceInput(id, value)`.

## UI 2D

- React Flow (`@xyflow/react` v13). Les nœuds/arêtes sont **dérivés** du `Project` à chaque rendu ;
  seules les modifications de position sont renvoyées au store.
- Les poignées des modules ont pour `id` l'adresse de la borne (`I0.0`, `QW96`…). Une connexion
  appareil ↔ borne devient un `Wire { deviceId, address }`. `isValidConnection` vérifie le type (DI/DQ/AI/AQ).
- Rendu temps réel : chaque `tick` incrémente `version` ; les composants qui affichent de l'état
  appellent `useSimulationVersion()` pour se redessiner.

## Vue 3D

Implémentée avec `three` + `@react-three/fiber` + `@react-three/drei` dans `src/components/simulator3d/`,
chargée dynamiquement (`next/dynamic`, `ssr: false`) dans `SimulatorWorkspace` pour ne pas alourdir la vue 2D.
- **Moteur physique pur (`src/lib/simulation/plant/`)** : 5 modèles (`ConveyorPlant`, `TankPlant`, `GatePlant`,
  `IntersectionPlant`, `ElevatorPlant`) sans React ni DOM, configurés par `project.scene3d`. Ils tournent aussi
  bien dans la vue 2D (table de variables, LADDER) qu'en 3D.
- **Rendu 60 FPS sans re-render React** : `PlcRack3D`, `FieldDevices3D`, `Wiring3D` et les scènes 3D lisent
  `useSimulatorStore.getState().simulator` directement dans `useFrame()`. Seul l'overlay `Scene3DHud` (hors `<Canvas>`)
  s'abonne à `useSimulationVersion()`.
- **Bascule 2D / 3D** : un même `Project` et un même `Simulator` restent actifs lors du passage 2D ↔ 3D (et via `?example=<id>&view=3d`).
