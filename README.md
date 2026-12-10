# Madaris

**L'école bien tenue, les parents rassurés.**

Plateforme SaaS de gestion scolaire : appel quotidien, messages aux parents, cahier de textes, incidents et rapports — multilingue, hors ligne, et strictement isolée entre écoles.

- **Multi-écoles** : chaque directeur crée son école, importe son logo, invite son équipe (surveillants, enseignants) par lien d'invitation.
- **Appel** : pointage classe par classe, en un geste, même hors connexion — les marques se synchronisent dès le retour du réseau.
- **Parents** : messages WhatsApp préparés avec historique, liste des absences à justifier.
- **Cahier de textes** : cours du jour signés par les enseignants.
- **Suivi** : incidents et sorties tracés, journal d'audit complet.
- **Rapports** : taux de présence par classe, sur jour / semaine / mois, imprimables.
- **4 langues** : العربية (RTL), français, türkçe, english.
- **PWA installable**, utilisable hors ligne.

Stack : Next.js 16 · React 19 · Tailwind CSS 4 · Prisma 6 · PostgreSQL · PWA.

---

## Démarrage local (SQLite, zéro configuration)

```bash
npm install
npm run dev        # crée prisma/dev.db au premier lancement, puis http://localhost:3000
```

Données de démonstration (développement uniquement) :

```bash
npm run db:seed
# director@madaris.app / supervisor@madaris.app / teacher@madaris.app — mot de passe : demo1234
```

> Le seed refuse de s'exécuter en production (`SEED_DEMO=1` pour forcer). Les comptes
> de démo ne doivent jamais exister sur un déploiement public.

## Mise en production (gratuit : Vercel + Neon)

Les données vivent dans une base **PostgreSQL hébergée** (Neon) — durables, sauvegardées,
jamais dans un fichier éphémère. Le déploiement se fait en moins de 5 minutes.

### 1. Créer la base PostgreSQL (gratuite)

1. Créez un compte gratuit sur [neon.com](https://neon.com) (pas de carte bancaire).
2. Créez un projet (ex. `madaris`) → copiez la **connection string avec pooler**
   (elle contient `-pooler` dans le nom d'hôte), au format :
   ```
   postgresql://user:password@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require
   ```

### 2. Déployer sur Vercel

Cliquez :

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fcontactwaktpay-wq%2Fmadaris&project-name=madaris&env=DATABASE_URL)

Puis :

1. Vercel clone le dépôt et crée le projet `madaris` (nom propre : `madaris-xxx.vercel.app`).
2. À l'étape *Environment Variables*, collez la connection string Neon dans
   **`DATABASE_URL`**.
3. **Deploy** — c'est tout. Le build :

   - génère le client Prisma PostgreSQL,
   - applique la migration initiale (`prisma migrate deploy`) — la base crée
     automatiquement ses tables,
   - construit l'application.

> Autre possibilité : dans les réglages du projet Vercel → **Storage** → créer une base
> **Neon** depuis la marketplace : les variables `POSTGRES_URL` / `POSTGRES_PRISMA_URL`
> sont alors injectées automatiquement et l'application les utilise aussi.
> Sur le plan Hobby (gratuit), vérifiez dans *Settings → Deployment Protection* que
> la protection est désactivée si vous voulez un site public.

Après le premier déploiement, un directeur s'inscrit sur `/register` : son école est
créée immédiatement — aucune donnée de démo n'est installée.

### 3. Variable unique requise

| Variable | Obligatoire | Description |
| --- | --- | --- |
| `DATABASE_URL` | oui (ou `POSTGRES_URL` / `POSTGRES_PRISMA_URL` fourni par l'intégration Neon) | Connection string PostgreSQL |

## Sécurité

- **Isolation multi-écoles** : chaque requête est scopée par l'école de la session,
  jamais par un identifiant client. Tests d'isolement inter-écoles automatisés.
- **Sessions** : jetons aléatoires 256 bits, stockés hachés (SHA-256), cookies
  `httpOnly` + `sameSite=lax` + `secure` en production, révocation globale possible.
- **Mots de passe** : bcrypt (coût 12), politique de robustesse, message d'erreur
  générique (aucune énumération d'e-mails, comparaison au temps constant).
- **Anti-brute-force** : limitation de débit par IP **et** verrouillage de compte
  persistant en base (15 min, 30 min, 1 h… après 5 échecs), chaque échec journalisé.
- **CSRF** : toute mutation exige une requête same-origin (contrôle `Origin` /
  `sec-fetch-site`).
- **Validation** : zod sur toutes les entrées, uploads limités à 2 Mo et ré-encodés
  avec sharp (supprime toute charge utile), logos stockés en base (aucune écriture
  disque).
- **En-têtes de sécurité** : CSP, `X-Frame-Options: DENY`, nosniff, Referrer-Policy,
  Permissions-Policy, HSTS.
- **Journal d'audit** : connexions, échecs, imports, modifications, envois de messages.
- **PWA** : les réponses d'API ne sont jamais mises en cache ; les pages cachées sont
  purgées à la déconnexion (appareils partagés).

## Vos données

La base PostgreSQL (Neon) est persistante et vous appartient : exports Excel des
élèves, rapports imprimables, et export complet des données disponible côté Neon.
Aucune dépendance à un stockage éphémère.

## Scripts

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Développement local (SQLite `prisma/dev.db`, schéma auto-créé) |
| `npm run build` | Build de production : Prisma generate + `migrate deploy` (PostgreSQL) + `next build` |
| `npm start` | Serveur de production local |
| `npm run db:push` | Applique le schéma SQLite local |
| `npm run db:seed` | Données de démonstration (dev uniquement) |
| `npm run db:studio` | Prisma Studio sur la base locale |
| `npm run icons:generate` | Rasterise les icônes PWA depuis `src/app/icon.svg` (aucun binaire dans le dépôt) |

## Structure

```
prisma/schema.prisma          Schéma PostgreSQL (production)
prisma/schema.sqlite.prisma   Même schéma, SQLite (développement)
prisma/migrations/            Migration initiale PostgreSQL (appliquée au build)
scripts/                      postinstall / build / dev / db / generate-icons
src/app/                      Pages (landing, login, register, app) + routes API
src/lib/                      db, auth, tenant (isolation), i18n (ar/fr/tr/en), api
public/sw.js                  Service worker (app-shell, jamais les API)
```

> **Amorce auto-installante.** Le dépôt est **100 % texte** : au premier
> `npm install`, `scripts/fetch-source.mjs` télécharge l'arborescence complète
> (bundle vérifié par SHA-256), les icônes PWA sont restaurées depuis `assets-b64/`
> et la vidéo de démonstration est récupérée avec vérification SHA-256 — un clone
> frais est immédiatement fonctionnel, sans aucun binaire dans l'historique git.
> Le script ne fait rien quand la source est déjà présente.

## Afficher la source complète sur GitHub (optionnel)

Le dépôt initial est une amorce ; la source complète s'installe au premier
`npm install`. Pour la rendre directement visible dans le dépôt, créez via
l'éditeur web (*Add file → Create new file*) le fichier
`.github/workflows/setup-repo.yml` avec le contenu de
[`.github/setup-repo.workflow.txt`](.github/setup-repo.workflow.txt) : une
GitHub Action extraira la source et la commettera une seule fois (vérifications
SHA-256 à l'appui), puis ne fera plus rien.

© 2026 Madaris. Tous droits réservés.
