"""Envoie au CRM de Kairn Admin la dépense cumulée de chaque pub Kairn (07/12/2026).

Tourne sur le Mac d'Ugo, chaque heure (launchd fr.kairn.crm-depense), car l'accès au compte publicitaire est sur ce Mac.
Le jeton Meta ne quitte pas le Mac, sauf vers Meta ; le site ne reçoit que les montants.
Lit :  ~/.config/meta-pubs/kairn.env (META_PUBS_TOKEN) et ~/.config/kairn-crm/cle (clé d'envoi propre à ce script).
Copie installée : ~/kairn-crm-depense/crm-depense-mac.py. Arrêt : launchctl bootout gui/$(id -u)/fr.kairn.crm-depense
"""
import datetime, json, os, re, ssl, sys, urllib.error, urllib.parse, urllib.request

COMPTE = 'act_1302214887746328'
SITE = 'https://www.kairnagency.com/api/livraison'
M = os.path.expanduser('~')
CA = f'{M}/.ca-macos.pem'
CTX = ssl.create_default_context(cafile=CA if os.path.exists(CA) else None)


def appel(url, jeton, corps=None):
    req = urllib.request.Request(url, data=json.dumps(corps).encode() if corps is not None else None,
                                 headers={'Authorization': f'Bearer {jeton}', 'Content-Type': 'application/json', 'User-Agent': 'kairn-crm'})
    try:
        with urllib.request.urlopen(req, context=CTX, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise SystemExit(f'{urllib.parse.urlsplit(url).netloc} {e.code} {e.read()[:300]!r}')


def main():
    env = open(f'{M}/.config/meta-pubs/kairn.env').read()
    meta = re.search(r'^META_PUBS_TOKEN=["\']?([^"\'\s]+)', env, re.M)[1]
    cle = open(f'{M}/.config/kairn-crm/cle').read().strip()
    # Sans l'adresse « next » de Meta, qui contient le jeton : on avance avec le curseur.
    params = {'level': 'ad', 'date_preset': 'maximum', 'fields': 'ad_id,ad_name,campaign_id,campaign_name,spend', 'limit': 200}
    lignes = []
    while True:
        b = appel(f'https://graph.facebook.com/v23.0/{COMPTE}/insights?{urllib.parse.urlencode(params)}', meta)
        lignes += b['data']
        if not b.get('paging', {}).get('next'):
            break
        params['after'] = b['paging']['cursors']['after']
    pubs = [{'ad_id': l['ad_id'], 'pub': l['ad_name'], 'campaign_id': l['campaign_id'], 'campagne': l['campaign_name'], 'depense': float(l.get('spend') or 0)}
            for l in lignes if re.match(r'KAIRN\b', l['campaign_name'], re.I)]
    # Par 10 : le site refuse les envois de plus de 5 000 caractères.
    for i in range(0, max(len(pubs), 1), 10):
        appel(SITE, cle, {'crmPubs': pubs[i:i + 10]})
    print(datetime.datetime.now().strftime('%d/%m/%Y %H:%M'), f'{len(lignes)} pubs lues, {len(pubs)} pubs Kairn envoyées')


if __name__ == '__main__':
    try:
        main()
    except SystemExit:
        raise
    except Exception as e:
        sys.exit(f'{datetime.datetime.now():%d/%m/%Y %H:%M} {type(e).__name__} {e}')
