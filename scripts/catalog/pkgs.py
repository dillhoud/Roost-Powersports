import sys,re,html,json
def packages(path):
    s=open(path,encoding='utf-8',errors='replace').read()
    out=[]
    # attribute values that are HTML-escaped JSON objects containing packageName
    for m in re.finditer(r'="(\{[^"]*?packageName[^"]*?)"',s):
        raw=html.unescape(m.group(1))
        try: d=json.loads(raw)
        except Exception as e:
            continue
        for k,v in list(d.items()):
            if isinstance(v,str) and v.startswith('{'):
                try: d[k]=json.loads(v)
                except Exception: pass
        out.append(d)
    return out
if __name__=='__main__':
    for p in sys.argv[1:]:
        ps=packages(p)
        print(p.split('/')[-1], len(ps), sorted(set((x.get('year'),x.get('modelLabel'),x.get('packageName')) for x in ps)))
