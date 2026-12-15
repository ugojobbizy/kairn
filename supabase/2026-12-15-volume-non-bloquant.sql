-- 15/12/2026, Ugo : « Ne rends pas bloquant le nombre de leads fixé à 20 ». L'envoi automatique continue au-delà du volume
-- commandé tant que la campagne n'est pas terminée (bouton « Terminer ») ; un lead hors zone est écarté par Ugo et ne compte plus.
create or replace function public.lead_instantane(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare v_l public.campagne_liens; v_c public.commandes; v_livres int; v_ok boolean; v_id uuid; v_motif text;
begin
  select * into v_l from public.campagne_liens where form_id = p->>'form_id';
  if not found or not v_l.actif then return jsonb_build_object('etat', 'lien_inactif'); end if;
  select * into v_c from public.commandes where id = v_l.commande_id for update;
  select count(*) into v_livres from public.leads where commande_id = v_c.id and not annule;
  v_motif := case when nullif(trim(p->>'telephone'), '') is null then 'sans_telephone'
    when v_c.user_id is null or v_c.plafond is null or v_c.statut not in ('ouverte', 'terminee') then 'commande_fermee'
    when v_livres >= v_c.plafond and v_c.etape = 'terminee' then 'commande_pleine'
    when v_livres < v_c.plafond and v_c.statut <> 'ouverte' then 'commande_fermee' end;
  v_ok := v_motif is null;
  insert into public.leads (recu_le, thematique, prix_ht, prenom, nom, telephone, email, code_postal, ville, statut_occupation, type_logement,
      chauffage, surface, reponses, source, meta_lead_id, form_id, form_nom, pub, campagne, consentement_texte, rgpd_texte, politique_url, preuve_meta,
      en_vente, client_id, commande_id, livre_le)
  values (coalesce((p->>'recu_le')::timestamptz, now()), v_c.thematique, coalesce(v_c.prix_unitaire, 0), p->>'prenom', p->>'nom', p->>'telephone', p->>'email',
      p->>'code_postal', p->>'ville', p->>'statut_occupation', p->>'type_logement', p->>'chauffage', p->>'surface', p->'reponses', 'instantane',
      p->>'meta_lead_id', p->>'form_id', v_l.nom, p->>'pub', p->>'campagne', p->>'consentement_texte', p->>'rgpd_texte', p->>'politique_url', p->'preuve_meta',
      false, case when v_ok then v_c.user_id end, case when v_ok then v_c.id end, case when v_ok then now() end)
  on conflict (meta_lead_id) where meta_lead_id is not null and origine_id is null do nothing
  returning id into v_id;
  if v_id is null then return jsonb_build_object('etat', 'deja'); end if;
  if not v_ok then return jsonb_build_object('etat', 'garde', 'motif', v_motif, 'id', v_id, 'societe', v_c.societe); end if;
  if v_livres + 1 >= v_c.plafond then update public.commandes set statut = 'terminee' where id = v_c.id; end if;
  return jsonb_build_object('etat', 'livre', 'id', v_id, 'n', v_livres + 1, 'plafond', v_c.plafond, 'societe', v_c.societe);
end $function$;

-- Écarter un lead hors zone sans attendre de litige. Le lead quitte l'espace du client, ne compte plus, et la commande se rouvre
-- s'il manque un lead. Pas de remise en vente au Leads Shop : le consentement nomme le client d'origine.
create or replace function public.admin_hors_zone(p_lead uuid)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_lead public.leads%rowtype;
begin
  if not public.is_admin() then raise exception 'interdit'; end if;
  perform 1 from public.commandes where id = (select commande_id from public.leads where id = p_lead) for update;
  select * into v_lead from public.leads where id = p_lead for update;
  if not found or v_lead.client_id is null or v_lead.annule then raise exception 'lead_invalide'; end if;
  update public.leads set annule = true where id = p_lead;
  insert into public.litiges (lead_id, client_id, motif, statut, reponse, traite_le)
    values (p_lead, v_lead.client_id, 'hors_zone', 'accepte', 'Hors de votre zone : retiré, il ne compte pas dans votre commande.', now())
    on conflict (lead_id) do update set motif = 'hors_zone', statut = 'accepte', reponse = excluded.reponse, traite_le = now();
  update public.commandes c set statut = 'ouverte' where c.id = v_lead.commande_id and c.statut = 'terminee' and c.type is distinct from 'shop'
    and (select count(*) from public.leads l where l.commande_id = c.id and not l.annule) < c.plafond;
end $function$;
revoke all on function public.admin_hors_zone(uuid) from public, anon;
grant execute on function public.admin_hors_zone(uuid) to authenticated, service_role;
