# Mémoire du projet

Un fait par ligne, avec sa preuve. `node cli/memoire.cjs verif` signale les faits périmés.
Ajouter un fait à chaque décision, bug corrigé ou leçon apprise.

- Ne jamais déconstruire une fonction en ligne [[CLAUDE.md :: NO FEATURE DECONSTRUCTION]]
- Le mode invité garde les données sur l'appareil : le préserver [[src/hooks/useConvoy.ts :: isGuestUser(userId)]]
- Rejoindre un convoi passe par la fonction join_convoy : un non-membre ne peut pas lire la table (bug corrigé) [[src/hooks/useConvoy.ts :: rpc("join_convoy"]]
- Voter sur un danger : viser la contrainte, pas la colonne hazard_id, sinon erreur SQL (bug corrigé) [[drizzle/migrations/0000_fix_hazard_vote_conflict_and_join_convoy.sql :: ON CONFLICT ON CONSTRAINT hazard_votes_unique_user]]
- bun.lock pointe vers un registre privé Lovable : hors Lovable, installer avec npm sans ce fichier [[bun.lock :: europe-west1-npm.pkg.dev]]
- En mode moto, la flèche est la pastille ronde : garder la classe vigla-user-arrow autour de son dessin [[src/lib/cursors.ts :: class="vigla-user-arrow"]]
- La taille du curseur suit le zoom via la propriété CSS scale, pour ne pas écraser la rotation [[src/components/vigla/UserMarker.tsx :: cursorScale(map.getZoom())]]
