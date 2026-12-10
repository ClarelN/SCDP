# Cartographie EIES – Terminal à hydrocarbures SCDP

Carte interactive des stations de mesure de la campagne EIES de Kribi (9–11 juin 2026, M&P Experts) : qualité de l'air (PM2,5, PM10), bruit (Lmax, Leq), gaz et explosivité.


## Utilisation

Site statique, sans étape de build. Ouvrir `index.html` dans un navigateur, ou servir le dossier :

```bash
python3 -m http.server 8000
```

Leaflet et les polices sont embarqués dans `assets/vendor` et `assets/fonts` : seuls les fonds de carte (OpenStreetMap, imagerie Esri) nécessitent une connexion.

Fonctionnalités : filtre par statut, fiche détaillée par station avec jauges mesure/seuil, export CSV (séparateur « ; », compatible Excel FR), lien direct vers une station (`index.html#S4`).

## Structure

```
index.html
assets/
  css/eies.css          styles
  js/eies.js            rendu carte, liste, fiches, export CSV
  js/sites/<site>.js    données de mesure du site
  vendor/leaflet/       Leaflet 1.9.4
  fonts/                Barlow (SIL OFL)
```

## Mettre à jour les données

Les mesures sont dans `assets/js/sites/`, sous forme de plages `[min, max]`. Le statut d'une station (`ok`, `warn`, `alert`, `critical`) reste celui retenu par l'expert ; les dépassements affichés (couleurs des cellules, jauges, ratios) sont calculés à partir des seuils définis en tête de `assets/js/eies.js` :

| Indicateur | Seuil |
| --- | --- |
| PM2,5 | 25 µg/m³ (OMS, 24 h) |
| PM10 | 50 µg/m³ (OMS, 24 h) |
| Leq jour | 55 dB(A) (OMS) |
| Lmax | 70 dB(A) |
| Explosivité | 10 %LEL (alarme IFC/OSHA) |
