-- CRM d'Ugo dans Kairn Admin (07/12/2026, demande d'Ugo : « un CRM perso pour toutes les demandes entrantes, relié à mes
-- campagnes, […] enrichir des fiches clients à chaque fois que je démarche quelqu'un pour que […] j'ai une trace de tout »).
-- Les pros seulement (acheteurs de leads), jamais les particuliers. Une personne = une fiche, reconnue par son téléphone.
-- Ajouts seulement : aucune table existante n'est modifiée, trois déclencheurs recopient leurs nouvelles lignes dans le CRM.
-- Retour arrière :
--   drop trigger crm_leads_site on public.leads_site; drop trigger crm_commandes on public.commandes;
--   drop trigger crm_clients on public.clients;   (les tables crm_* peuvent rester)
begin;

-- ─ Tables ─
create table if not exists public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  -- Entreprise
  entreprise text,
  type_entreprise text,
  activite text,
  metiers text[] not null default '{}',
  effectif text,
  rge boolean,
  siret text,
  site text,
  code_postal text,
  ville text,
  departements text,
  -- Contact
  prenom text,
  nom text,
  fonction text,
  telephone text,
  tel_cle text generated always as (
    case when length(regexp_replace(coalesce(telephone, ''), '\D', '', 'g')) >= 9
      then right(regexp_replace(telephone, '\D', '', 'g'), 9) end) stored,
  email text,
  -- Suivi
  statut text not null default 'nouveau' check (statut in ('nouveau', 'contacte', 'discussion', 'rdv', 'offre', 'client', 'perdu')),
  motif_perte text,
  ne_plus_contacter boolean not null default false,
  demande_le timestamptz,         -- dernière demande entrante
  traite_le timestamptz,          -- dernière prise en charge : « à rappeler » tant que demande_le est plus récent
  dernier_contact_le timestamptz,
  dernier_echange text,           -- texte du dernier échange ou de la dernière note (tenu par déclencheur)
  relance_le date,
  rdv_le timestamptz,
  -- Origine (première connue)
  origine text not null default 'autre',
  campagne text,
  campaign_id text,
  pub text,
  ad_id text,
  client_id uuid unique references public.clients(user_id) on delete set null
);
create unique index if not exists crm_contacts_tel on public.crm_contacts (tel_cle) where tel_cle is not null;
create index if not exists crm_contacts_email on public.crm_contacts (lower(email));

create table if not exists public.crm_journal (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  le timestamptz not null default now(),
  type text not null check (type in ('demande', 'appel', 'nrp', 'whatsapp', 'email', 'rdv', 'note', 'statut', 'client')),
  texte text,
  details jsonb not null default '{}',
  source_table text,
  source_id text,
  unique (source_table, source_id)
);
create index if not exists crm_journal_contact on public.crm_journal (contact_id, le desc);

-- Dépense cumulée de chaque pub Kairn, lue chez Meta (api/_crm-meta.js).
create table if not exists public.crm_pubs (
  ad_id text primary key,
  pub text,
  campaign_id text,
  campagne text,
  depense numeric not null default 0,
  maj_le timestamptz not null default now()
);

-- Demandes non rangées, avec leur motif : affichées dans le CRM, jamais perdues en silence.
create table if not exists public.crm_rejets (
  id uuid primary key default gen_random_uuid(),
  le timestamptz not null default now(),
  source_table text not null,
  source_id text not null,
  motif text not null,
  unique (source_table, source_id)
);

-- Demandes dont la fiche a été supprimée : sans donnée personnelle, évite que la lecture de Meta les recrée.
create table if not exists public.crm_effaces (
  source_table text not null,
  source_id text not null,
  primary key (source_table, source_id)
);

-- Dernière lecture de Meta (réussite, erreur).
create table if not exists public.crm_etat (
  cle text primary key,
  ok_le timestamptz,
  pubs_le timestamptz,
  essai_le timestamptz,
  erreur text
);

alter table public.crm_contacts enable row level security;
alter table public.crm_journal enable row level security;
alter table public.crm_pubs enable row level security;
alter table public.crm_rejets enable row level security;
alter table public.crm_effaces enable row level security;
alter table public.crm_etat enable row level security;
create policy crm_contacts_admin on public.crm_contacts for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy crm_journal_admin on public.crm_journal for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy crm_pubs_admin on public.crm_pubs for select to authenticated using (public.is_admin());
create policy crm_rejets_admin on public.crm_rejets for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy crm_etat_admin on public.crm_etat for select to authenticated using (public.is_admin());
revoke all on public.crm_contacts, public.crm_journal, public.crm_pubs, public.crm_rejets, public.crm_effaces, public.crm_etat from anon, authenticated;
grant select, insert, update, delete on public.crm_contacts, public.crm_journal, public.crm_rejets to authenticated;
grant select on public.crm_pubs, public.crm_etat to authenticated;
grant all on public.crm_contacts, public.crm_journal, public.crm_pubs, public.crm_rejets, public.crm_effaces, public.crm_etat to service_role;

