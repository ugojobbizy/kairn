// Envoi d'un message Telegram à Ugo (bot @BotFather). Variables Vercel : TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID.
// Rend false si l'envoi échoue, sinon le numéro du message (ou true).
export async function telegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) {
    console.warn('[notif] Telegram non configuré : TELEGRAM_BOT_TOKEN ou TELEGRAM_CHAT_ID absent');
    return false;
  }
  // Trois essais : une coupure réseau passagère a fait perdre une alerte le 14/12/2026 (« fetch failed »).
  let r = null;
  for (let essai = 1; essai <= 3; essai += 1) {
    try {
      r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
        signal: AbortSignal.timeout(8000),
      });
      if (r.ok || (r.status < 500 && r.status !== 429)) break;
      console.error(`[notif] Telegram, essai ${essai} :`, r.status);
    } catch (e) {
      r = null;
      // Jamais l'adresse appelée dans le journal : elle contient le jeton du bot.
      console.error(`[notif] Telegram, essai ${essai} :`, e.name, e.cause?.code || e.cause?.name || '');
    }
    if (essai < 3) await new Promise((ok) => setTimeout(ok, essai * 1000));
  }
  if (!r) return false;
  if (!r.ok) { console.error('[notif] Telegram a refusé :', r.status, (await r.text()).slice(0, 200)); return false; }
  // Rend le numéro du message envoyé (sert à relier une réponse d'Ugo à sa demande, api/telegram.js), sinon true.
  const j = await r.json().catch(() => null);
  return j?.result?.message_id || true;
}
