-- Acceptation des CGV à la commande (14/12/2026), base Supabase « kairn » (bmqvlwdbwfnafuovzzhi).
-- Ugo, 14/12/2026 : « fais le accepter quand il passe une commande automatiquement ».
-- Les écrans de commande affichent « En envoyant cette demande, vous acceptez les CGV » et transmettent la version affichée ;
-- la date d'acceptation est posée par la base. Une commande sans version transmise (avant le 14/12/2026) reste vide : rien n'est inventé.
-- Retour arrière : en fin de fichier.

alter table public.commandes add column if not exists cgv_version text;
alter table public.commandes add column if not exists cgv_acceptees_le timestamptz;
alter table public.commandes drop constraint if exists commandes_cgv_version_format;
alter table public.commandes add constraint commandes_cgv_version_format check (cgv_version is null or cgv_version ~ '^\d{4}-\d{2}-\d{2}$');

create or replace function public.commandes_cgv_date() returns trigger
language plpgsql set search_path = public as $$
begin
  new.cgv_acceptees_le := case when new.cgv_version is null then null else now() end;
  return new;
end $$;
drop trigger if exists commandes_cgv_date on public.commandes;
create trigger commandes_cgv_date before insert on public.commandes for each row execute function public.commandes_cgv_date();

-- Paramètre ajouté avec une valeur par défaut : les appels sans p_cgv continuent de marcher. L'ancienne signature est retirée
-- dans la même transaction, sinon l'API ne saurait plus laquelle appeler.
drop function public.site_commande_insert(text, text, text, text, text, text, text, text, text, text, text);
create function public.site_commande_insert(p_souhait text, p_societe text, p_nom text, p_email text, p_telephone text, p_thematique text,
  p_volume text, p_zone text, p_siret text, p_page text, p_source text default null, p_cgv text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_id uuid;
begin
  insert into public.commandes (souhait, societe, nom, email, telephone, thematique, volume, zone, siret, page, source, cgv_version)
  values (p_souhait, left(p_societe, 120), left(p_nom, 120), left(p_email, 120), left(p_telephone, 20),
          left(p_thematique, 40), left(p_volume, 20), left(p_zone, 200), left(p_siret, 20), left(p_page, 200), left(p_source, 300), p_cgv)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.site_commande_insert(text, text, text, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.site_commande_insert(text, text, text, text, text, text, text, text, text, text, text, text) to anon, authenticated, service_role;

drop function public.shop_acheter(uuid[]);
create function public.shop_acheter(p_ids uuid[], p_cgv text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare
  v_cmd uuid; v_n int; v_total numeric; v_client public.clients%rowtype; v_email text; v_them text;
begin
  select * into v_client from public.clients where user_id = auth.uid();
  if not found then raise exception 'pas_client'; end if;
  if p_ids is null or array_length(p_ids, 1) is null or array_length(p_ids, 1) > 500 then raise exception 'selection_invalide'; end if;
  perform 1 from public.leads where id = any(p_ids) and client_id is null and not annule and en_vente and deja_transmis
    and (exclu_client is null or exclu_client <> auth.uid())
    and (consentement_jusqu is null or consentement_jusqu >= current_date) for update skip locked;
  select count(*), sum(prix_ht), case when count(distinct thematique) = 1 then min(thematique) else 'Mixte' end
    into v_n, v_total, v_them
    from public.leads where id = any(p_ids) and client_id is null and not annule and en_vente and deja_transmis
      and (exclu_client is null or exclu_client <> auth.uid())
      and (consentement_jusqu is null or consentement_jusqu >= current_date);
  if v_n = 0 then raise exception 'plus_disponible'; end if;
  select email into v_email from auth.users where id = auth.uid();
  insert into public.commandes (user_id, souhait, type, societe, nom, email, telephone, siret, thematique, volume, page,
                                statut, etape, bdc_numero, plafond, prix_unitaire, montant_ht, approuve_le, cgv_version)
  values (auth.uid(), 'leads', 'shop', v_client.societe, v_client.prenom, v_email, v_client.telephone, v_client.siret, v_them,
          v_n::text, '/espace/shop', 'terminee', 'terminee', public.bdc_suivant(), v_n, round(v_total / v_n, 2), v_total, now(), p_cgv)
  returning id into v_cmd;
  update public.leads set client_id = auth.uid(), commande_id = v_cmd, livre_le = now()
    where id = any(p_ids) and client_id is null and not annule and en_vente and deja_transmis
      and (exclu_client is null or exclu_client <> auth.uid())
      and (consentement_jusqu is null or consentement_jusqu >= current_date);
  return v_cmd;
end $$;
revoke all on function public.shop_acheter(uuid[], text) from public, anon;
grant execute on function public.shop_acheter(uuid[], text) to authenticated, service_role;

notify pgrst, 'reload schema';

-- Retour arrière : remettre d'abord le site d'avant (il n'envoie pas p_cgv ni cgv_version), puis, si besoin,
--   drop trigger commandes_cgv_date on public.commandes; drop function public.commandes_cgv_date();
-- Les deux fonctions peuvent rester : sans p_cgv, elles se comportent comme avant. Garder les colonnes : ce sont des preuves.
