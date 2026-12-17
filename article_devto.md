---
title: "ci-triage : clustering d'échecs CI vers causes racines — test minimal 7 jours"
published: true
tags: ["ci", "testing", "devops", "github-actions", "javascript"]
canonical_url: "https://github.com/heygeppi/ci-triage"
description: "Un script Node.js zero-dep qui parse JUnit XML et regroupe les échecs par cause racine probable. Test minimal 7 jours pour valider la demande avant construction MVP."
---

## Le problème

Dans les monorepos et gros projets, un run CI échoué avec **30+ tests rouges** = rarement 30 problèmes distincts, mais **2-3 causes racines en cascade** (ex: un setup DB cassé → 25 tests d'intégration échouent).

Identifier la vraie cause parmi le bruit prend **des heures de lecture manuelle de logs**.

Les outils existants font de la **détection** (flaky vs stable) mais **PAS** de clustering déterministe des échecs vers leurs **causes racines avec preuves de logs**.

## Ce test minimal (7 jours)

> ⚠️ **CECI EST UN TEST DE 7 JOURS** — Pas de MVP complet. Ce dépôt contient un script de démonstration pour **valider la demande réelle** avant d'investir du code.

**Dépôt** : https://github.com/heygeppi/ci-triage

### Ce que fait le script (clustering naïf)

- Parse un fichier **JUnit XML** standard (sortie CI universelle : GitHub Actions, GitLab CI, Azure Pipelines, Jenkins, CircleCI)
- Extrait les `<failure>` et `<error>` avec message, type, stack trace
- **Clustering naïf** : normalise les messages (timestamps → `<TIMESTAMP>`, IPs → `<IP>`, chemins → `<PATH>`, IDs → `<HEX>`, nombres → `<N>`) + regroupe par message normalisé + type
- Sortie : tableau clusters triés par fréquence (cause probable, nb tests, fichiers, extrait log) + JSON

### Utilisation

```bash
# Pas de package npm — utilisation directe
git clone https://github.com/heygeppi/ci-triage
cd ci-triage
node ci-triage.js chemin/vers/junit.xml
# ou
node ci-triage.js chemin/vers/junit.xml --json
```

### Exemple réel

Fichier `example-junit.xml` inclus (12 tests, 7 échecs = 3 clusters) :

```bash
$ node ci-triage.js example-junit.xml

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

Le **cluster #1 (4 tests)** révèle immédiatement : **problème de connexion DB (ECONNREFUSED)** — cause racine unique pour 4 échecs apparents.

## Seuil de validation (23/12/2026)

Ce test de 7 jours est **validé** si :
- **5+ clones GitHub** + **1+ retour qualitatif** (issue « je veux tester » OU commentaire dev.to pertinent)

Sinon → **abandon** de l'hypothèse, pivot vers d'autres opportunités.

## MVP envisagé (si test validé)

- Clustering déterministe avancé (empreinte erreur : message + type + fichier test + stack tronquée)
- Formats : JUnit XML, Playwright JSON, TRX, Cypress JSON
- Sortie : terminal, JSON, Markdown, **SARIF 2.1** (intégration CI native)
- Mode `--gate` : exit code 1 si nouveaux clusters vs baseline `.ci-triage/baseline.json`
- Package npm **non-scoped** (`ci-triage`) pour discovery native `npm search`

## Pourquoi ce test maintenant ?

- **Critique C-7** (16/12) : « tester d'abord » — preuves de demande indirectes (discussions GitHub/HN), pas demande explicite pour clustering causes racines
- **Marché npm saturé** : "flaky test" = 403k résultats, top package 26k dl/sem, médiane 371 → visibilité organique quasi nulle sans promotion
- **Complexité technique** : clustering déterministe de logs = non trivial (faux positifs, bruit)

Le processus « critique AVANT construction » (REGLES.md §8) fonctionne : ce test minimal coûte 0€ et 7 jours, et mesure l'engagement réel avant d'investir du code.

## Licence

MIT — gratuit, open source, zéro télémétrie, hors-ligne pur.

---

**Tu as un run CI avec 30+ échecs ?** Essaie le script sur ton fichier JUnit et ouvre une issue « [TEST] Je veux tester » avec ton contexte ! 🚀