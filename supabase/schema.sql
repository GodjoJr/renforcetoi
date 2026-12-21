-- Schéma Supabase pour RenforceToi
-- À exécuter dans l'éditeur SQL de votre projet Supabase (https://app.supabase.com)
-- Active l'authentification par email/mot de passe dans Authentication > Providers.

-- Données de l'app : une ligne JSON par compte (table donnees_utilisateur,
-- plus bas). Les anciennes tables profiles / badges / programs / sessions
-- et le trigger handle_new_user ne sont plus utilisés ; pour les supprimer
-- d'un projet existant :
--   drop trigger if exists on_auth_user_created on auth.users;
--   drop function if exists handle_new_user();
--   drop table if exists sessions, programs, badges, profiles cascade;

-- ---------------------------------------------------------------------
-- Codes secrets (voir src/app/api/codes/route.ts) : chaque code ne peut être
-- utilisé qu'une fois par compte, quel que soit l'appareil. La clé primaire
-- (code, user_id) garantit qu'un second essai échoue, même simultané.
-- Accès réservé au serveur (clé de service) : RLS activée sans aucune policy.
create table if not exists codes_utilises (
  code text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  utilise_le timestamptz not null default now(),
  primary key (code, user_id)
);
alter table codes_utilises enable row level security;

-- ---------------------------------------------------------------------
-- Administrateurs (page /admin de l'application)
-- Le rôle est stocké dans app_metadata, que seuls la base et la clé de
-- service peuvent modifier : il ne s'attribue QUE par SQL.
--
-- Donner le rôle admin (remplacer l'email) :
--   update auth.users
--   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'
--   where email = 'ton.email@exemple.fr';
--
-- Retirer le rôle admin :
--   update auth.users
--   set raw_app_meta_data = raw_app_meta_data - 'role'
--   where email = 'ton.email@exemple.fr';
--
-- Le changement est pris en compte à la prochaine connexion (ou au prochain
-- renouvellement de session, au plus une heure).
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- Synchronisation des données de l'application (voir src/lib/sync.ts)
-- Une ligne par compte contenant l'état complet de l'app (profil,
-- programmes, séances, feedbacks) en JSON. La version la plus récente
-- l'emporte (horodatage de la dernière modification).
-- Chaque compte ne peut lire et écrire QUE sa propre ligne (RLS).
-- ---------------------------------------------------------------------
create table if not exists donnees_utilisateur (
  user_id uuid primary key references auth.users(id) on delete cascade,
  donnees jsonb not null,
  modifie_le timestamptz not null
);
alter table donnees_utilisateur enable row level security;

drop policy if exists "donnees: lecture de sa ligne" on donnees_utilisateur;
create policy "donnees: lecture de sa ligne" on donnees_utilisateur
  for select using (auth.uid() = user_id);

drop policy if exists "donnees: création de sa ligne" on donnees_utilisateur;
create policy "donnees: création de sa ligne" on donnees_utilisateur
  for insert with check (auth.uid() = user_id);

drop policy if exists "donnees: modification de sa ligne" on donnees_utilisateur;
create policy "donnees: modification de sa ligne" on donnees_utilisateur
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- Droits d'accès : ce projet Supabase n'accorde pas automatiquement les
-- privilèges sur les nouvelles tables. Sans ces GRANT, l'API renvoie
-- « permission denied » (code 42501) même avec les policies RLS.
-- ---------------------------------------------------------------------
grant select, insert, update on public.donnees_utilisateur to authenticated;
grant select, insert, update, delete on public.donnees_utilisateur to service_role;
grant select, insert, update, delete on public.codes_utilises to service_role;

-- Limite la taille des données synchronisées par compte (~5 Mo) pour éviter
-- qu'un compte remplisse la base.
alter table donnees_utilisateur drop constraint if exists donnees_taille_max;
alter table donnees_utilisateur add constraint donnees_taille_max check (pg_column_size(donnees) < 5000000);

-- ---------------------------------------------------------------------
-- Codes secrets gérés depuis la page /admin (remplace la variable
-- d'environnement CODES_SECRETS, qui reste lue en secours).
-- recompenses : liste de "avatar:<id>", "cadre:<id>" ou "xp:<nombre>".
-- Accès réservé au serveur (clé de service) : RLS activée sans policy.
-- ---------------------------------------------------------------------
create table if not exists codes_secrets (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,32}$'),
  recompenses text[] not null check (cardinality(recompenses) between 1 and 10),
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  cree_par uuid references auth.users(id) on delete set null
);
alter table codes_secrets enable row level security;
grant select, insert, update, delete on public.codes_secrets to service_role;

-- ---------------------------------------------------------------------
-- Délai progressif après des essais ratés (inscription, codes secrets) :
-- 1 s, 2 s, 4 s… jusqu'à 60 s entre deux essais, sans limite de nombre.
-- Remis à zéro après un essai réussi. Accès réservé au serveur.
-- ---------------------------------------------------------------------
create table if not exists tentatives (
  cle text primary key,
  echecs int not null default 0,
  derniere timestamptz not null default now()
);
alter table tentatives enable row level security;
grant select, insert, update, delete on public.tentatives to service_role;

-- ---------------------------------------------------------------------
-- Rappels push (notifications même app fermée), voir src/app/api/rappels.
-- Une ligne par appareil abonné. Accès réservé au serveur.
-- ---------------------------------------------------------------------
create table if not exists abonnements_push (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  heure text not null default '18:00' check (heure ~ '^[0-2][0-9]:[0-5][0-9]$'),
  fuseau text not null default 'Europe/Paris',
  dernier_envoi date,
  cree_le timestamptz not null default now()
);
alter table abonnements_push enable row level security;
grant select, insert, update, delete on public.abonnements_push to service_role;
grant select on public.donnees_utilisateur to service_role;

-- Tâche planifiée : appelle l'app toutes les 15 minutes pour envoyer les rappels.
-- Remplacer l'URL et <RAPPELS_SECRET> par la valeur de la variable Vercel.
--   create extension if not exists pg_cron;
--   create extension if not exists pg_net;
--   select cron.schedule(
--     'rappels-renforcetoi',
--     '*/15 * * * *',
--     $$ select net.http_post(
--          url := 'https://renforcetoi.vercel.app/api/rappels',
--          headers := jsonb_build_object('Authorization', 'Bearer <RAPPELS_SECRET>', 'Content-Type', 'application/json'),
--          body := '{}'::jsonb
--        ) $$
--   );
-- Pour arrêter : select cron.unschedule('rappels-renforcetoi');

-- ---------------------------------------------------------------------
-- Club : réactions (emoji) aux événements du fil d'activité, voir /api/club.
-- Accès réservé au serveur.
-- ---------------------------------------------------------------------
create table if not exists reactions (
  evenement text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('👏', '💪', '🔥', '❤️', '😂')),
  cree_le timestamptz not null default now(),
  primary key (evenement, user_id)
);
alter table reactions enable row level security;
grant select, insert, update, delete on public.reactions to service_role;
grant select on public.codes_utilises to service_role;

-- Club : amis ajoutés avec leur code (lien réciproque, deux lignes).
create table if not exists amis (
  user_id uuid not null references auth.users(id) on delete cascade,
  ami_id uuid not null references auth.users(id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (user_id, ami_id),
  check (user_id <> ami_id)
);
alter table amis enable row level security;
grant select, insert, update, delete on public.amis to service_role;

-- ---------------------------------------------------------------------
-- Signalements de problème (bouton dans le Profil), lus dans Admin → Messagerie.
-- Accès réservé au serveur.
-- ---------------------------------------------------------------------
create table if not exists signalements (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  prenom text,
  message text not null check (char_length(message) between 1 and 2000),
  page text,
  appareil text,
  cree_le timestamptz not null default now()
);
alter table signalements enable row level security;
grant select, insert, delete on public.signalements to service_role;
grant usage, select on sequence signalements_id_seq to service_role;

-- ---------------------------------------------------------------------
-- Suivi des erreurs : plantages remontés automatiquement par l'app,
-- lus dans Admin → Erreurs. Accès réservé au serveur.
-- ---------------------------------------------------------------------
create table if not exists erreurs (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  prenom text,
  message text not null,
  pile text,
  page text,
  appareil text,
  version text,
  cree_le timestamptz not null default now()
);
alter table erreurs enable row level security;
grant select, insert, delete on public.erreurs to service_role;
grant usage, select on sequence erreurs_id_seq to service_role;

-- ---------------------------------------------------------------------
-- Sécurité et RGPD (audit v1.6.1)
-- ---------------------------------------------------------------------
-- Taille maximale des données synchronisées d'un compte (1 Mo) : empêche de
-- remplir la base avec un envoi abusif.
alter table donnees_utilisateur drop constraint if exists donnees_taille_max;
alter table donnees_utilisateur add constraint donnees_taille_max check (pg_column_size(donnees) < 1048576);

-- Durées de conservation (purge automatique chaque nuit à 3 h) :
-- tentatives (contiennent des adresses IP) : 24 h ; erreurs et signalements : 90 jours.
--   create extension if not exists pg_cron;
--   select cron.schedule('purge-rgpd-renforcetoi', '0 3 * * *', $$
--     delete from public.tentatives where derniere < now() - interval '24 hours';
--     delete from public.erreurs where cree_le < now() - interval '90 days';
--     delete from public.signalements where cree_le < now() - interval '90 days';
--   $$);

-- Messages du Club : un mot laissé par un ami sous une séance terminée.
-- Accès uniquement par le serveur (clé service_role) ; supprimés avec le compte.
create table if not exists messages_club (
  id uuid primary key default gen_random_uuid(),
  evenement text not null check (char_length(evenement) <= 120),
  user_id uuid not null references auth.users(id) on delete cascade,
  texte text not null check (char_length(texte) between 1 and 280),
  cree_le timestamptz not null default now()
);
create index if not exists messages_club_evenement on messages_club (evenement);
create index if not exists messages_club_user on messages_club (user_id, cree_le);
alter table messages_club enable row level security;
grant select, insert, update, delete on public.messages_club to service_role;
