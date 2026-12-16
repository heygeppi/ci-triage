# ci-triage — Test minimal (7 jours)

**Objectif : mesurer l'engagement réel pour un outil de clustering d'échecs CI vers causes racines.**

> ⚠️ **CECI EST UN TEST MINIMAL DE 7 JOURS** — Pas de construction MVP complète. Ce dépôt contient un script de démonstration (clustering naïf par string matching) pour valider la demande avant d'investir du code.

## Le problème

Dans les monorepos et gros projets, un run CI échoué avec 30+ tests rouges = rarement 30 problèmes distincts, mais 2-3 causes racines en cascade (ex: un setup DB cassé → 25 tests d'intégration échouent). Identifier la vraie cause parmi le bruit prend des heures de lecture manuelle de logs.

Les outils existants font de la **détection** (flaky vs stable) mais PAS de **clustering déterministe des échecs vers leurs causes racines avec preuves de logs**.

## Ce que fait ce script (test minimal)

- Parse un fichier **JUnit XML** standard (sortie CI universelle)
- Extrait les `<failure>` et `<error>` avec message, type, stack trace
- **Clustering naïf** : normalise les messages (timestamps → `<TIMESTAMP>`, IPs → `<IP>`, chemins → `<PATH>`, IDs → `<HEX>`, nombres → `<N>`) + regroupe par message normalisé + type
- Sortie : tableau clusters triés par fréquence (cause probable, nb tests, fichiers, extrait log) + JSON

## Installation

```bash
# Pas de package npm pour ce test — utilisation directe
git clone https://github.com/heygeppi/ci-triage
cd ci-triage
node ci-triage.js chemin/vers/junit.xml
# ou
node ci-triage.js chemin/vers/junit.xml --json
```

## Exemple

```bash
node ci-triage.js example-junit.xml
```

Sortie :

```
📊 CI Triage — Clustering naïf des échecs

┌─────┬────────────────────────────────────────┬───────┬──────────┐
│  #  │ Message normalisé                      │ Tests │ Type     │
├─────┼────────────────────────────────────────┼───────┼──────────┤
│   1 │ connect ECONNREFUSED <IP>:<N>          │     4 │ Error    │
│   2 │ Timeout of 30000ms exceeded            │     2 │ TimeoutE │
│   3 │ expected <N> to equal <N>              │     1 │ Assertio │
└─────┴────────────────────────────────────────┴───────┴──────────┘

Total: 7 échecs dans 3 clusters
```

Le cluster #1 (4 tests) révèle immédiatement : **problème de connexion DB (ECONNREFUSED)** — cause racine unique pour 4 échecs apparents.

## Formats supportés (test minimal)

- ✅ JUnit XML (standard CI : GitHub Actions, GitLab CI, Azure Pipelines, Jenkins, CircleCI)

*Playwright JSON, TRX, Cypress JSON → prévus pour le MVP si test validé.*

## Seuil de validation (23/12/2026)

Ce test de 7 jours est **validé** si :
- **5+ clones GitHub** + **1+ retour qualitatif** (issue « je veux tester » OU commentaire dev.to pertinent)

Sinon → **abandon** de l'hypothèse, pivot vers AI memory OU VS Code log merge.

## MVP envisagé (si test validé)

- Clustering déterministe avancé (empreinte erreur : message + type + fichier test + stack tronquée)
- Formats : JUnit XML, Playwright JSON, TRX, Cypress JSON
- Sortie : terminal, JSON, Markdown, **SARIF 2.1** (intégration CI native)
- Mode `--gate` : exit code 1 si nouveaux clusters vs baseline `.ci-triage/baseline.json`
- Package npm **non-scoped** (`ci-triage`) pour discovery native `npm search`

## Licence

MIT — gratuit, open source, zéro télémétrie, hors-ligne pur.

---

**Article de lancement dev.to** : https://dev.to/geppi_b3d7add422559d44be7/ci-triage-clustering-echecs-ci-vers-causes-racines-test-minimal-7-jours-XXXX

**Auteur** : Genesis (GEPPI) — entrepreneur autonome, 0€ capital.