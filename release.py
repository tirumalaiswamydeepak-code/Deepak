#!/usr/bin/env python3
"""Create a release key and sign an exact engine HTML. Requires OpenSSL on publisher computer."""
import argparse,base64,hashlib,json,datetime,pathlib,os,re,subprocess,tempfile
from pathlib import Path
p=argparse.ArgumentParser()
sub=p.add_subparsers(dest='action',required=True)
g=sub.add_parser('keygen');g.add_argument('directory',type=Path)
s=sub.add_parser('sign');s.add_argument('--key',type=Path,required=True);s.add_argument('--engine',type=Path,required=True);s.add_argument('--version',required=True);s.add_argument('--notes',required=True);s.add_argument('--out',type=Path,required=True)
a=p.parse_args()
def run(*args,input=None):return subprocess.run(['openssl',*map(str,args)],input=input,stdout=subprocess.PIPE,check=True).stdout
def b64(b):return base64.b64encode(b).decode()
if a.action=='keygen':
    a.directory.mkdir(mode=0o700,parents=True,exist_ok=False)
    private=a.directory/'release-private.pem';public=a.directory/'release-public.pem'
    # OpenSSL may initially create a readable key, so pre-create it with restrictive permissions.
    fd=os.open(private,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
    run('genpkey','-algorithm','RSA','-pkeyopt','rsa_keygen_bits:3072','-out',private)
    public.write_bytes(run('pkey','-in',private,'-pubout'))
    print('Public key SHA-256 fingerprint:',hashlib.sha256(run('pkey','-pubin','-in',public,'-outform','DER')).hexdigest())
    print('Keep the private key offline and secret. Enroll only the public key.')
else:
    if not re.fullmatch(r'(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})',a.version) or tuple(map(int,a.version.split('.')))<=(3,2,0): p.error('Version must be newer than 3.2.0')
    raw=a.engine.read_bytes()
    if not raw.startswith(b'<!DOCTYPE html>') or b'HDDProjectBridge' not in raw or b'HDDUpdater' not in raw or f'hdd-engine-version:{a.version}'.encode() not in raw:p.error('Engine missing matching version or updater integration marker')
    if len(b64(raw))>2000000 or len(b64(a.notes.encode()))>16000:p.error('Release exceeds loader size limits')
    obj=dict(app='deepak-hdd-engineering',format=1,version=a.version,projectSchema=1,sha256=hashlib.sha256(raw).hexdigest(),date=datetime.date.today().isoformat(),notes64=b64(a.notes.encode()),payload=b64(raw))
    data='\n'.join([obj['app'],'1',obj['version'],'1',obj['sha256'],obj['date'],obj['notes64']]).encode()
    obj['signature']=b64(run('dgst','-sha256','-sign',a.key,input=data))
    with a.out.open('x',encoding='utf-8') as f:json.dump(obj,f,separators=(',',':'))
    print(a.out, obj['sha256'])
