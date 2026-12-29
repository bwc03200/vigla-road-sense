# Carte sombre vectorielle

Retour : « Mode sombre ne fonctionne pas très bien » (le filtre d'inversion faisait disparaître les petites routes).

- `DarkBasemap.tsx` + `lib/dark-map-style.ts` : fond vectoriel OpenFreeMap (sans clé) via maplibre-gl, chargé seulement en mode sombre.
- Le filtre sur les tuiles raster reste en secours (chargement, hors ligne, serveur indisponible, pas de WebGL).
- Carte claire inchangée. `minZoom`/`maxZoom` posés sur la carte (identiques à ceux des tuiles).
- Dépendances : maplibre-gl 5.24.2, @maplibre/maplibre-gl-leaflet 0.1.4.
- Vérifié avec des tuiles factices seulement (l'environnement bloque OpenFreeMap). Rendu réel et libellés à contrôler après publication.
- Le cache hors ligne du service worker ne couvre pas les tuiles vectorielles.

## Retour utilisateur : « Trop sombre, illisible »
Fond passé en bleu-gris plus clair, routes plus larges et plus claires, noms plus grands.
