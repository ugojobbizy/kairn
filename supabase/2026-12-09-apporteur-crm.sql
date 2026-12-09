-- CRM de l'apporteur et onboarding de clients depuis son espace (09/12/2026), base « kairn ». Ajoute seulement des objets.
-- Ugo, 09/12/2026 : « il doit avoir un espace dédié pour traiter un max d'entreprises avec un crm dédié a lui pour sa gestion
-- et qu'il puisse meme onboarder des clients depuis ça ». Choix cliqués : pipeline complet ; onboarding « pré-remplit, tu valides ».
--
-- 1. Une « piste » est une entreprise du CRM de l'apporteur, non déclarée à Kairn : il peut en importer beaucoup.
--    La déclaration (date posée par la base, règle « premier présenté » du contrat, art. 3) reste un geste à part,
--    limité à 50 par jour, pour qu'un import de masse ne réserve pas tout un fichier d'entreprises.
-- 2. Étape du pipeline, rappel daté, notes horodatées.
-- 3. Onboarding : l'apporteur remplit la fiche du futur client ; Kairn valide dans Kairn Admin, ce qui ouvre l'espace client
--    (api/client-ouvrir.js) et tague le client à l'apporteur. Commission par lead posée par Ugo, plus tard s'il veut.

-- ─ 1. Pistes et pipeline ────────────────────────────────────────
alter table public.apporteur_prospects alter column declare_le drop not null;
alter table public.apporteur_prospects drop constraint if exists apporteur_prospects_statut_check;
alter table public.apporteur_prospects add constraint apporteur_prospects_statut_check check (statut in ('piste', 'declare', 'accepte', 'refuse'));
alter table public.apporteur_prospects add column if not exists etape text not null default 'a_contacter'
  check (etape in ('a_contacter', 'contacte', 'rdv', 'onboarding', 'signe', 'perdu'));
alter table public.apporteur_prospects add column if not exists email text;
alter table public.apporteur_prospects add column if not exists metier text;
alter table public.apporteur_prospects add column if not exists departement text;
alter table public.apporteur_prospects add column if not exists rappel_le timestamptz;
alter table public.apporteur_prospects add column if not exists cree_le timestamptz not null default now();
alter table public.apporteur_prospects add column if not exists maj_le timestamptz not null default now();
-- Onboarding
alter table public.apporteur_prospects add column if not exists onb jsonb;
alter table public.apporteur_prospects add column if not exists onb_statut text check (onb_statut in ('a_valider', 'valide', 'refuse'));
alter table public.apporteur_prospects add column if not exists onb_le timestamptz;
alter table public.apporteur_prospects add column if not exists onb_motif text;
alter table public.apporteur_prospects add column if not exists client_user_id uuid references auth.users(id) on delete set null;
create index if not exists apporteur_prospects_onb on public.apporteur_prospects (onb_statut) where onb_statut = 'a_valider';

-- ─ 2. Notes ─────────────────────────────────────────────────────
create table if not exists public.apporteur_prospect_notes (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.apporteur_prospects(id) on delete cascade,
  texte text not null,
  cree_le timestamptz not null default now()
);
create index if not exists apporteur_prospect_notes_p on public.apporteur_prospect_notes (prospect_id);
alter table public.apporteur_prospect_notes enable row level security;
create policy notes_apporteur_lit on public.apporteur_prospect_notes for select to authenticated
  using (prospect_id in (select p.id from public.apporteur_prospects p join public.apporteurs a on a.id = p.apporteur_id where a.user_id = auth.uid()));
create policy notes_admin on public.apporteur_prospect_notes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- L'apporteur qui appelle : actif, contrat signé.
create or replace function public.apporteur_courant() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.apporteurs where user_id = auth.uid() and statut = 'actif' and contrat_signe_le is not null;
$$;
revoke all on function public.apporteur_courant() from public, anon;
grant execute on function public.apporteur_courant() to authenticated;

