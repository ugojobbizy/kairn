-- CRM : qualification pendant l'appel (02/01/2027), base « kairn ». Ajouts seulement.
-- Ugo, 02/01/2027 : « lorsque j'appelle un client je dois pouvoir cliquer sur des boutons pour le qualifier » : activités (colonne
-- metiers, déjà là), s'il achète déjà des leads, son volume actuel par mois, puis « quels leads il veut et quelle quantité ».
-- Droits : ceux de la table (administrateur seulement).
-- Retour arrière : alter table public.crm_contacts drop column metier_autre, drop column achete_leads, drop column leads_actuels_mois,
--   drop column leads_voulus, drop column leads_voulus_autre;
alter table public.crm_contacts
  add column if not exists metier_autre text,
  add column if not exists achete_leads boolean,                -- vide = pas encore demandé
  add column if not exists leads_actuels_mois integer check (leads_actuels_mois > 0),
  add column if not exists leads_voulus jsonb not null default '{}' check (jsonb_typeof(leads_voulus) = 'object'), -- {"PAC": 30, "ITE": null} : par mois, null = quantité à préciser
  add column if not exists leads_voulus_autre text;
