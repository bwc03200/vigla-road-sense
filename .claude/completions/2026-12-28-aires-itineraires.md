# Navigation : aires à venir, autres itinéraires, heure d'arrivée
- `rest-areas{,.server,.functions}.ts` + `RestAreasAhead.tsx` : 3 prochaines aires (OSM via Overpass), côté droit de la route uniquement.
- `AlternativeRoutes.tsx` : autres itinéraires pendant la conduite (Valhalla, avec cap). Indisponible si le trajet a des étapes.
- Heure d'arrivée dans le bandeau voiture. Barre Moto : 3 boutons de 36 px.
- Vérifié en simulation (aires et itinéraires fictifs). Non testé : vraies données Overpass/Valhalla, téléphone réel.
- Repéré, non modifié : en Mode Moto, le panneau de limite est en partie caché par le compteur.
