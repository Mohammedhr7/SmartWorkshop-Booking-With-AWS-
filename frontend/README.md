# SmartWorkshop Booking — Frontend

Interface web statique (HTML, CSS, JavaScript vanilla) pour **SmartWorkshop Booking**, conçue pour un hébergement statique sur Amazon S3 / CloudFront et une intégration avec Amazon API Gateway, AWS Lambda et Amazon DynamoDB.

## Palette de couleurs

- **NAVY** : `#083A4F`
- **GOLD** : `#A58D66`
- **AQUA** : `#C0D5D6`
- **TEAL** : `#407E8C`
- **SAND** : `#E5E1DD`

## Structure

- `index.html` — **Page 1 (Accueil)** : Navbar avec logo SmartWorkshop, section Hero (« Découvrez. Apprenez. Réservez. »), présentation du projet, aperçu des places disponibles et bouton **Explorer les ateliers**.
- `pages/workshops.html` — **Page 2 (Ateliers)** : Cartes des ateliers affichant le nom, la date/heure, la description, les places restantes, les filtres et le bouton **Réserver**.
- `pages/booking.html` — **Page 3 (Réservation)** : Formulaire validé (`fullName`, `email`, `workshopId`) avec bouton **Confirmer la réservation** et récapitulatif de l'atelier choisi.
- `pages/result.html` — **Page 4 (Résultat)** : Affiche **Réservation confirmée !** (vert) avec la référence de réservation ou **Désolé, cet atelier est complet (Sold Out) !** (rouge/orange).
- `js/config.js` — Configuration de l'URL de base API Gateway.
- `js/api.js` — Client HTTP (`GET /workshops`, `POST /bookings`) avec mode démonstration local lorsque `API_BASE_URL` est vide.
- `js/app.js` — Rendu DOM, validation du formulaire et logique de navigation.

## Connexion à Amazon API Gateway

Ouvrez `js/config.js` et renseignez `API_BASE_URL` avec l'URL de votre stage API Gateway :

```js
window.SMARTWORKSHOP_CONFIG = {
  API_BASE_URL: "https://votre-api-id.execute-api.region.amazonaws.com/prod",
  ENDPOINTS: {
    WORKSHOPS: "/workshops",
    BOOKINGS: "/bookings"
  },
  REQUEST_TIMEOUT_MS: 10000
};
```