-- ─ Dernier échange de la fiche ─
create or replace function public.crm_dernier_echange() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := case when tg_op = 'DELETE' then old.contact_id else new.contact_id end;
begin
  update public.crm_contacts set maj_le = now(), dernier_echange = (
    select left(j.texte, 300) from public.crm_journal j
    where j.contact_id = v_id and j.type not in ('statut', 'demande', 'client') and coalesce(j.texte, '') <> ''
    order by j.le desc limit 1)
  where id = v_id;
  return null;
end $$;
drop trigger if exists crm_journal_echange on public.crm_journal;
create trigger crm_journal_echange after insert or update or delete on public.crm_journal
  for each row execute function public.crm_dernier_echange();

-- ─ Réception d'une demande (site, pubs Meta) ou d'un client ─
-- Retrouve la fiche (même demande, client, téléphone, puis e-mail) ou la crée, complète les champs vides sans rien écraser,
-- et ajoute la demande à l'historique. Une même demande (source_table, source_id) n'entre qu'une fois.
create or replace function public.crm_recevoir(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_table text := p ->> 'source_table';
  v_source text := p ->> 'source_id';
  v_type text := coalesce(p ->> 'type', 'demande');
  v_le timestamptz := coalesce((p ->> 'le')::timestamptz, now());
  v_tel text := nullif(btrim(p ->> 'telephone'), '');
  v_chiffres text := regexp_replace(coalesce(p ->> 'telephone', ''), '\D', '', 'g');
  v_cle text := case when length(v_chiffres) >= 9 then right(v_chiffres, 9) end;
  v_email text := lower(nullif(btrim(p ->> 'email'), ''));
  v_client uuid := (p ->> 'client_id')::uuid;
  v_metier text := nullif(p ->> 'metier', '');
  v_rdv timestamptz := (p ->> 'rdv_le')::timestamptz;
  v_id uuid;
  v_deja boolean := false;
begin
  if v_table is null or v_source is null then raise exception 'crm_source_manquante'; end if;
  if exists (select 1 from public.crm_effaces e where e.source_table = v_table and e.source_id = v_source) then
    return jsonb_build_object('id', null, 'nouveau', false);
  end if;

  select j.contact_id into v_id from public.crm_journal j where j.source_table = v_table and j.source_id = v_source;
  v_deja := v_id is not null;
  if v_id is null and v_client is not null then select c.id into v_id from public.crm_contacts c where c.client_id = v_client; end if;
  if v_id is null and v_cle is not null then select c.id into v_id from public.crm_contacts c where c.tel_cle = v_cle; end if;
  if v_id is null and v_email is not null then
    select c.id into v_id from public.crm_contacts c where lower(c.email) = v_email order by c.created_at limit 1;
  end if;
  if v_id is null then
    insert into public.crm_contacts (created_at, telephone, origine) values (v_le, v_tel, coalesce(p ->> 'origine', 'autre'))
    on conflict (tel_cle) where tel_cle is not null do nothing returning id into v_id;
    if v_id is null then select c.id into v_id from public.crm_contacts c where c.tel_cle = v_cle; end if;
  end if;

  update public.crm_contacts c set
    maj_le = now(),
    entreprise = coalesce(c.entreprise, nullif(btrim(p ->> 'entreprise'), '')),
    prenom = coalesce(c.prenom, nullif(btrim(p ->> 'prenom'), '')),
    nom = coalesce(c.nom, nullif(btrim(p ->> 'nom'), '')),
    -- Le numéro d'une autre fiche n'est jamais recopié ici.
    telephone = coalesce(c.telephone, case when v_cle is null or not exists (select 1 from public.crm_contacts x where x.tel_cle = v_cle and x.id <> c.id) then v_tel end),
    email = coalesce(c.email, v_email),
    siret = coalesce(c.siret, nullif(btrim(p ->> 'siret'), '')),
    departements = coalesce(c.departements, nullif(btrim(p ->> 'departements'), '')),
    metiers = case when v_metier is null or v_metier = any (c.metiers) then c.metiers else c.metiers || v_metier end,
    campagne = coalesce(c.campagne, nullif(p ->> 'campagne', '')),
    campaign_id = coalesce(c.campaign_id, nullif(p ->> 'campaign_id', '')),
    pub = coalesce(c.pub, nullif(p ->> 'pub', '')),
    ad_id = coalesce(c.ad_id, nullif(p ->> 'ad_id', '')),
    client_id = coalesce(c.client_id, v_client),
    rdv_le = coalesce(v_rdv, c.rdv_le),
    demande_le = case when v_type = 'demande' and not v_deja then greatest(c.demande_le, v_le) else c.demande_le end,
    traite_le = greatest(c.traite_le, (p ->> 'traite_le')::timestamptz),
    statut = case
      when v_client is not null or c.statut = 'client' then 'client'
      when v_rdv is not null and c.statut in ('nouveau', 'contacte', 'discussion', 'perdu') then 'rdv'
      when v_type = 'demande' and not v_deja and c.statut = 'perdu' then 'nouveau'
      else c.statut end
  where c.id = v_id;

  insert into public.crm_journal (contact_id, le, type, texte, details, source_table, source_id)
  values (v_id, v_le, v_type, p ->> 'texte', coalesce(p -> 'details', '{}'), v_table, v_source)
  on conflict (source_table, source_id) do update set texte = excluded.texte, details = excluded.details;
  delete from public.crm_rejets r where r.source_table = v_table and r.source_id = v_source;
  return jsonb_build_object('id', v_id, 'nouveau', not v_deja);
end $$;

-- Une erreur du CRM est notée dans crm_rejets et ne bloque jamais l'enregistrement d'origine.
create or replace function public.crm_rejeter(p_table text, p_id text, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.crm_rejets (source_table, source_id, motif) values (p_table, p_id, left(p_motif, 300))
  on conflict (source_table, source_id) do update set motif = excluded.motif, le = now();
exception when others then raise warning 'crm_rejeter : %', sqlerrm;
end $$;

-- ─ Ce qui entre depuis le site ─
create or replace function public.crm_ligne_site(l public.leads_site) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'source_table', 'leads_site', 'source_id', l.id, 'le', l.created_at, 'origine', 'site',
    'telephone', l.phone, 'prenom', l.first_name, 'entreprise', l.company, 'email', l.email, 'rdv_le', l.slot, 'traite_le', l.traite_le,
    'campagne', l.utm_campaign, 'pub', l.utm_content,
    'texte', case when l.slot is not null then 'Rendez-vous réservé sur le site' else 'Numéro laissé sur le site' end,
    'details', jsonb_strip_nulls(jsonb_build_object('Téléphone', l.phone, 'Page', l.page, 'Arrivé par', l.source, 'UTM', nullif(concat_ws(' / ', l.utm_source, l.utm_campaign, l.utm_content), ''))));
$$;
create or replace function public.crm_ligne_commande(c public.commandes) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'source_table', 'commandes', 'source_id', c.id, 'le', c.created_at, 'origine', 'site',
    'telephone', c.telephone, 'nom', c.nom, 'entreprise', c.societe, 'email', c.email, 'siret', c.siret, 'departements', c.zone,
    'metier', c.thematique, 'traite_le', coalesce(c.traite_le, case when c.statut = 'refusee' then c.created_at end),
    'texte', case c.souhait when 'accompagnement' then 'Formulaire Commander : être accompagné' else 'Formulaire Commander : acheter des leads' end,
    'details', jsonb_strip_nulls(jsonb_build_object('Téléphone', c.telephone, 'Métier', c.thematique, 'Volume par semaine', c.volume, 'Zone', c.zone, 'Message', c.message, 'Arrivé par', c.source)));
