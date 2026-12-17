name: "Je veux tester"
about: "Tu veux tester ci-triage sur un vrai run CI ? Dis-nous ton contexte."
title: "[TEST] "
labels: ["test-demand"]
assignees: []
---

## Ton contexte CI

- **Plateforme CI** : GitHub Actions / GitLab CI / Azure Pipelines / Jenkins / autre : ____
- **Format de logs** : JUnit XML / Playwright JSON / TRX / autre : ____
- **Nombre de tests par run** : ____
- **Exemple d'échec récurrent** (message, type, fréquence) : ____

## Ce que tu attendrais de ci-triage

- [ ] Clustering par message d'erreur normalisé
- [ ] Clustering par type d'erreur
- [ ] Sortie SARIF pour intégration CI
- [ ] Gate CI (exit code 1 si nouveaux clusters)
- [ ] Autre : ____

## Contact (optionnel)

- Email public ou GitHub : ____

---

*Ce test de 7 jours est validé si ≥5 clones + 1 retour qualitatif (issue « je veux tester » OU commentaire dev.to pertinent). Sinon, abandon de l'hypothèse.*