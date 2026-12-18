#!/usr/bin/env python3
"""Build embedded HDD engine and update loader (standard library only)."""
import argparse,base64,pathlib,re
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--version',default='3.2.0')
p.add_argument('--baseline',type=Path,default=Path(__file__).parent/'baseline-r2.html')
p.add_argument('--out',type=Path,default=Path(__file__).parent/'dist')
a=p.parse_args()
if not re.fullmatch(r'(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})',a.version):p.error('Invalid version')
root=Path(__file__).parent
s=a.baseline.read_text()
s=s.replace('V3.1 Crossing Graphics — Recovery R2',f'V{a.version} · Engineering Sheets').replace('Starting V3.1',f'Starting V{a.version}').replace('V3.1 startup error',f'V{a.version} startup error')
s=s.replace('<head>','<head><!-- hdd-engine-version:'+a.version+' --><link rel="manifest" href="./manifest.json"><link rel="apple-touch-icon" href="./apple-touch-icon.png">',1)
marker='try{persist();render()}catch(e){console.error(e);'
assert s.count(marker)==1
s=s.replace(marker,(root/'update-ui.js').read_text()+'\n'+marker)
a.out.mkdir(parents=True,exist_ok=True)
(a.out/'engine.html').write_text(s)
# The launcher must remain 3.2.0. Future engine-only releases go through release.py.
if a.version=='3.2.0':
    loader=(root/'loader.js').read_text()
    assert '</script' not in loader.lower()
    encoded=base64.b64encode(s.encode()).decode()
    html='<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Deepak’s HDD Engineering Sheets</title><link rel="manifest" href="./manifest.json"><meta name="theme-color" content="#14334d"></head><body><main style="font:16px system-ui;padding:2rem"><h1>Deepak’s HDD Engineering Sheets V3.2.0</h1><p>Loading the verified engineering workspace…</p><noscript>JavaScript is required.</noscript></main><script id="hdd-embedded-engine" type="application/octet-stream">'+encoded+'</script><script>'+loader+'</script></body></html>'
    (a.out/'index.html').write_text(html)
