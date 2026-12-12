# VeloTrack — résumé technique pour reprendre le projet

Version du code décrite : **2026-12-12-l** (affichée en bas de la fenêtre « Boucle dessin »).
À joindre dans le nouveau fil : ce document **et** le fichier `index.html` actuel (à télécharger depuis le dépôt GitHub, bouton « Raw » / « Download »).

## 1. Contexte et utilisateur
- Application web de cyclisme (vélo de route, France, région de Cambrai), en **français**.
- L'utilisateur n'est **pas développeur** : il faut des instructions **concrètes, pas à pas**, et un fichier livré prêt à publier (remplacement de `index.html`).
- Il teste sur téléphone Android (Chrome / PWA installée) et sur tablette ; il envoie des captures d'écran pour signaler les problèmes.

## 2. Publication
- Hébergement : **GitHub Pages**, dépôt public `Velotrack` du compte `acdchauwin-bip`.
  Adresse : `https://acdchauwin-bip.github.io/Velotrack/`
- Fichiers à la racine du dépôt (à plat, sans dossier) :
  `index.html`, `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`
- Mise à jour : sur GitHub, onglet **Code** → **Add file** → **Upload files** → glisser `index.html` (même nom) → **Commit changes**. Le site se met à jour en 1 à 3 minutes.
  - Si « Processing your files » reste bloqué : changer de navigateur, ou ouvrir `index.html` dans GitHub → crayon → coller le contenu.
- `sw.js` (service worker) : fichiers de l'appli en **réseau d'abord** (`fetch(..., {cache:'no-cache'})`), cache de secours hors ligne ; bibliothèques CDN en cache d'abord. Cache nommé `velotrack-v2`. Recharge la page une fois quand une nouvelle version s'installe.
- Vérifier la version déployée : ouvrir « Boucle dessin » → bas de la fenêtre.
- Ne **pas** effacer les données du site : segments, traces et itinéraires enregistrés sont en `localStorage` (clés `velotrack_saved_routes_v1`, `velotrack_segments_v1`, `velotrack_ridden_v1`, `velotrack_tiles_v1`).

## 3. Architecture
- **Un seul fichier HTML** (`index.html`, ~180 Ko) : HTML + CSS + JavaScript inline, sans build.
- Bibliothèques par CDN : Tailwind (play CDN), **Leaflet 1.9.4**, Lucide (icônes), JSZip.
- Objet global `state` (routes, `activeRouteIndex`, `riddenGridIndex`, `stravaSegments`, `loopRoutingMode` 'quiet'|'balanced', `artShape/artKm/artRotation`, etc.).
- Services externes (tous sans clé) :
  - Tuiles : OSM France (défaut), OSM, CyclOSM, OpenTopoMap (**CARTO Voyager supprimé : clé API exigée**).
  - Routage : **Valhalla** public `https://valhalla1.openstreetmap.de` (`/route`, `/trace_attributes`).
  - Météo / vent / altitude : Open-Meteo.
  - Ronds-points : **Overpass** (`overpass-api.de`).
- Pas de connexion possible à Garmin Connect (API « Courses » réservée aux entreprises approuvées) : export GPX + import manuel sur connect.garmin.com (Entraînement → Parcours → Importer).

## 4. Fonctions principales (noms dans le code)
- **Boucle automatique** : `generateSmartLoops` (3 variantes), `fetchValhallaRoute`, `buildRouteObject`, `displayRouteOnMap`, `renderRouteCard`.
- **Boucle dessin** (forme tracée sur la carte) : `ART_SHAPES` (cœur, étoile, cercle, carré, triangle, losange, fleur, infini, poisson, flèche, éclair, maison), `generateArtLoop`, `fetchValhallaArt` / `valhallaCall`, `artScore` (fidélité %), demande en texte via `parseArtRequest`. Forme idéale en pointillés violets.
- **Import** : `handleUniversalFileUpload` ; décodeur **FIT** maison (`parseFitFileBuffer`, messages 150 segment_point, 20 record, 32 course_point, 142 segment_lap, champs développeur, en-têtes compressés) ; GPX, KML/KMZ, GeoJSON, ZIP (Statshunters).
- **Segments** : détection sur le parcours (`detectStravaSegmentsAlongRoute`, ≥ 80 % à 30 m, bon sens), affichage `renderStravaSegmentsLayer`.
- **Traces / nouvelle route** : `classifyRiddenSegments` (vert épais = nouvelle, gris fin = déjà roulée, lissage 100 m / 50 m).
- **Vent** : `renderRouteWindMarkers`, `windEffectForBearing` (dos / côté / face / calme < 6 km/h).
- **Revêtement** : `detectRouteSurfaces` (trace_attributes, tronçons marron pointillés), bouton « Éviter » = `rerouteAvoidingUnpaved`.
- **Ronds-points à contresens** : `detectWrongWayRoundabouts` (anneau OSM fermé, sens légal = ordre des nœuds), tronçons rouge pointillé, **correction automatique** (3 essais max) pour les boucles/dessins générés.
- **Nettoyage** : `removeShortSpurs` (antennes < 120 m), `removeRetracedExcursions` + `cleanOutAndBacksFromCoords` (bouton « Sans A/R »).
- **GPX** : `buildRouteGpx` (GPX 1.1 avec `xmlns`, Douglas-Peucker 0,6 m → ≤ 5 000 points), `exportActiveRouteGpx`, `shareActiveRouteGpx` (Web Share).
- **Heure de départ & météo** (bloc « Heure de départ » de la fiche) : `fetchRouteForecast` (Open-Meteo horaire 3 jours + lever/coucher du soleil, au point de départ, cache 30 min), `wxAt` (interpolation), `routeSamples` (points tous les 1 km avec cap), `scoreDeparture` (note /100 : pluie, effort dû au vent ∝ (v + vent)², rafales, température, nuit), `computeDepartureOptions` (« maintenant » + 29 heures), `renderDepartureBox` (graphique en barres cliquables, meilleur départ ⭐), `setDepartureTs` / `setDepartureBest` / `updateAvgSpeed` (vitesse moyenne 12–40 km/h, mémorisée `velotrack_speed_v1`). Choisir une heure applique le vent (milieu de sortie) et la pluie (max pendant la sortie) aux flèches du parcours, à la pastille vent et au bloc pluie ; toucher la pastille vent revient aux conditions actuelles (`departureTs = null`).
- **Street View** : `toggleStreetViewMode` (aperçu iframe non officiel + lien `map_action=pano`).
- **Menu « ••• »** : imports, Street View, **Traces** et **Segments** (déplacés depuis la barre), tuiles Statshunters, fond de carte, traceur manuel. Barre du haut : Boucle Auto, Mes itinéraires, Tracer, GPS.
- Au démarrage : **traces et segments masqués**.

