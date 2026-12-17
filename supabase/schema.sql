-- Schéma Supabase pour RenforceToi
-- À exécuter dans l'éditeur SQL de votre projet Supabase (https://app.supabase.com)
-- Active l'authentification par email/mot de passe dans Authentication > Providers.

create extension if not exists "uuid-ossp";

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  prenom text not null,
  date_inscription timestamptz not null default now(),
  streak_actuelle int not null default 0,
  streak_record int not null default 0,
  total_seances_completees int not null default 0,
  notifications_activees boolean not null default true,
  heure_rappel text not null default '18:00'
);

create table if not exists badges (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references profiles(id) on delete cascade,
  badge_code text not null,
  nom text not null,
  description text not null,
  emoji text not null,
  date_obtention timestamptz not null default now(),
  unique (profile_id, badge_code)
);

create table if not exists programs (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references profiles(id) on delete cascade,
  nom text not null,
  objectif text not null check (objectif in ('5km','10km','semi','marathon')),
  date_competition date not null,
  date_debut date not null,
  niveau text not null check (niveau in ('debutant','intermediaire','avance')),
  vma numeric,
  seances_par_semaine int not null,
  jours_disponibles int[] not null,
  intensite text not null check (intensite in ('legere','moderee','intense')),
  statut text not null default 'actif' check (statut in ('actif','termine','archive')),
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id uuid primary key default uuid_generate_v4(),
  program_id uuid not null references programs(id) on delete cascade,
  date date not null,
  date_initiale date,
  titre text not null,
  types_principaux text[] not null,
  duree_estimee_minutes int not null,
  semaine int not null,
  phase text not null check (phase in ('base','developpement','affutage')),
  status text not null default 'a_venir' check (status in ('a_venir','faite','manquee','deplacee')),
  feedback_avant jsonb,
  feedback_apres jsonb,
  exercises jsonb not null -- liste des exercices + séries (voir types TypeScript SessionExercise[])
);

create index if not exists idx_sessions_program on sessions(program_id);
create index if not exists idx_sessions_date on sessions(date);
create index if not exists idx_programs_profile on programs(profile_id);

-- Row Level Security : chaque utilisateur ne voit/modifie que ses propres données
alter table profiles enable row level security;
alter table badges enable row level security;
alter table programs enable row level security;
alter table sessions enable row level security;

create policy "profiles_self" on profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "badges_self" on badges
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "programs_self" on programs
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "sessions_self" on sessions
  for all using (
    auth.uid() = (select profile_id from programs where programs.id = sessions.program_id)
  ) with check (
    auth.uid() = (select profile_id from programs where programs.id = sessions.program_id)
  );

-- Trigger : crée automatiquement un profil à l'inscription
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, prenom)
  values (new.id, coalesce(new.raw_user_meta_data->>'prenom', 'Athlète'));
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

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
