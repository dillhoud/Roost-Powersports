import sys,re,json,html
def payload(path, id_prefix='ac-model-specifications-payload'):
    s=open(path,encoding='utf-8',errors='replace').read()
    m=re.search(r'<script type="application/json" id="'+id_prefix+r'[^"]*"[^>]*>(.*?)</script>',s,re.S)
    return json.loads(m.group(1)) if m else None
def config_ctx(path):
    s=open(path,encoding='utf-8',errors='replace').read()
    m=re.search(r'<script type="application/json" id="ac-model-configuration-context"[^>]*>(.*?)</script>',s,re.S)
    return json.loads(m.group(1)) if m else None
if __name__=='__main__':
    p=payload(sys.argv[1]); print(list(p.keys()))
    c=p['configurations'][0]; print(list(c.keys()))
    print(json.dumps(c,indent=0)[:3500])
    print(len(p['configurations']))
    ctx=config_ctx(sys.argv[1]); print(json.dumps(ctx[0],indent=0)[:1500])