## 5. Règles de routage (décisions prises)
- `bicycle_type: 'Road'`, `avoid_bad_surfaces: 1.0` (assoupli à 0.9 si le serveur refuse, puis mémorisé).
- `use_roads` : mode « calme » 0.4 (dessin 0.45), « équilibré » 0.65 — relevé après des tracés sur pistes cyclables / chemins non revêtus et ronds-points parcourus à contresens.
- Dessin : points « through » (sans demi-tour), paquets de 16 points ; **repli** : tous « break » → paquets plus petits si la limite de points est signalée → tronçon par tronçon ; messages d'erreur réels du serveur affichés ; au plus 3 variantes, ~2 min maximum.
- Recalcul (« Éviter ») : `exclude_locations` cumulés (≤ 40), points de passage tous les 2 km, **jamais à moins de 150 m d'un rond-point**.

## 6. Historique des correctifs notables
- Cartes vides : `referrer=no-referrer` bloquait tile.openstreetmap.org → `strict-origin-when-cross-origin` + `referrerPolicy` sur les tuiles.
- Import FIT des segments : mauvais champs lat/lon (segment_point = champs 1 et 2) et champs développeur non sautés.
- GPX refusé par Garmin : espace de noms GPX 1.1 manquant, trop de points.
- Ronds-points abîmés : ancien nettoyage d'allers-retours (35 m) détruisait les arcs ; GPX trop simplifié.
- Antennes autour des ronds-points : points de passage posés sur une branche latérale.
- « Sans A/R » sans effet avec des points irréguliers → détection par retracé (`removeRetracedExcursions`) + garde-fou (rien si < 30 % du parcours resterait).

## 7. Limites connues / non vérifié
- Tout a été testé avec des **faux serveurs** (scripts Node + `vm`) et des captures de l'utilisateur ; **pas** avec le vrai Valhalla/Overpass depuis l'environnement de développement (pas d'accès réseau).
- Dépend de `trace_attributes` (Valhalla public) et d'Overpass : si indisponibles, l'analyse affiche « indisponible » et le reste fonctionne.
- Détection des contresens : seulement les anneaux OSM **fermés** ; un rond-point découpé en plusieurs voies est ignoré. Une piste cyclable bidirectionnelle légale autour d'un rond-point peut être signalée.
- Street View intégré : adresse `output=svembed` non officielle (le bouton orange « Ouvrir dans Google Maps » est la solution sûre).
- Garmin Connect : consignes de ronds-points générées par Garmin lui-même à partir du tracé.

## 8. Pistes possibles
- Heure de départ : météo prise au point de départ seulement (pas le long du parcours) ; relief non pris en compte dans la durée ; idée : filtre « pas de nuit », choix du jour, lien avec la génération de boucles.
- Étendre la détection aux ronds-points découpés (ajustement de cercle sur chaque voie).
- Plus de formes de dessin (lettres, initiales), poids de fidélité réglable.
- Option « éviter les pistes cyclables » dans l'interface, curseur sur `use_roads`.
- Aperçu Street View fiable avec une clé gratuite « Maps Embed API ».

## 9. Méthode de travail utilisée
- Modifier `index.html` par scripts Python (remplacements exacts avec vérification du nombre d'occurrences), vérifier la syntaxe (`node --check` sur le script extrait), tester les fonctions dans un contexte Node `vm` avec stubs (`L`, `document`, `fetch`).
- Chaque livraison : numéro de version `APP_VERSION` incrémenté, un seul fichier `index.html` à envoyer (+ `sw.js` seulement si modifié).
