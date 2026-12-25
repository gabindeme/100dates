# 100 Dates 💕

Une application web pour gérer et suivre vos idées de dates en couple. Créez des souvenirs, suivez vos réalisations et trouvez l'inspiration pour vos prochains rendez-vous !

## Fonctionnalités

🏠 **Dashboard** - Vue d'ensemble avec statistiques, dernière date réalisée et suggestions aléatoires

❤️ **Nos Dates** - Liste complète de toutes vos idées de dates avec :
- Recherche instantanée
- Filtrage par catégorie et statut
- Tri alphabétique ou par date
- Nombre de résultats affichés (25/50/75/tous)
- Création de nouvelles catégories avec couleur personnalisée

📷 **Souvenirs** - Timeline animée de vos dates réalisées avec :
- Animation au scroll
- Affichage chronologique (plus récent en haut)
- Notes et anecdotes
- Temps relatif ("Il y a 3 jours", etc.)

💑 **À deux** - Chaque compte a ses propres dates, et peut se lier à un partenaire :
- Lien d'invitation à usage unique, valable 7 jours, créé depuis « Mon compte »
- Dates, souvenirs, photos et catégories en commun, modifiables par les deux
- Dissociation possible à tout moment : chacun garde les dates qu'il a créées

## Stack Technique

![MongoDB](https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)

## Prérequis

- [Node.js](https://nodejs.org/) v22+
- [pnpm](https://pnpm.io/) v10+
- [MongoDB](https://www.mongodb.com/) v8+

## Installation

### Backend

```bash
cd server
pnpm install
```

Copier `.env.example` vers `.env`, puis renseigner au moins `SECRET_ACCESS_TOKEN`. Chaque variable y est expliquée.

Firebase est facultatif : sans lui, la connexion Google est désactivée. Les images sont enregistrées dans MongoDB, dans la limite de `MAX_STORAGE_MB`.

### Frontend

```bash
cd client
pnpm install
```

Copier `.env.example` vers `.env`. Sans les variables Firebase, le bouton Google est masqué.

## Démarrage

**Terminal 1 - Backend :**
```bash
cd server
pnpm dev
```

**Terminal 2 - Frontend :**
```bash
cd client
pnpm dev
```

Ouvrir [http://localhost:5173](http://localhost:5173)

Le premier compte créé devient administrateur.

## Idées d'exemple

Pour ajouter une liste d'idées à un compte existant :
```bash
cd server
pnpm seed adresse@exemple.com
```

## Mise en ligne

Le client et le serveur doivent être mis en ligne ensemble.

**Serveur (Render)**, dossier `server`, build `pnpm install && pnpm build`, démarrage `pnpm start` :

| Variable | Valeur |
|----------|--------|
| `MONG_URI` | Adresse de la base MongoDB Atlas. Ne pas en changer la partie entre `/` et `?` : elle désigne la base utilisée |
| `SECRET_ACCESS_TOKEN` | Longue valeur aléatoire |
| `CORS_ORIGIN` | Adresse du site Vercel, sans `/` à la fin |
| `TRUST_PROXY` | `3` (Cloudflare et les relais internes de Render) |
| `FIREBASE_PROJECT_ID` | Identifiant du projet Firebase, pour la connexion Google |

**Client (Vercel)**, dossier `client`, réglé par `client/vercel.json` : `VITE_API_URL` (adresse du serveur Render) et les variables `VITE_FIREBASE_*`. Elles sont lues pendant le build : redéployer après un changement. `VITE_FIREBASE_AUTH_DOMAIN` est l'adresse du site Vercel, pour que Google l'affiche à la connexion : `vercel.json` relaie `/__/auth/` vers Firebase, et `https://<site>/__/auth/handler` doit figurer dans les URI de redirection du client OAuth Google.

Ajouter aussi l'adresse du site aux domaines autorisés de Firebase Authentication.

## Vérifications

```bash
# dans server/
pnpm typecheck && pnpm lint && pnpm test --run

# dans client/
pnpm typecheck && pnpm lint && pnpm build
```

Les tests démarrent leur propre MongoDB en mémoire. Au premier lancement, son binaire est téléchargé (environ 600 Mo).

## Catégories par défaut

- 💕 Romantique (rose)
- 🎭 Culture (violet)
- 🌄 Aventure (orange)
- 🍽️ Gastronomie (jaune)
- ⚽ Sport (vert)
- 🧘 Détente (bleu)

Elles sont communes à tous et non modifiables. Les catégories créées par un utilisateur ne sont visibles que par lui et son partenaire.

## Structure du projet

```
100dates/
├── client/                 # Frontend React + Vite
│   ├── src/
│   │   ├── components/     # Composants réutilisables
│   │   ├── pages/          # Pages (Home, DateIdeas, Souvenirs)
│   │   ├── locales/        # Traductions FR/EN/ES/DE
│   │   └── router/         # Configuration des routes
│   └── ...
└── server/                 # Backend Express
    ├── src/
    │   ├── controllers/    # Logique métier
    │   ├── database/       # Connexion, catégories par défaut, migration
    │   ├── middlewares/    # Auth, permissions, erreurs
    │   ├── models/         # Schémas Mongoose
    │   ├── routes/         # Endpoints API
    │   ├── storage/        # Fichiers : Firebase ou disque
    │   └── validation/     # Schémas des requêtes
    └── tests/
```

## API Endpoints

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/dates` | Liste des dates (filtres, tri, pagination) |
| GET | `/api/dates/stats` | Totaux et dernière date réalisée |
| GET | `/api/dates/suggestions` | Trois idées au hasard |
| POST | `/api/dates/starter` | Ajouter les 100 idées de départ |
| POST | `/api/dates` | Créer une date |
| PUT | `/api/dates/:id` | Modifier une date |
| DELETE | `/api/dates/:id` | Supprimer une date |
| PATCH | `/api/dates/:id/toggle` | Marquer comme réalisée |
| GET | `/api/categories` | Liste des catégories |
| POST | `/api/categories` | Créer une catégorie |
| PUT | `/api/categories/:id` | Modifier une de ses catégories |
| DELETE | `/api/categories/:id` | Supprimer une de ses catégories |
| GET | `/api/couple` | Partenaire et invitation en cours |
| DELETE | `/api/couple` | Se dissocier |
| POST | `/api/couple/invitation` | Créer une invitation (remplace la précédente) |
| DELETE | `/api/couple/invitation` | Annuler l'invitation |
| GET | `/api/couple/invitations/:code` | Voir qui invite (public) |
| POST | `/api/couple/invitations/:code/accept` | Accepter une invitation |

## Auteur

Basé sur le [MERN Boilerplate](https://github.com/teovlt/MERN-BoilerPlate) de [Téo Villet](https://github.com/teovlt).
