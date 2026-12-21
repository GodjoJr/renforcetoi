# RenforceToi

Application web privée (PWA) de suivi du renforcement musculaire pour Anaïs, en complément de sa préparation à la course à pied.

## Stack

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS 4
- Zustand (état local, persisté dans le navigateur via `localStorage`)
- Supabase (optionnel, pour la persistance en base et le multi-appareils) — voir plus bas
- Recharts pour les graphiques de statistiques
- Déploiement prévu sur Vercel

Aucune API d'intelligence artificielle externe n'est utilisée : la génération et l'adaptation des programmes reposent sur un algorithme déterministe (`src/lib/programGenerator.ts`).

## Démarrer en local

```bash
npm install
npm run dev
```

Ouvrez http://localhost:3000. L'application fonctionne immédiatement, sans configuration : les données (programmes, séances, profil, badges) sont stockées dans le `localStorage` du navigateur.

## Fonctionnalités incluses

- Création de programmes de renforcement à partir de l'objectif (5 km / 10 km / semi / marathon), des dates, du niveau, de la VMA, du nombre de séances/semaine, des jours disponibles et de l'intensité.
- Génération automatique du planning avec 3 phases (base, développement, affûtage) et progression graduelle des charges/répétitions.
- Planning en vue liste et vue calendrier, avec possibilité de déplacer une séance.
- Détail de séance avec exercices, séries, répétitions/durée, charge, repos.
- Feedback avant séance (fatigue, sommeil, motivation, courbatures) et après séance (difficulté, satisfaction, douleur, performance perçue).
- Adaptation automatique simple de la séance suivante selon les feedbacks récents (réduction ou légère augmentation du volume).
- Statistiques : régularité, séances par semaine, évolution de la difficulté/douleur ressenties.
- Gamification : badges de régularité, série (streak) de séances.
- Rappels locaux via les notifications du navigateur (voir limites ci-dessous).
- Profil avec gestion de plusieurs programmes.
- Comptes utilisateurs avec connexion/inscription protégée par code d'invitation, limite de 15 comptes, et isolement des données entre comptes sur un appareil partagé (voir section Sécurité ci-dessous).

## Installer l'app sur l'écran d'accueil iPhone (PWA)

1. Déployez l'application (voir ci-dessous) pour obtenir une URL en HTTPS.
2. Sur l'iPhone, ouvrez l'URL dans **Safari** (obligatoire, pas Chrome).
3. Appuyez sur le bouton **Partager** (icône carrée avec flèche).
4. Choisissez **Sur l'écran d'accueil**.
5. L'icône RenforceToi apparaît sur l'écran d'accueil et s'ouvre en plein écran, sans barre Safari.

### Limite des notifications sur iOS

Les notifications pour les PWA installées nécessitent iOS 16.4 ou supérieur. Sans serveur d'envoi de notifications "push", les rappels sont uniquement **locaux** : ils ne se déclenchent que si l'app a été ouverte récemment (le navigateur garde le service worker actif un certain temps). C'est une limitation d'iOS/Safari, pas de l'application.

## Déployer sur Vercel (gratuit)

1. Créez un dépôt Git (GitHub, GitLab…) avec ce code.
2. Sur https://vercel.com, importez le dépôt.
3. Laissez les réglages par défaut (Next.js est détecté automatiquement) et déployez.
4. Si vous activez Supabase (voir ci-dessous), ajoutez les variables d'environnement dans Vercel (Project Settings > Environment Variables).

Le plan gratuit de Vercel suffit largement pour un usage privé à deux personnes.

## Comptes utilisateurs et sécurité (Supabase Auth)

L'application est **privée et réservée à un petit groupe** (10 à 15 personnes maximum). L'accès est protégé par un compte (email + mot de passe) ; la création de compte nécessite en plus un **code d'invitation** que vous communiquez vous-même aux personnes autorisées.

### Mise en place

