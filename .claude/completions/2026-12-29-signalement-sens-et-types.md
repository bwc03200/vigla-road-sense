# Signalement : sens et nouveaux types

- Migration supabase/migrations/20261229185000_hazard_direction_and_types.sql.
  Appliquée sur vigla-test ; PAS sur la base Lovable Cloud (à faire via Lovable).
- Types : route_fermee, patrouilleur, meteo, erreur_carte. Choix Mon sens / Sens inverse.
- Avant migration : les anciens types fonctionnent (sans le sens), les nouveaux affichent « pas encore disponible ».
- Le sens est affiché sur la fiche du signalement ; les alertes ne filtrent pas encore selon le sens.
