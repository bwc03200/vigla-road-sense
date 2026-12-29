# Panneau Filtres au premier plan

- **Problème** : Domicile, Travail et Itinéraire recouvraient le panneau Filtres sur petit écran.
- **Correction** : `src/components/vigla/HazardFilters.tsx`, `z-[750]` quand le panneau est ouvert, hauteur limitée et défilement.
- **Vérifié** (services simulés) : écrans 390 × 844 et 390 × 667, avant et après, parcours complet.
