-- CRM des clients, ouverts depuis Kairn Admin (30/12/2026, Ugo : « je veux pouvoir accéder à tous les CRM depuis mon espace »).
-- Une ligne par CRM : seulement son adresse et son modèle. Aucun lead n'est copié ici.
-- modele : 'hybride' (le client paie la pub, Kairn facture la différence) ou 'vente' (vente de leads), choisi à la création.
-- Les lignes se remplissent à la main (dépôt public : pas de nom de client dans ce fichier).
-- Ajout seul, rejouable. Retour arrière : drop table public.crm_clients;
create table if not exists public.crm_clients (
  cle text primary key check (cle ~ '^[a-z0-9-]{2,40}$'),
  nom text not null,
  modele text not null check (modele in ('hybride', 'vente')),
  adresse text not null constraint crm_clients_adresse_https check (adresse ~ '^https://[a-z0-9.-]+$'),
  logo text check (logo ~ '^/[^/]'),
  ordre int not null default 0,
  cree_le timestamptz not null default now()
);
alter table public.crm_clients enable row level security;
revoke all on public.crm_clients from anon;
drop policy if exists crm_clients_admin on public.crm_clients;
create policy crm_clients_admin on public.crm_clients for all to authenticated using (public.is_admin()) with check (public.is_admin());
