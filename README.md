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
- Détail de séance avec exercices, séries, répétitions/durée, charge, repos, et liens vers des vidéos explicatives (recherches YouTube par défaut — à remplacer par vos propres vidéos si besoin).
- Feedback avant séance (fatigue, sommeil, motivation, courbatures) et après séance (difficulté, satisfaction, douleur, performance perçue).
- Adaptation automatique simple de la séance suivante selon les feedbacks récents (réduction ou légère augmentation du volume).
- Statistiques : régularité, séances par semaine, évolution de la difficulté/douleur ressenties.
- Gamification : badges de régularité, série (streak) de séances.
- Rappels locaux via les notifications du navigateur (voir limites ci-dessous).
- Profil avec gestion de plusieurs programmes.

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

## Activer Supabase (optionnel, recommandé pour la persistance durable et le multi-appareils)

Par défaut, les données restent dans le navigateur (`localStorage`) : pratique pour démarrer, mais elles peuvent être perdues si le cache est vidé, et ne se synchronisent pas entre appareils.

1. Créez un compte gratuit sur https://supabase.com et un nouveau projet.
2. Dans l'éditeur SQL du projet, collez le contenu de `supabase/schema.sql` et exécutez-le. Cela crée les tables (profils, programmes, séances, badges) avec la sécurité au niveau ligne (RLS), pour que chaque utilisatrice ne voie que ses propres données.
3. Dans Authentication > Providers, activez "Email".
4. Récupérez l'URL et la clé "anon public" du projet (Project Settings > API).
5. Copiez `.env.local.example` en `.env.local` et renseignez ces deux valeurs.
6. Redéployez (ou relancez `npm run dev`).

Le plan gratuit Supabase (500 Mo de base de données, authentification incluse) est largement suffisant pour un usage privé à deux personnes, sans coût.

> Remarque : la version actuelle de l'application utilise le store local (`src/lib/store.ts`) pour toutes les écritures/lectures. Le client Supabase (`src/lib/supabaseClient.ts`) et le schéma SQL sont prêts à l'emploi ; brancher les deux (remplacer les appels au store Zustand par des appels Supabase) est la prochaine étape si vous souhaitez la persistance en base et le multi-appareils.

## Structure du projet

```
src/
  app/                  Pages (App Router) : accueil, planning, entrainement, statistiques, profil
  components/           Composants réutilisables (navigation, cartes de séance, badges de type...)
  lib/
    exerciseLibrary.ts  Bibliothèque d'exercices de renforcement
    programGenerator.ts Algorithme de génération et d'adaptation des programmes
    store.ts            État global de l'application (Zustand + localStorage)
    supabaseClient.ts    Client Supabase (optionnel)
  types/                 Types TypeScript du domaine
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
