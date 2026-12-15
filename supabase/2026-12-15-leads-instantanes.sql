-- 15/12/2026 (Ugo : « Dès que le lead tombe, il faut qu'il soit instantanément envoyé sur sa plateforme »).
-- 1. Combles, toiture et fenêtres acceptés dans les leads (jusqu'ici : PAC, ITE, PPV seulement).
-- 2. campagne_liens : un formulaire Meta relié à une commande ouverte ; ses leads partent seuls chez le client.
-- Ajout seulement. Retour arrière : select cron.unschedule('leads-instantanes'); update campagne_liens set actif = false;
begin;

alter table public.leads drop constraint if exists leads_thematique_check;
alter table public.leads add constraint leads_thematique_check
  check (thematique = any (array['PAC', 'ITE', 'PPV', 'COMBLES', 'TOITURE', 'MENUISERIE']));

alter table public.leads add column if not exists reponses jsonb;                -- réponses du formulaire sans colonne dédiée
alter table public.leads add column if not exists alerte_le timestamptz;         -- client prévenu (envoi automatique seulement)
alter table public.leads add column if not exists alerte_essai_le timestamptz;   -- dernier essai
alter table public.leads add column if not exists alerte_essais integer not null default 0;
-- Un lead Meta n'entre qu'une fois (les copies « hors zone » du shop portent origine_id).
create unique index if not exists leads_meta_unique on public.leads (meta_lead_id) where meta_lead_id is not null and origine_id is null;

create table if not exists public.campagne_liens (
  form_id text primary key check (form_id ~ '^\d{5,25}$'),
  commande_id uuid not null references public.commandes(id) on delete cascade,
  page_id text,
  nom text,
  formulaire jsonb,                 -- questions et mentions légales, lues chez Meta au moment du lien
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  ok_le timestamptz,                -- dernière lecture réussie
  erreur text,
  erreur_depuis timestamptz,
  erreur_alertee boolean not null default false,
  pause_jusqu timestamptz           -- Meta demande de ralentir
);
create index if not exists campagne_liens_commande on public.campagne_liens (commande_id);
alter table public.campagne_liens enable row level security;
drop policy if exists campagne_liens_admin on public.campagne_liens;
create policy campagne_liens_admin on public.campagne_liens for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.campagne_liens from anon;

-- Reçoit un lead Meta et le livre à la commande reliée. Au-delà du volume commandé (ou sans téléphone, ou commande fermée),
-- le lead est gardé au stock, jamais mis en vente tout seul : le formulaire nomme un seul acheteur.
create or replace function public.lead_instantane(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_l public.campagne_liens; v_c public.commandes; v_livres int; v_ok boolean; v_id uuid; v_motif text;
begin
  select * into v_l from public.campagne_liens where form_id = p->>'form_id';
  if not found or not v_l.actif then return jsonb_build_object('etat', 'lien_inactif'); end if;
  select * into v_c from public.commandes where id = v_l.commande_id for update;
  select count(*) into v_livres from public.leads where commande_id = v_c.id and not annule;
  v_motif := case when nullif(trim(p->>'telephone'), '') is null then 'sans_telephone'
    when v_c.user_id is null or v_c.plafond is null or v_c.statut not in ('ouverte', 'terminee') then 'commande_fermee'
    when v_livres >= v_c.plafond then 'commande_pleine' when v_c.statut <> 'ouverte' then 'commande_fermee' end;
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
end $$;
revoke all on function public.lead_instantane(jsonb) from public, anon, authenticated;
grant execute on function public.lead_instantane(jsonb) to service_role;

commit;
