-- CRM : suppression d'un client (Ugo, 11/12/2026 : « laisse moi la possibilité de supprimer un client »), base « kairn ».
-- Ajoute une fonction, ne supprime rien par elle-même. Retour arrière : drop function public.crm_supprimer_client(uuid).
--   Commande ouverte          : refus, il faut d'abord la terminer (sinon des contacts seraient livrés dans le vide).
--   Bons de commande, contacts livrés ou commission versée : la fiche et l'espace partent, ces pièces restent (comptabilité).
--   Sinon                     : tout part, compte de connexion compris (sauf s'il sert aussi à un admin ou à un apporteur).
-- Rend 'tout' ou 'pieces_gardees'.
create or replace function public.crm_supprimer_client(p_client uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  k public.clients;
  v_contact uuid;
  v_pieces boolean;
begin
  if not public.is_admin() then raise exception 'interdit'; end if;
  select * into k from public.clients where user_id = p_client for update;
  if k.user_id is null then raise exception 'interdit'; end if;
  if exists (select 1 from public.commandes c where c.user_id = p_client and c.statut = 'ouverte') then raise exception 'crm_commande_ouverte'; end if;
  v_pieces := exists (select 1 from public.commandes c where c.user_id = p_client and c.bdc_numero is not null)
    or exists (select 1 from public.leads l where l.client_id = p_client)
    or exists (select 1 from public.commission_versements v where v.client_id = p_client);

  -- Le nom du client reste lisible sur ses bons de commande une fois la fiche partie.
  update public.commandes c set societe = coalesce(c.societe, k.societe), siret = coalesce(c.siret, k.siret)
    where c.user_id = p_client and c.bdc_numero is not null;
  delete from public.commandes c where c.user_id = p_client and c.bdc_numero is null;

  select id into v_contact from public.crm_contacts where client_id = p_client;
  if v_contact is not null then
    -- « clients » n'est pas retenu : rouvrir un espace à cette adresse doit recréer une fiche.
    insert into public.crm_effaces (source_table, source_id)
      select j.source_table, j.source_id from public.crm_journal j where j.contact_id = v_contact and j.source_id is not null and j.source_table <> 'clients'
      on conflict do nothing;
    delete from public.leads_site l using public.crm_journal j where j.contact_id = v_contact and j.source_table = 'leads_site' and j.source_id = l.id::text;
    delete from public.commandes c using public.crm_journal j where j.contact_id = v_contact and j.source_table = 'commandes' and j.source_id = c.id::text and c.user_id is null and c.bdc_numero is null;
    delete from public.crm_contacts where id = v_contact;
  end if;

  delete from public.push_abonnements where user_id = p_client;
  delete from public.client_prefs where user_id = p_client;
  delete from public.clients where user_id = p_client;
  if not v_pieces
    and not exists (select 1 from public.apporteurs a where a.user_id = p_client)
    and not exists (select 1 from public.admins a join auth.users u on lower(u.email) = lower(a.email) where u.id = p_client) then
    delete from auth.users where id = p_client;
  end if;
  return case when v_pieces then 'pieces_gardees' else 'tout' end;
end $$;
revoke all on function public.crm_supprimer_client(uuid) from public, anon, authenticated;
grant execute on function public.crm_supprimer_client(uuid) to authenticated;
