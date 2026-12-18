# Simulateur PLC

Simulateur web d'automates programmables industriels, en commençant par le **Siemens SIMATIC S7-1200**.
Assemblez un CPU et ses modules d'extension, câblez des boutons, capteurs, voyants et moteurs, puis
regardez votre programme **LADDER** s'exécuter en temps réel. Simulation **2D** aujourd'hui, **3D** demain.

![Atelier 2D](docs/images/simulateur-2d.png)

## Fonctionnalités

- CPU 1211C, 1212C, 1214C, 1215C et modules SM 1221 / 1222 / 1223 / 1231 / 1232, adressage automatique façon TIA Portal
- Câblage par glisser-déposer d'appareils de terrain (bouton NO/NC, commutateur, potentiomètre, voyant, moteur, indicateur)
- Moteur LADDER : contacts, branches, comparateurs, bobines, Set/Reset, TON, TOF, CTU, MOVE
- Mode RUN / STOP, LEDs d'état des voies, vue LADDER en ligne, table de variables
- Exemples prêts à l'emploi : marche/arrêt moteur, feu tricolore, comptage de pièces, supervision analogique

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # lint + typecheck + tests
```

## Déploiement

Le projet se déploie tel quel sur [Vercel](https://vercel.com) : importer le dépôt, framework « Next.js »
détecté automatiquement, aucune variable d'environnement requise.

## Documentation

- [AGENTS.md](AGENTS.md) — conventions et guide pour contribuer (humains et agents IA)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — organisation du code
- [docs/ROADMAP.md](docs/ROADMAP.md) — feuille de route (2D → 3D)
- [docs/S7-1200.md](docs/S7-1200.md) — hypothèses matérielles

## Avertissement

Projet pédagogique indépendant, non affilié à Siemens. SIMATIC, S7-1200 et TIA Portal sont des marques de Siemens AG.
