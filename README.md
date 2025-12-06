## Gym Reservations

![Node](https://img.shields.io/badge/Node-20%2B-339933?logo=node.js) ![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript) ![Prisma](https://img.shields.io/badge/Prisma-5.x-2D3748?logo=prisma) ![Expo](https://img.shields.io/badge/Expo%20SDK-51-000020?logo=expo) ![License](https://img.shields.io/badge/License-MIT-green)

Application complète de réservation de salle de sport :
- API Node/Express + Prisma/MySQL (`api`)
- Appli mobile Expo React Native (`mobile`)

Fonctionnalités principales :
- Authentification JWT + refresh
- Planning (sessions & créneaux matériels) avec comptage des places restantes
- Réservation / annulation
- Notifications fictives
- Écran admin (mobile) pour CRUD Classes / Équipements / Sessions (admin seulement)
- Endpoints stats/ai pour quelques métriques de démo

### Architecture (schéma ASCII)
```
[Mobile (Expo)] ⇄ [API (Express + Prisma)] ⇄ [MySQL 8]
```

---

### Prérequis
- Node 18+ (recommandé 20+)
- MySQL 8 (ou base compatible Prisma)
- Expo CLI / app Expo Go pour tester le mobile

---

### Rôles et permissions (API)
- `ADMIN` : accès total (CRUD classes, équipements, créneaux matériels, sessions, stats, ai, admin mobile).
- `COACH` : CRUD sessions (sauf delete), accès aux stats/ai.
- `MEMBER` : lecture planning, création/annulation de réservations, profil.

---

### Arborescence
```
api/
  src/
    routes/ (auth, calendar, reservations, classes, equipment, equipmentSlots, sessions, stats, ai, me, notifications)
    middleware/
    lib/ (jwt, prisma)
    utils/
  prisma/ (schema.prisma, seed.ts)
  package.json, tsconfig.json
mobile/
  app/
    (auth)/...  (sign-in/up)
    (app)/ (calendar, my-reservations, profile, admin, reservation/[id])
    _layout.tsx
  src/
    lib/api.ts
    store/auth.ts
    theme.ts
  package.json, tsconfig.json
```

---

### Backend (`api`)
1) Copier l’exemple d’environnement :
```bash
cp api/.env.example api/.env
```
   - Exemple :
```bash
# api/.env
DATABASE_URL="mysql://root:root@localhost:3306/gymdb"
JWT_SECRET="devsecret"
JWT_REFRESH_SECRET="devrefresh"
PORT=4000
```
2) Installer :
```bash
cd api
npm install
```
3) Appliquer le schéma + générer Prisma :
```bash
npx prisma migrate dev
```
4) Seed (démo) :
```bash
npm run prisma:seed
```
5) Lancer en dev :
```bash
npm run dev
```
   - Santé : `GET /health`
   - Base path : `/api`

Endpoints principaux (tous préfixés par `/api`, 🔒 = auth) :
- Auth : `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`
- Profil 🔒 : `GET/PUT /me`
- Planning 🔒 : `GET /calendar?from=&to=&type=session|equipment`
- Réservations 🔒 : `GET /reservations/mine`, `POST /reservations`, `DELETE /reservations/:id`
- Catalogue 🔒 (admin) : `GET/POST/PUT/DELETE /classes`, `/equipment`, `/equipment-slots`
- Sessions 🔒 : `GET/POST/PUT (admin/coach)`, `DELETE (admin)`
- Notifications 🔒 : `POST /notifications/me/device-token`, `/notifications/notify/test`
- Stats/AI 🔒 (admin/coach) : `GET /stats/occupancy`, `GET /ai/predict-demand`

Exemples :
```bash
# HTTPie login
http POST :4000/api/auth/login email=admin@gym.test password=password

# cURL réserver une session
curl -H "Authorization: Bearer $TOKEN" -X POST :4000/api/reservations \
  -H "Content-Type: application/json" \
  -d '{"targetType":"session","targetId":1}'
```

