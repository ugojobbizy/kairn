-- 04/12/2026 : preuve de consentement de chaque lead (Ugo : « je joins à chaque lead une preuve datée du consentement
-- et tout ce qui concerne le RGPD » ; « Oui, construis-le »). Ajout seulement : rien n'est effacé ni modifié.
-- La date et l'heure de la demande restent recu_le (created_time de Meta à l'import).
-- Conservation : 3 ans au moins après la demande (décret n° 2026-662), calculée à l'affichage.
begin;

-- Ce que l'acheteur voit sur la fiche du lead (lisible par lui grâce à la règle existante leads_client_lit).
alter table public.leads add column if not exists meta_lead_id text;           -- identifiant du lead chez Meta
alter table public.leads add column if not exists form_id text;                -- identifiant du formulaire Meta
alter table public.leads add column if not exists form_nom text;               -- nom du formulaire (ex. PAC V3)
alter table public.leads add column if not exists pub text;                    -- publicité cliquée (ad_name)
alter table public.leads add column if not exists campagne text;               -- campagne (campaign_name)
alter table public.leads add column if not exists consentement_texte text;     -- texte exact de la case cochée
alter table public.leads add column if not exists rgpd_texte text;             -- mention RGPD affichée au particulier
alter table public.leads add column if not exists politique_url text;          -- lien de la politique de confidentialité

-- Textes de consentement, une fois par formulaire Meta (saisis par Ugo dans Kairn Admin).
create table if not exists public.formulaires_consentement (
  form_id text primary key,
  nom text,
  consentement_texte text not null,
  rgpd_texte text,
  politique_url text,
  maj_le timestamptz not null default now()
);
alter table public.formulaires_consentement enable row level security;
drop policy if exists formulaires_consentement_admin on public.formulaires_consentement;
create policy formulaires_consentement_admin on public.formulaires_consentement for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- À l'ajout d'un lead, les textes de son formulaire sont recopiés sur le lead : la preuve reste celle du jour,
-- même si le texte du formulaire change ensuite.
create or replace function public.leads_preuve_formulaire() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare f public.formulaires_consentement;
begin
  if new.form_id is not null and new.consentement_texte is null then
    select * into f from public.formulaires_consentement where form_id = new.form_id;
    if found then
      new.consentement_texte := f.consentement_texte;
      new.rgpd_texte := coalesce(new.rgpd_texte, f.rgpd_texte);
      new.politique_url := coalesce(new.politique_url, f.politique_url);
      new.form_nom := coalesce(new.form_nom, f.nom);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists leads_preuve_formulaire on public.leads;
create trigger leads_preuve_formulaire before insert on public.leads
  for each row execute function public.leads_preuve_formulaire();

commit;

-- 04/12/2026, second temps : réponse brute de Meta (lead et formulaire) gardée telle quelle, remplie par api/_preuve-meta.js.
alter table public.leads add column if not exists preuve_meta jsonb;