-- ─ Ajout de pistes (une ou un import) ───────────────────────────
-- p : tableau d'objets { societe, siret?, ville?, contact?, telephone?, email?, metier?, departement?, note? }.
-- Ignore une entreprise déjà dans son CRM (même SIRET ou même nom). Rend le nombre ajouté.
create or replace function public.apporteur_ajouter_pistes(p jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_ap uuid; x jsonb; v_soc text; v_siret text; v_n integer := 0;
begin
  v_ap := public.apporteur_courant();
  if v_ap is null then raise exception 'non_autorise'; end if;
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 500 then raise exception 'trop_de_lignes'; end if;
  if (select count(*) from public.apporteur_prospects where apporteur_id = v_ap and cree_le > now() - interval '1 day') + jsonb_array_length(p) > 2000 then
    raise exception 'trop_de_pistes';
  end if;
  for x in select * from jsonb_array_elements(p) loop
    v_soc := left(nullif(trim(x ->> 'societe'), ''), 160);
    continue when v_soc is null;
    v_siret := nullif(regexp_replace(coalesce(x ->> 'siret', ''), '\s', '', 'g'), '');
    if v_siret is not null and v_siret !~ '^\d{14}$' then v_siret := null; end if;
    continue when exists (select 1 from public.apporteur_prospects where apporteur_id = v_ap
      and ((v_siret is not null and siret = v_siret) or lower(societe) = lower(v_soc)));
    insert into public.apporteur_prospects (apporteur_id, societe, siret, ville, contact, telephone, email, metier, departement, note, statut, declare_le)
    values (v_ap, v_soc, v_siret, left(nullif(trim(x ->> 'ville'), ''), 100), left(nullif(trim(x ->> 'contact'), ''), 120),
            left(nullif(regexp_replace(coalesce(x ->> 'telephone', ''), '[^\d+ ]', '', 'g'), ''), 20),
            left(nullif(lower(trim(x ->> 'email')), ''), 200), left(nullif(trim(x ->> 'metier'), ''), 80),
            left(nullif(regexp_replace(coalesce(x ->> 'departement', ''), '[^\dAB]', '', 'g'), ''), 3),
            left(nullif(trim(x ->> 'note'), ''), 1000), 'piste', null);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.apporteur_ajouter_pistes(jsonb) from public, anon;
grant execute on function public.apporteur_ajouter_pistes(jsonb) to authenticated;

-- ─ Mise à jour d'une fiche du CRM ───────────────────────────────
-- Nom et SIRET ne bougent plus une fois l'entreprise déclarée (la déclaration fait foi).
create or replace function public.apporteur_maj_prospect(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ap uuid; v_pr public.apporteur_prospects; v_siret text;
begin
  v_ap := public.apporteur_courant();
  if v_ap is null then raise exception 'non_autorise'; end if;
  select * into v_pr from public.apporteur_prospects where id = p_id and apporteur_id = v_ap;
  if v_pr.id is null then raise exception 'introuvable'; end if;
  if p ? 'etape' and (p ->> 'etape') not in ('a_contacter', 'contacte', 'rdv', 'onboarding', 'signe', 'perdu') then raise exception 'etape_invalide'; end if;
  if p ? 'siret' then
    v_siret := nullif(regexp_replace(coalesce(p ->> 'siret', ''), '\s', '', 'g'), '');
    if v_siret is not null and v_siret !~ '^\d{14}$' then raise exception 'siret_invalide'; end if;
  end if;
  update public.apporteur_prospects set
    societe = case when statut = 'piste' and p ? 'societe' and nullif(trim(p ->> 'societe'), '') is not null then left(trim(p ->> 'societe'), 160) else societe end,
    siret = case when statut = 'piste' and p ? 'siret' then v_siret else siret end,
    etape = coalesce(p ->> 'etape', etape),
    rappel_le = case when p ? 'rappel_le' then nullif(p ->> 'rappel_le', '')::timestamptz else rappel_le end,
    ville = case when p ? 'ville' then left(nullif(trim(p ->> 'ville'), ''), 100) else ville end,
    contact = case when p ? 'contact' then left(nullif(trim(p ->> 'contact'), ''), 120) else contact end,
    telephone = case when p ? 'telephone' then left(nullif(regexp_replace(coalesce(p ->> 'telephone', ''), '[^\d+ ]', '', 'g'), ''), 20) else telephone end,
    email = case when p ? 'email' then left(nullif(lower(trim(p ->> 'email')), ''), 200) else email end,
    metier = case when p ? 'metier' then left(nullif(trim(p ->> 'metier'), ''), 80) else metier end,
    departement = case when p ? 'departement' then left(nullif(regexp_replace(coalesce(p ->> 'departement', ''), '[^\dAB]', '', 'g'), ''), 3) else departement end,
    note = case when p ? 'note' then left(nullif(trim(p ->> 'note'), ''), 1000) else note end,
    maj_le = now()
  where id = p_id;
end $$;
revoke all on function public.apporteur_maj_prospect(uuid, jsonb) from public, anon;
grant execute on function public.apporteur_maj_prospect(uuid, jsonb) to authenticated;

-- ─ Note horodatée ───────────────────────────────────────────────
create or replace function public.apporteur_noter_prospect(p_id uuid, p_texte text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ap uuid;
begin
  v_ap := public.apporteur_courant();
  if v_ap is null then raise exception 'non_autorise'; end if;
  if not exists (select 1 from public.apporteur_prospects where id = p_id and apporteur_id = v_ap) then raise exception 'introuvable'; end if;
  if nullif(trim(p_texte), '') is null then raise exception 'note_vide'; end if;
  insert into public.apporteur_prospect_notes (prospect_id, texte) values (p_id, left(trim(p_texte), 2000));
  update public.apporteur_prospects set maj_le = now() where id = p_id;
end $$;
revoke all on function public.apporteur_noter_prospect(uuid, text) from public, anon;
grant execute on function public.apporteur_noter_prospect(uuid, text) to authenticated;

-- ─ Déclaration d'une piste à Kairn ──────────────────────────────
create or replace function public.apporteur_declarer_piste(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ap uuid;
begin
  v_ap := public.apporteur_courant();
  if v_ap is null then raise exception 'non_autorise'; end if;
  if not exists (select 1 from public.apporteur_prospects where id = p_id and apporteur_id = v_ap and statut = 'piste') then raise exception 'introuvable'; end if;
  if (select count(*) from public.apporteur_prospects where apporteur_id = v_ap and declare_le > now() - interval '1 day') >= 50 then
    raise exception 'trop_de_declarations';
  end if;
  update public.apporteur_prospects set statut = 'declare', declare_le = now(), maj_le = now() where id = p_id;
end $$;
revoke all on function public.apporteur_declarer_piste(uuid) from public, anon;
grant execute on function public.apporteur_declarer_piste(uuid) to authenticated;

-- ─ Onboarding d'un client ───────────────────────────────────────
-- p : { prenom, nom, email, telephone, thematiques[], departements, volume, message }. Déclare la piste si besoin.
create or replace function public.apporteur_onboarder(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ap uuid; v_pr public.apporteur_prospects; v_email text; v_tel text;
begin
  v_ap := public.apporteur_courant();
  if v_ap is null then raise exception 'non_autorise'; end if;
  select * into v_pr from public.apporteur_prospects where id = p_id and apporteur_id = v_ap;
  if v_pr.id is null then raise exception 'introuvable'; end if;
  if v_pr.statut = 'refuse' then raise exception 'prospect_refuse'; end if;
  if v_pr.onb_statut in ('a_valider', 'valide') then raise exception 'deja_envoye'; end if;
  v_email := lower(trim(coalesce(p ->> 'email', '')));
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'email_invalide'; end if;
  v_tel := regexp_replace(coalesce(p ->> 'telephone', ''), '[^\d+]', '', 'g');
  if length(regexp_replace(v_tel, '\D', '', 'g')) < 9 then raise exception 'telephone_invalide'; end if;
  if nullif(trim(p ->> 'prenom'), '') is null then raise exception 'prenom_obligatoire'; end if;
  if v_pr.statut = 'piste' and (select count(*) from public.apporteur_prospects where apporteur_id = v_ap and declare_le > now() - interval '1 day') >= 50 then
    raise exception 'trop_de_declarations';
  end if;
  update public.apporteur_prospects set
    onb = jsonb_build_object(
      'prenom', left(trim(p ->> 'prenom'), 100), 'nom', left(nullif(trim(p ->> 'nom'), ''), 120),
      'email', left(v_email, 200), 'telephone', left(v_tel, 20),
      'thematiques', coalesce(p -> 'thematiques', '[]'::jsonb), 'departements', left(nullif(trim(p ->> 'departements'), ''), 200),
      'volume', left(nullif(trim(p ->> 'volume'), ''), 60), 'message', left(nullif(trim(p ->> 'message'), ''), 1500)),
    onb_statut = 'a_valider', onb_le = now(), onb_motif = null, etape = 'onboarding',
    email = coalesce(email, left(v_email, 200)), telephone = coalesce(telephone, left(v_tel, 20)),
    statut = case when statut = 'piste' then 'declare' else statut end,
    declare_le = coalesce(declare_le, now()), maj_le = now()
  where id = p_id;
end $$;
revoke all on function public.apporteur_onboarder(uuid, jsonb) from public, anon;
grant execute on function public.apporteur_onboarder(uuid, jsonb) to authenticated;

-- Retour arrière (dans l'ordre) :
-- drop function if exists public.apporteur_onboarder(uuid, jsonb); drop function if exists public.apporteur_declarer_piste(uuid);
-- drop function if exists public.apporteur_noter_prospect(uuid, text); drop function if exists public.apporteur_maj_prospect(uuid, jsonb);
-- drop function if exists public.apporteur_ajouter_pistes(jsonb); drop function if exists public.apporteur_courant();
-- drop table if exists public.apporteur_prospect_notes;
-- delete from public.apporteur_prospects where statut = 'piste';
-- alter table public.apporteur_prospects drop column if exists client_user_id, drop column if exists onb_motif, drop column if exists onb_le,
--   drop column if exists onb_statut, drop column if exists onb, drop column if exists maj_le, drop column if exists cree_le,
--   drop column if exists rappel_le, drop column if exists departement, drop column if exists metier, drop column if exists email, drop column if exists etape;
-- alter table public.apporteur_prospects drop constraint apporteur_prospects_statut_check;
-- alter table public.apporteur_prospects add constraint apporteur_prospects_statut_check check (statut in ('declare', 'accepte', 'refuse'));
-- alter table public.apporteur_prospects alter column declare_le set not null;

-- ─ Ajout du 09/12/2026 (appliqué) : accès avant signature du contrat ─
-- Ugo, 09/12 : « tout ça on s'en fout pour l'instant là, envoie moi l'accès » (identité de Kairn pas encore saisie, Kbis non reçu).
alter table public.apporteurs add column if not exists acces_sans_contrat boolean not null default false;
create or replace function public.apporteur_courant() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.apporteurs where user_id = auth.uid() and statut = 'actif' and (contrat_signe_le is not null or acces_sans_contrat);
$$;
-- update public.apporteurs set acces_sans_contrat = true where email = '<apporteur>';
-- Retour arrière : recréer apporteur_courant sans « or acces_sans_contrat », puis alter table public.apporteurs drop column acces_sans_contrat;