1. Créez un compte gratuit sur https://supabase.com et un nouveau projet.
2. Dans l'éditeur SQL du projet, collez le contenu de `supabase/schema.sql` et exécutez-le. Cela crée les tables (profils, programmes, séances, badges) avec la sécurité au niveau ligne (RLS), pour que chaque compte ne puisse voir/modifier que ses propres données en base.
3. Dans **Authentication > Sign In / Providers**, assurez-vous que seul "Email" est activé.
4. Dans **Authentication > Settings**, **désactivez "Allow new users to sign up"** (ou équivalent selon la version du tableau de bord). C'est important : cela empêche quiconque de créer un compte directement via l'API publique Supabase. Dans cette application, **seule la route serveur `/api/auth/signup` peut créer des comptes**, après vérification du code d'invitation et de la limite de 15 comptes — cette route utilise la clé de service, qui n'est pas soumise à ce réglage.
5. Récupérez l'URL du projet, la clé **anon public**, et la clé **service_role** (Project Settings > API — gardez cette dernière strictement secrète).
6. Copiez `.env.local.example` en `.env.local` et renseignez :
   - `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (jamais exposée au navigateur, jamais commitée)
   - (`SIGNUP_INVITE_CODE` n'est plus utilisé : l'inscription se fait uniquement avec le code AMI-XXXXXX d'un membre, visible dans le Club)
   - `CODES_SECRETS` (facultatif) : codes à distribuer, saisis dans Profil > Code secret. Format `CODE=recompense[+recompense];AUTRE=...`, avec `avatar:<id>` ou `xp:<nombre>`. Ex. `NOEL2026=avatar:renne+xp:200;BIENVENUE=xp:100`. Après modification dans Vercel, redéployer. Chaque code ne sert qu'une fois par compte (table `codes_utilises`, à créer en exécutant la fin de `supabase/schema.sql`).
   - `MAX_USERS` (par défaut 15)
7. Sur Vercel, renseignez ces mêmes variables dans Project Settings > Environment Variables (ne mettez jamais `SUPABASE_SERVICE_ROLE_KEY` dans un fichier commité).
8. Redéployez (ou relancez `npm run dev`).

### Comment ça fonctionne

- **Connexion** (`/login`) : email + mot de passe, via `supabase.auth.signInWithPassword` (client). Toutes les pages de l'application sont protégées par un middleware (`src/middleware.ts`) qui redirige vers `/login` toute personne sans session valide.
- **Inscription** : le formulaire envoie prénom + email + mot de passe + code d'invitation à la route serveur `/api/auth/signup`. Cette route, exécutée uniquement côté serveur :
  - compare le code d'invitation de façon à temps constant (protection contre les attaques par timing) ;
  - refuse si 15 comptes (ou la valeur de `MAX_USERS`) existent déjà ;
  - refuse les emails déjà utilisés et les mots de passe de moins de 8 caractères ;
  - crée le compte via l'API d'administration Supabase (clé de service), jamais exposée au navigateur.
- **Appareil partagé** : si deux personnes différentes se connectent successivement sur le même téléphone/ordinateur, l'application détecte le changement de compte et efface automatiquement les données locales de la personne précédente avant de charger celles de la nouvelle (voir `syncWithAuthUser` dans `src/lib/store.ts`) — aucune fuite de données entre comptes sur un appareil partagé.
- **Déconnexion** : bouton dans l'onglet Profil (`supabase.auth.signOut()`), qui réinitialise aussi l'état local.
- **Base de données** : chaque table (`programs`, `sessions`, `badges`, `profiles`) est protégée par des politiques RLS (`auth.uid()`), donc même en cas de bug applicatif, la base de données elle-même empêche un compte de lire ou modifier les données d'un autre.

### Limites connues (à garder en tête)

- Le quota de 15 comptes est vérifié par la route d'inscription, pas par une contrainte au niveau de la base — cela reste suffisant pour un usage interne/privé sans exposition publique du code d'invitation.
- Il n'y a pas de limitation de débit (rate limiting) dédiée sur `/api/auth/signup` au-delà de celles, génériques, de Supabase/Vercel. Pour un groupe fermé de 10-15 personnes avec un code d'invitation gardé secret, le risque est faible ; évitez cependant de partager ce code publiquement.
- Les programmes/séances restent aujourd'hui stockés en local (`localStorage`) par appareil, pas encore synchronisés dans les tables Supabase : deux appareils d'un même compte ne partagent pas encore l'historique d'entraînement. Le schéma SQL et les politiques RLS sont prêts pour cette évolution si vous la souhaitez.

Le plan gratuit Supabase (500 Mo de base de données, authentification incluse) est largement suffisant pour 15 comptes, sans coût.

## Structure du projet

```
src/
  middleware.ts          Protection des routes (redirige vers /login sans session valide)
  app/
    login/               Page de connexion / inscription (code d'invitation requis)
    api/auth/signup/     Route serveur de création de compte (clé de service, limite de comptes)
    page.tsx, planning/, entrainement/, statistiques/, profil/   Pages de l'application
  components/            Composants réutilisables (navigation, cartes de séance, badges de type...)
  lib/
    exerciseLibrary.ts   Bibliothèque d'exercices de renforcement
    programGenerator.ts  Algorithme de génération et d'adaptation des programmes
    store.ts             État global de l'application (Zustand + localStorage), synchronisé avec le compte connecté
    supabase/client.ts   Client Supabase navigateur (singleton)
    supabase/server.ts   Clients Supabase serveur (session + administration)
  types/                  Types TypeScript du domaine
public/
  manifest.json          Manifeste PWA
  sw.js                  Service worker (cache hors-ligne basique)
  icons/                 Icônes de l'application (à personnaliser si besoin, voir icons/icon.svg)
supabase/
  schema.sql             Schéma de base de données prêt à l'emploi
```

## Personnaliser l'icône de l'app

Une icône par défaut (dégradé orange/violet) a été générée dans `public/icons/`. Pour la remplacer par votre propre design : éditez ou remplacez `public/icons/icon.svg`, puis régénérez les tailles PNG avec ImageMagick :

```bash
cd public/icons
for s in 72 96 128 144 152 180 192 384 512; do
  convert -background none icon.svg -resize ${s}x${s} icon-${s}.png
done
convert -background "#FF6B4A" icon.svg -resize 180x180 apple-touch-icon.png
```

## Mot de passe oublié (configuration Supabase)
1. Dans Supabase → *Authentication → URL Configuration*, ajoutez `https://<votre-domaine>/reinitialiser` (et `http://localhost:3000/reinitialiser` en local) aux **Redirect URLs**.
2. Recommandé — dans *Authentication → Email Templates → Reset Password*, remplacez le lien par :
   `<a href="{{ .SiteURL }}/reinitialiser?token_hash={{ .TokenHash }}&type=recovery">Choisir un nouveau mot de passe</a>`
   Ce format fonctionne quel que soit le navigateur qui ouvre le lien (utile sur iPhone, où le lien s'ouvre dans Safari et non dans l'app installée). Avec le modèle par défaut, le lien doit être ouvert dans le navigateur où la demande a été faite.

## Administration
- Page `/admin` (lien « Administration » dans le Profil, visible uniquement pour les admins) : liste des comptes, blocage/déblocage, suppression, envoi d'un email de réinitialisation du mot de passe, et gestion des codes secrets (création à la volée avec un sélecteur de récompenses, activation/désactivation, suppression, nombre d'utilisations). Les codes sont stockés dans la table `codes_secrets` ; la variable `CODES_SECRETS` n'est plus nécessaire (encore lue en secours).
- Le rôle admin ne s'attribue que par SQL (voir la fin de `supabase/schema.sql`), puis en se déconnectant/reconnectant.
- Un compte bloqué ne peut plus se connecter ; s'il était connecté, il est déconnecté dès qu'il ouvre ou revient sur l'app.
- Un admin ne peut ni se bloquer ni se supprimer, et les comptes admin ne peuvent pas être bloqués ou supprimés depuis l'interface.

