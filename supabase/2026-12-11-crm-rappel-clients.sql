-- CRM : bouton « À rappeler » et suivi séparé des clients (11/12/2026), base « kairn ». Ajouts seulement.
-- Ugo, 11/12/2026 : « crée moi un bouton "A rappeler" pour que je les voie d'un coup d'œil », « prospects, client, les deux
-- catégories doivent bien être distinctes et le traitement doit l'être aussi ». Étapes client choisies à cliquer : suivi de campagne.
-- Retour arrière : rejouer crm_noter et crm_changer_statut depuis 2026-12-07-crm.sql ; les deux colonnes peuvent rester.

alter table public.crm_contacts add column if not exists a_rappeler_le timestamptz;  -- posé à la main ; vide = pas à rappeler
alter table public.crm_contacts add column if not exists etape_client text           -- vide = Onboarding
  check (etape_client in ('onboarding', 'preparation', 'en_ligne', 'renouveler', 'arrete'));

-- « À rappeler » s'éteint quand on l'a eu (appel, RDV) ou qu'une date de relance prend le relais.
-- « Pas de réponse » sans date le garde allumé, y compris pour une demande entrante.
create or replace function public.crm_noter(p_contact uuid, p_type text, p_texte text default null, p_relance date default null, p_rdv timestamptz default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_echange boolean := p_type in ('appel', 'nrp', 'whatsapp', 'email', 'rdv');
begin
  if not v_echange and p_type <> 'note' then raise exception 'type_inconnu'; end if;
  update public.crm_contacts c set
    dernier_contact_le = case when v_echange then now() else c.dernier_contact_le end,
    traite_le = case when v_echange then now() else c.traite_le end,
    a_rappeler_le = case
      when p_type in ('appel', 'rdv') or (v_echange and p_relance is not null) then null
      when p_type = 'nrp' and c.demande_le is not null and (c.traite_le is null or c.traite_le < c.demande_le) then coalesce(c.a_rappeler_le, now())
      else c.a_rappeler_le end,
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
    a_rappeler_le = case when p_statut = 'perdu' then null else c.a_rappeler_le end,
    relance_le = case when p_statut = 'perdu' then null else c.relance_le end
  where c.id = p_contact;
  insert into public.crm_journal (contact_id, type, texte, details)
  values (p_contact, 'statut', nullif(btrim(p_motif), ''), jsonb_build_object('de', v_avant, 'vers', p_statut));
end $$;

-- Étape d'un client : sans effet sur « à rappeler », refusée pour un prospect.
create or replace function public.crm_changer_etape(p_contact uuid, p_etape text)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_avant text;
begin
  select coalesce(etape_client, 'onboarding') into v_avant from public.crm_contacts where id = p_contact and statut = 'client' for update;
  if v_avant is null then raise exception 'interdit'; end if;
  if v_avant = p_etape then return; end if;
  update public.crm_contacts set etape_client = p_etape, maj_le = now() where id = p_contact;
  insert into public.crm_journal (contact_id, type, details) values (p_contact, 'statut', jsonb_build_object('de', v_avant, 'vers', p_etape));
end $$;
revoke all on function public.crm_changer_etape(uuid, text) from public, anon, authenticated;
grant execute on function public.crm_changer_etape(uuid, text) to authenticated;
