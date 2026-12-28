# Carte au démarrage : position de l'utilisateur au lieu de Paris
- `src/lib/last-position.ts` (nouveau) : dernière position GPS mémorisée sur l'appareil (localStorage), pour la vue initiale seulement.
- `MapView.tsx` : vue initiale = position actuelle, sinon dernière connue, sinon France entière.
- `useGeolocation.ts` : premier point rapide (`getCurrentPosition`) et mémorisation.
- Vérifié avec un GPS simulé (1re ouverture, GPS actif, réouverture sans point). Non testé sur téléphone.