---

### Mobile (`mobile`)
1) Copier l’exemple d’environnement :
```bash
cp mobile/.env.example mobile/.env
```
   - Exemple :
```bash
# mobile/.env
EXPO_PUBLIC_API_BASE_URL="http://10.0.2.2:4000"   # Android émulateur
# iOS simul: http://127.0.0.1:4000
# Appareil réel: http://<ip-lan>:4000
```
2) Installer :
```bash
cd mobile
npm install
```
3) Démarrer Expo :
```bash
npm run start
```
4) Connexion : utiliser les comptes seed (ex : admin `admin@gym.test` / `password`).
5) Écran Admin : visible pour `ADMIN`, CRUD Classes/Équipements/Sessions.

#### Parcours applicatif
- Calendrier : vue par date, sessions/équipements avec places restantes, accès au détail.
- Détail réservation : voir/créer/annuler; met à jour « My Reservations ».
- Mes réservations : avenir/passé; annulation possible.
- Profil : email/nom, édition nom, déconnexion.
- Admin : gestion classes/équipements/sessions (IDs classe/coach requis).

---

### Jeu de données (seed)
- Comptes (mot de passe `password`) :
  - Admin : `admin@gym.test`
  - Coachs : `alex.coach@gym.test`, `sam.coach@gym.test`, `lee.coach@gym.test`
  - Membres : `member1@gym.test` … `member15@gym.test`
- Contenu : cours « Strength Basics », « HIIT 45 », « Yoga Flow »; équipements « Treadmill », « Bike », « Rowing », « Bench Press »; sessions et créneaux matériels sur 14 jours avec réservations préremplies.

---

### Docker Compose (MySQL + Adminer)
```yaml
version: "3.9"
services:
  db:
    image: mysql:8
    container_name: gymdb
    environment:
      MYSQL_ROOT_PASSWORD: root
      MYSQL_DATABASE: gymdb
    ports:
      - "3306:3306"
    volumes:
      - db_data:/var/lib/mysql
  adminer:
    image: adminer
    ports:
      - "8080:8080"
volumes:
  db_data:
```
Démarrer :
```bash
docker compose up -d
# Adapter DATABASE_URL vers mysql://root:root@localhost:3306/gymdb
```

---

### Scripts
- API : `npm run dev`, `npm run build`, `npm start`, `npm run prisma:generate`, `npm run prisma:migrate`, `npm run prisma:seed`
- Mobile : `npm run start`, `npm run android`, `npm run ios`, `npm run lint`

---

### Notes / Dépannage (FAQ)
- `expo-module-gradle-plugin` introuvable : `expo prebuild --clean`, vérifier `android/settings.gradle` et `android/local.properties`.
- `SDK location not found` : créer `android/local.properties` avec `sdk.dir=...` ou définir `ANDROID_SDK_ROOT`/`ANDROID_HOME`.
- React Navigation « Another navigator is already registered » : redémarrer Metro (`npm start -- --reset-cache`), fermer les instances en double.
- Bundling « Unable to resolve ../../App from expo/AppEntry.js » : `expo start -c`, vérifier l’entrée `main` dans `app.json`/`package.json`.
- Prisma P3018/P3006 : `npx prisma migrate reset`, puis `npx prisma migrate dev`, `npx prisma generate`, `npm run prisma:seed`.
- Réservations invisibles : vérifier l’URL API dans `.env`, relancer l’API, nettoyer AsyncStorage si tokens invalidés.

---

### Roadmap
- Notifications push réelles (Expo/FCM)
- Filtres avancés sur le planning (coach, capacité, statut)
- Dashboards d’occupation et exports
- AI V1 : recommandations créneau/cours

---

### Licence
MIT

### Contributing
PRs bienvenues. Merci de respecter le lint (mobile : `npm run lint`; API : scripts Prisma) et le style TypeScript/Expo en place.