$$;
create or replace function public.crm_ligne_client(k public.clients) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'source_table', 'clients', 'source_id', k.user_id, 'le', k.created_at, 'type', 'client', 'origine', 'autre', 'client_id', k.user_id,
    'telephone', k.telephone, 'prenom', k.prenom, 'entreprise', k.societe, 'siret', k.siret,
    'email', (select u.email from auth.users u where u.id = k.user_id), 'texte', 'Espace client ouvert');
$$;

create or replace function public.crm_depuis_site() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin perform public.crm_recevoir(public.crm_ligne_site(new));
  exception when others then perform public.crm_rejeter('leads_site', new.id::text, sqlerrm); end;
  return null;
end $$;
create or replace function public.crm_depuis_commande() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin perform public.crm_recevoir(public.crm_ligne_commande(new));
  exception when others then perform public.crm_rejeter('commandes', new.id::text, sqlerrm); end;
  return null;
end $$;
create or replace function public.crm_depuis_client() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin perform public.crm_recevoir(public.crm_ligne_client(new));
  exception when others then perform public.crm_rejeter('clients', new.user_id::text, sqlerrm); end;
  return null;
end $$;
drop trigger if exists crm_leads_site on public.leads_site;
create trigger crm_leads_site after insert or update of first_name, company, email, slot on public.leads_site
  for each row execute function public.crm_depuis_site();
drop trigger if exists crm_commandes on public.commandes;
create trigger crm_commandes after insert on public.commandes
  for each row when (new.user_id is null) execute function public.crm_depuis_commande();
