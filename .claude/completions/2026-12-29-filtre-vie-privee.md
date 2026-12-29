# Filtre de vie privée renforcé

- **Problème** : `log-privacy.ts` laissait passer `userLat: 46.1`, le JSON échappé et les nombres précis isolés dans le JSON.
- **Correction** : `src/lib/log-privacy.ts`, mêmes formes que le nettoyage de la base.
- **Vérifié** (services simulés) : 4 tests ajoutés à `tests/log-privacy.spec.ts`, envois réels au journal, parcours complet.
- **Effet voulu** : un nombre de 1 à 3 chiffres suivi d'au moins 4 décimales est masqué, même si ce n'est pas une position.
