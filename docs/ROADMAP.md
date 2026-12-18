# Feuille de route

Cocher les cases au fil de l'avancement. Chaque tâche doit arriver avec ses tests (voir AGENTS.md).

## Phase 0 — Initialisation ✅

- [x] Next.js 16 + TypeScript strict + Tailwind 4 + ESLint + Vitest, CI GitHub
- [x] Moteur PLC : adresses I/Q/M, mémoire, LADDER (NO, NC, série, parallèle, comparaison, bobines, S/R, TON, TOF, CTU, MOVE)
- [x] Catalogue S7-1200 (CPU 1211C → 1215C, SM 1221/1222/1223/1231/1232) et adressage automatique
- [x] Appareils : bouton poussoir NO/NC, commutateur, potentiomètre, voyant, moteur, indicateur analogique
- [x] Atelier 2D : câblage par glisser-déposer, RUN/STOP, vue LADDER en ligne, table de variables
- [x] 4 exemples : marche/arrêt moteur, feu tricolore, comptage, supervision analogique avec SM

## Phase 1 — Simulation 2D complète

- [ ] Sauvegarde / chargement du projet (localStorage + import/export fichier JSON)
- [ ] Éditeur LADDER (ajout/suppression de réseaux, contacts, bobines, branches, saisie d'opérandes)
- [ ] Table des mnémoniques (variables API nommées : « Moteur_KM1 » ↔ Q0.0)
- [ ] Instructions : fronts P/N, TP, CTD, CTUD, opérations arithmétiques, NORM_X / SCALE_X
- [ ] Zones mémoire supplémentaires : blocs de données (DB), mots doubles (MD/ID), REAL
- [ ] Édition des propriétés d'un appareil (libellé, NO/NC, couleur) et sélection/suppression au clavier
- [ ] Forçage de variables depuis la table de visualisation
- [ ] Simulation dans un Web Worker si les performances l'exigent
- [ ] Modèles de partie opérative 2D (convoyeur, vérin avec fins de course, cuve avec niveau)
- [ ] Tests E2E Playwright sur les exemples

## Phase 2 — Vue 3D ✅

- [x] Intégrer `three` / `@react-three/fiber` / `@react-three/drei` (chargement dynamique, sans SSR)
- [x] Rendu 3D du rack S7-1200 (CPU + SM) avec LEDs d'état synchronisées
- [x] Bascule 2D / 3D dans l'atelier (même projet, même simulation)
- [x] Scènes d'exemple 3D prêtes à l'emploi :
  - [x] Convoyeur avec détection de pièces et tri
  - [x] Remplissage / vidange de cuve (niveau analogique)
  - [x] Porte de garage / portail (fins de course, sécurité)
  - [x] Feu tricolore de carrefour
  - [x] Ascenseur 3 niveaux

## Phase 3 — Extensions

- [ ] Autres langages : LOG (FBD), SCL (texte structuré)
- [ ] Autres familles d'automates (S7-1500, autres constructeurs)
- [ ] Modules de communication (simulation Modbus/Profinet entre plusieurs CPU)
- [ ] Partage de projets par lien
