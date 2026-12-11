-- Assistant automatique dans la bulle des espaces client et apporteur (Ugo, 11/12/2026). Additif : rien n'est effacé.
-- tickets.bot = true : l'assistant tient la conversation (elle n'alerte pas Ugo). false : c'est Kairn.
-- ticket_messages.bot = true : réponse écrite par l'assistant.
-- Retour arrière : redéployer la version d'avant ; les colonnes peuvent rester (elles valent false partout).
alter table public.tickets add column if not exists bot boolean not null default false;
alter table public.ticket_messages add column if not exists bot boolean not null default false;
create index if not exists ticket_messages_bot_jour on public.ticket_messages (created_at) where bot;
create index if not exists ticket_messages_auteur_jour on public.ticket_messages (auteur, created_at);

-- Ces deux marques ne sont posées que par le serveur : un client ne peut pas signer un message « assistant ».
drop policy if exists tickets_bot_serveur on public.tickets;
create policy tickets_bot_serveur on public.tickets as restrictive for insert to anon, authenticated with check (not bot);
drop policy if exists tmsg_bot_serveur on public.ticket_messages;
create policy tmsg_bot_serveur on public.ticket_messages as restrictive for insert to anon, authenticated with check (not bot);

-- Une réponse d'Ugo (Kairn Admin ou Telegram) reprend la main : l'assistant se tait dans cette conversation.
create or replace function public.ticket_message_maj() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  update public.tickets set maj_le = now(),
    repondu_le = case when new.de_kairn then now() else repondu_le end,
    dernier_client_le = case when new.de_kairn then dernier_client_le else now() end,
    bot = case when new.de_kairn and not new.bot then false else bot end
  where id = new.ticket_id;
  return new;
end $$;

-- Réponse de l'assistant, écrite par le serveur seulement. p_transmettre : la conversation passe à Kairn.
-- Si Ugo a répondu entre-temps, l'assistant n'écrit rien (rend null).
create or replace function public.ticket_repondre_bot(p_ticket uuid, p_texte text, p_transmettre boolean default false) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v_admin uuid; v_id uuid; v_bot boolean;
begin
  if nullif(btrim(p_texte), '') is null then raise exception 'message_vide'; end if;
  select bot into v_bot from public.tickets where id = p_ticket for update;
  if v_bot is distinct from true then return null; end if;
  select u.id into v_admin from auth.users u join public.admins a on lower(a.email) = lower(u.email) order by u.created_at limit 1;
  if v_admin is null then raise exception 'admin_introuvable'; end if;
  insert into public.ticket_messages (ticket_id, auteur, de_kairn, bot, texte) values (p_ticket, v_admin, true, true, left(btrim(p_texte), 4000)) returning id into v_id;
  if p_transmettre then update public.tickets set bot = false where id = p_ticket; end if;
  return v_id;
end $$;
revoke all on function public.ticket_repondre_bot(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.ticket_repondre_bot(uuid, text, boolean) to service_role;
