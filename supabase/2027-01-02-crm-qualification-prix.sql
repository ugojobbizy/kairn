-- CRM : prix payé par lead et fournisseur actuel, dans la qualification (02/01/2027, accord d'Ugo). Base « kairn », ajouts seulement.
-- Retour arrière : alter table public.crm_contacts drop column prix_lead_actuel, drop column fournisseur_leads;
alter table public.crm_contacts
  add column if not exists prix_lead_actuel numeric(8,2) check (prix_lead_actuel > 0),  -- euros par lead
  add column if not exists fournisseur_leads text;