## Synchronisation des données
- Les données de chaque compte (profil, programmes, séances, feedbacks) sont enregistrées dans la table Supabase `donnees_utilisateur` (à créer avec la section correspondante de `supabase/schema.sql`), en plus du stockage local.
- À l'ouverture, à chaque retour sur l'app, au retour du réseau et ~2 s après chaque modification, la version locale et celle du serveur sont fusionnées élément par élément : pour chaque séance, programme et le profil, la modification la plus récente l'emporte. Les suppressions de programmes sont propagées.
- Au premier lancement après la mise en place, les données déjà présentes sur l'appareil sont envoyées automatiquement.
- Limite : si la même séance est modifiée sur deux appareils hors ligne, la modification la plus récente l'emporte pour cette séance.

## Mode hors ligne
- Une fois connecté, le service worker (`public/sw.js`) pré-charge toutes les pages de l'app et leurs fichiers : l'app s'ouvre et fonctionne sans réseau (planning, séances, minuteur, stats).
- Les modifications faites hors ligne restent sur l'appareil et sont synchronisées au retour du réseau ; un bandeau « Hors ligne » s'affiche en attendant.
- La connexion, l'inscription, les codes secrets et l'administration nécessitent le réseau.

## Version de Node
Le projet utilise Node 22 (`.nvmrc`, champ `engines` de `package.json`, lu aussi par Vercel).

## Rappels (notifications même app fermée)
- Profil → « Activer les rappels » abonne l'appareil (Web Push ; sur iPhone : app installée sur l'écran d'accueil, iOS 16.4+).
- Une tâche `pg_cron` Supabase appelle `/api/rappels` toutes les 15 min ; une notification au plus par jour et par appareil, uniquement les jours où une séance est prévue et pas encore faite, à partir de l'heure choisie (jusqu'à 3 h après).
- Mise en place : variables `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `RAPPELS_SECRET` (voir `.env.local.example`), table `abonnements_push` et tâche planifiée (fin de `supabase/schema.sql`).
