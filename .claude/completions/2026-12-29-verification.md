# Vérification automatique (2026-12-29)
- Ajout de `.github/workflows/verif.yml` : types, build, commandes `cli/`. Aucun code de l'appli modifié.
- État constaté (installation npm sans lockfile) : `tsc` OK, build OK.
- Hors contrôle : lint (erreurs de mise en forme Prettier en masse, 23 autres) et tests Playwright (variables Supabase requises).

## Réparation de `vigla-tests.yml`
- Cause : `cache: npm` sans `package-lock.json`.
- Lance seulement les tests sans base ni site en ligne (13). `vigla.spec.ts` attend une base de test séparée.
