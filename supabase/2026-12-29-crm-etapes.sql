-- CRM d'Ugo : colonnes du tableau modifiables (29/12/2026), base « kairn ». Ajouts seulement, aucune donnée modifiée.
-- Ugo, 29/12/2026 : « je dois pouvoir ajouter des colonnes et pouvoir les modifier au niveau des noms ».
--   crm_etapes : une ligne par colonne renommée ou déplacée (cle = nouveau, onboarding…) et par colonne créée (cle = « col:… »).
--                Sans ligne : nom et ordre d'origine (src/gestion/crm-db.js). Rien à voir avec crm_colonnes (espace des clients).
--   crm_contacts.statut (prospects) et etape_client (clients) acceptent aussi une colonne créée.
-- Retour arrière : voir la fin du fichier.
begin;

create table if not exists public.crm_etapes (
  cle text primary key check (cle in ('nouveau', 'contacte', 'discussion', 'rdv', 'offre', 'perdu', 'onboarding', 'preparation', 'en_ligne', 'renouveler', 'arrete')
    or cle ~ '^col:[a-z0-9-]{1,60}$'),
  categorie text not null check (categorie in ('prospects', 'clients')),
  nom text not null check (char_length(btrim(nom)) between 1 and 40),
  ordre integer not null default 0,
  cree_le timestamptz not null default now()
);
alter table public.crm_etapes enable row level security;
create policy crm_etapes_admin on public.crm_etapes for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.crm_etapes from anon, authenticated;
grant select, insert, update, delete on public.crm_etapes to authenticated;
grant all on public.crm_etapes to service_role;

alter table public.crm_contacts drop constraint if exists crm_contacts_statut_check;
alter table public.crm_contacts add constraint crm_contacts_statut_check
  check (statut in ('nouveau', 'contacte', 'discussion', 'rdv', 'offre', 'client', 'perdu') or statut ~ '^col:[a-z0-9-]{1,60}$');
alter table public.crm_contacts drop constraint if exists crm_contacts_etape_client_check;
alter table public.crm_contacts add constraint crm_contacts_etape_client_check
  check (etape_client in ('onboarding', 'preparation', 'en_ligne', 'renouveler', 'arrete') or etape_client ~ '^col:[a-z0-9-]{1,60}$');

-- Une fiche ne va que dans une colonne qui existe, et une colonne occupée ne se supprime pas : aucune fiche ne disparaît du tableau.
create or replace function public.crm_etape_existe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.statut like 'col:%' then
    perform 1 from public.crm_etapes e where e.cle = new.statut and e.categorie = 'prospects' for share;
    if not found then raise exception 'crm_etape_inconnue'; end if;
  end if;
  if new.etape_client like 'col:%' then
    perform 1 from public.crm_etapes e where e.cle = new.etape_client and e.categorie = 'clients' for share;
    if not found then raise exception 'crm_etape_inconnue'; end if;
  end if;
  return new;
end $$;
create trigger crm_contacts_etape before insert or update of statut, etape_client on public.crm_contacts
  for each row execute function public.crm_etape_existe();

create or replace function public.crm_etape_occupee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.crm_contacts c where c.statut = old.cle or c.etape_client = old.cle) then raise exception 'crm_etape_occupee'; end if;
  return old;
end $$;
create trigger crm_etapes_occupee before delete on public.crm_etapes
  for each row when (old.cle like 'col:%') execute function public.crm_etape_occupee();
revoke all on function public.crm_etape_existe(), public.crm_etape_occupee() from public, anon, authenticated;

commit;

-- ─ Retour arrière (remettre d'abord les fiches des colonnes créées dans une étape d'origine) ─
-- update public.crm_contacts set statut = 'discussion' where statut like 'col:%';
-- update public.crm_contacts set etape_client = null where etape_client like 'col:%';
-- drop trigger crm_contacts_etape on public.crm_contacts; drop table public.crm_etapes;
-- drop function public.crm_etape_existe(), public.crm_etape_occupee();
-- alter table public.crm_contacts drop constraint crm_contacts_statut_check, drop constraint crm_contacts_etape_client_check;
-- (puis remettre les deux contraintes de 2026-12-07-crm.sql et 2026-12-11-crm-rappel-clients.sql)
