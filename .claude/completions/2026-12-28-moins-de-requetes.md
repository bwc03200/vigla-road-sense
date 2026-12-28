# Moins de requêtes Supabase (2026-12-28)

- `useHazards` : rechargement complet toutes les 2 min au lieu de 30 s (le temps réel reste actif).
- `useOfficialRadars` : cache local utilisé pendant 7 jours sans relire la base.
- Vérifié : build OK (dépendances installées depuis npm public, sans bun.lock), tsc sans erreur.
- Non fait : tests Playwright, essai en conditions réelles.
