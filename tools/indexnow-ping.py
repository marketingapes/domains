#!/usr/bin/env python3
"""POST changed URLs to IndexNow, one request per host. Input: JSON {host: [urls]} from ai-readable.py --urls.
The key is public (served at https://<host>/<key>.txt), so nothing secret is sent."""
import json, sys, urllib.request, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
key = json.load(open(os.path.join(ROOT, 'ai-readable', 'standard.json')))['indexnow_key']
urls = json.load(open(sys.argv[1]))
failed = 0
for host, lst in urls.items():
    for i in range(0, len(lst), 10000):
        body = json.dumps({'host': host, 'key': key, 'keyLocation': f'https://{host}/{key}.txt', 'urlList': lst[i:i + 10000]}).encode()
        req = urllib.request.Request('https://api.indexnow.org/indexnow', data=body, headers={'Content-Type': 'application/json; charset=utf-8'})
        try:
            with urllib.request.urlopen(req, timeout=30) as r: print(host, len(lst), 'URLs ->', r.status)
        except Exception as e:
            failed += 1; print(host, 'failed:', e)
if not urls: print('No indexable pages changed.')
sys.exit(1 if failed else 0)
