-- À passer après la mise en ligne de api/_leads-instantanes.js. Même jeton que crm-meta (Vault « crm_cron »).
-- N'appelle le site que si au moins un formulaire est relié. Retour arrière : select cron.unschedule('leads-instantanes');
select cron.schedule('leads-instantanes', '20 seconds', $$
  select net.http_post(
    url := 'https://www.kairnagency.com/api/livraison',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'crm_cron')),
    body := '{"leadsInstantanes": true}'::jsonb,
    timeout_milliseconds := 30000)
  where exists (select 1 from public.campagne_liens where actif);
$$);
