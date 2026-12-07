-- Lecture des pubs Kairn toutes les 5 minutes (CRM, 07/12/2026). À passer après la mise en ligne de api/_crm-meta.js.
-- Vercel Hobby n'a qu'une tâche par jour : c'est Supabase qui appelle /api/livraison { crmMeta: true }.
-- Le jeton est tiré au hasard ici, gardé dans Vault ; le serveur n'en lit que l'empreinte (reglages_serveur).
-- Retour arrière : select cron.unschedule('crm-meta');
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare v_jeton text;
begin
  select decrypted_secret into v_jeton from vault.decrypted_secrets where name = 'crm_cron';
  if v_jeton is null then
    v_jeton := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    perform vault.create_secret(v_jeton, 'crm_cron', 'Appel de /api/livraison { crmMeta } par pg_cron');
  end if;
  insert into public.reglages_serveur (cle, valeur) values ('crm_cron_sha256', encode(sha256(convert_to(v_jeton, 'UTF8')), 'hex'))
  on conflict (cle) do update set valeur = excluded.valeur, maj_le = now();
end $$;

select cron.schedule('crm-meta', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://www.kairnagency.com/api/livraison',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'crm_cron')),
    body := '{"crmMeta": true}'::jsonb,
    timeout_milliseconds := 60000);
$$);
-- pg_cron garde une ligne par passage : purge chaque nuit au-delà de 7 jours.
select cron.schedule('crm-meta-purge', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