drop trigger if exists crm_clients on public.clients;
create trigger crm_clients after insert or update of societe, prenom, telephone, siret on public.clients
  for each row execute function public.crm_depuis_client();

-- ─ Actions de l'écran (droits de l'appelant : les règles is_admin() s'appliquent) ─
-- Un échange (appel, nrp, whatsapp, email, rdv) date le contact, sort la demande de « à rappeler » et remplace la relance.
-- Une note n'y touche pas, sauf si une relance est donnée.
create or replace function public.crm_noter(p_contact uuid, p_type text, p_texte text default null, p_relance date default null, p_rdv timestamptz default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_echange boolean := p_type in ('appel', 'nrp', 'whatsapp', 'email', 'rdv');
begin
  if not v_echange and p_type <> 'note' then raise exception 'type_inconnu'; end if;
  update public.crm_contacts c set
    dernier_contact_le = case when v_echange then now() else c.dernier_contact_le end,
    traite_le = case when v_echange then now() else c.traite_le end,
    relance_le = case when v_echange then p_relance else coalesce(p_relance, c.relance_le) end,
    rdv_le = case when p_type = 'rdv' then p_rdv else c.rdv_le end,
    statut = case when p_type = 'rdv' and c.statut not in ('client', 'offre') then 'rdv'
                  when v_echange and c.statut = 'nouveau' then 'contacte' else c.statut end
  where c.id = p_contact;
  if not found then raise exception 'interdit'; end if;
  insert into public.crm_journal (contact_id, type, texte, details) values (p_contact, p_type, nullif(btrim(p_texte), ''),
    jsonb_strip_nulls(jsonb_build_object('relance_le', p_relance, 'rdv_le', p_rdv)));
end $$;

create or replace function public.crm_changer_statut(p_contact uuid, p_statut text, p_motif text default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_avant text;
begin
  select statut into v_avant from public.crm_contacts where id = p_contact for update;
  if v_avant is null then raise exception 'interdit'; end if;
  if v_avant = p_statut then return; end if;
  update public.crm_contacts c set statut = p_statut, traite_le = now(),
    motif_perte = case when p_statut = 'perdu' then nullif(btrim(p_motif), '') end,
    relance_le = case when p_statut = 'perdu' then null else c.relance_le end
  where c.id = p_contact;
  insert into public.crm_journal (contact_id, type, texte, details)
  values (p_contact, 'statut', nullif(btrim(p_motif), ''), jsonb_build_object('de', v_avant, 'vers', p_statut));
end $$;

-- Suppression complète d'un prospect (droit à l'effacement) : la fiche, son historique et ses demandes du site.
-- Refusée pour un client : ses commandes et factures doivent rester.
create or replace function public.crm_supprimer(p_contact uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'interdit'; end if;
  if exists (select 1 from public.crm_contacts where id = p_contact and client_id is not null) then raise exception 'crm_client'; end if;
  insert into public.crm_effaces (source_table, source_id)
    select j.source_table, j.source_id from public.crm_journal j where j.contact_id = p_contact and j.source_id is not null
    on conflict do nothing;
  delete from public.leads_site l using public.crm_journal j where j.contact_id = p_contact and j.source_table = 'leads_site' and j.source_id = l.id::text;
  delete from public.commandes c using public.crm_journal j where j.contact_id = p_contact and j.source_table = 'commandes' and j.source_id = c.id::text and c.user_id is null;
  delete from public.crm_contacts where id = p_contact;
end $$;

revoke all on function public.crm_recevoir(jsonb), public.crm_rejeter(text, text, text), public.crm_dernier_echange(),
  public.crm_ligne_site(public.leads_site), public.crm_ligne_commande(public.commandes), public.crm_ligne_client(public.clients),
  public.crm_depuis_site(), public.crm_depuis_commande(), public.crm_depuis_client(),
  public.crm_noter(uuid, text, text, date, timestamptz), public.crm_changer_statut(uuid, text, text), public.crm_supprimer(uuid)
  from public, anon, authenticated;
grant execute on function public.crm_recevoir(jsonb), public.crm_rejeter(text, text, text) to service_role;
grant execute on function public.crm_noter(uuid, text, text, date, timestamptz), public.crm_changer_statut(uuid, text, text), public.crm_supprimer(uuid) to authenticated;

-- ─ Reprise de l'existant, dans l'ordre d'arrivée ─
do $$
declare r record;
begin
  for r in
    select created_at, public.crm_ligne_site(l) p from public.leads_site l
    union all select created_at, public.crm_ligne_commande(c) from public.commandes c where c.user_id is null
    union all select created_at, public.crm_ligne_client(k) from public.clients k
    order by 1
  loop
    begin perform public.crm_recevoir(r.p);
    exception when others then perform public.crm_rejeter(r.p ->> 'source_table', r.p ->> 'source_id', sqlerrm); end;
  end loop;
end $$;

commit;
