# Reprise de trajet après rechargement

- **Problème** : après un rechargement en pleine navigation, le bandeau « Reprendre » n'apparaissait jamais.
- **Causes** : `usePersistActiveNavigation` effaçait la sauvegarde au démarrage, avant sa lecture ; l'itinéraire restauré masquait le bandeau.
- **Correction** : `src/hooks/useNavigationResume.ts` et `src/routes/index.tsx`.
- **Vérifié** (Playwright, services simulés) : reprise, refus, arrêt volontaire, trajet de plus de 30 minutes.
- **Non vérifié** : essai sur un vrai téléphone.
