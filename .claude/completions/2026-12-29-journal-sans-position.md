# Journal d'erreurs sans position

- **Problème** : `client_error_logs` recevait la zone affichée (`bbox`) des utilisateurs, même sans compte.
- **Correction** : `src/lib/log-privacy.ts` filtre tout ce que `src/lib/logger.ts` envoie (clés de position, coordonnées dans les textes, paramètres d'URL). `traffic-signals.ts` n'envoie plus la zone.
- **Vérifié** (services simulés) : `tests/log-privacy.spec.ts`, parcours complet, contenu réel des envois au journal.
- **Reste à faire** : les lignes déjà enregistrées en base n'ont pas été modifiées.
