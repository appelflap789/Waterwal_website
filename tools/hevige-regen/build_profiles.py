"""python build_profiles.py <wateroverlast> <assets/data/adressen>
Append profile, wet facade directions (70/90) to existing address shards.
Profile 0 unknown, 1 detached candidate, 2 attached, 3 row, 4 shared.
"""
import json, math, sys
from pathlib import Path
from collections import defaultdict, Counter
from pand_stats import Mozaiek

root, out = map(Path, sys.argv[1:])
def records(name):
    with (root/'bag_utrecht'/f'{name}.jsonl').open() as f:
        yield from map(json.loads,f)

links = {v['id']:v['pand'] for v in records('vbo')}
counts = Counter(p for ids in links.values() for p in ids)
rings = {p['id']:p['rings'][0] for p in records('panden') if p['id'] in counts}
# Shared boundaries: compare 25 cm samples to handle split edges.
def edges(r):
    for (x,y),(u,v) in zip(r,r[1:]):
        length = math.hypot(u-x,v-y)
        if length < .25: continue
        n = math.ceil(length*4)
        yield x,y,(u-x)/n,(v-y)/n,n

def cells(x,y,dx,dy,n):
    for i in range(n):
        yield (round((x+dx*(i+.5))*2),round((y+dy*(i+.5))*2))

walls = {}
for pid,r in rings.items():
    if counts[pid]!=1: continue
    for edge in edges(r):
        for key in cells(*edge):
            walls[key] = None if key in walls and walls[key]!=pid else pid
print(len(rings),'buildings',flush=True)
maps = [Mozaiek(root/'waterdiepte_hevige_neerslag'/f'waterdiepte_{mm}mm_1h/waterdiepte',100) for mm in (70,90)]
assert all(m.tegels for m in maps)
def profile(pid):
    r = rings[pid]
    if counts[pid]>1: return (4,0,0)
    if r[0]!=r[-1] or len(r)<4: return (0,0,0)
    area = sum(x*v-y*u for (x,y),(u,v) in zip(r,r[1:]))/2
    if not 30<=abs(area)<=300: return (0,0,0)
    sign = 1 if area>0 else -1
    shared, samples = [],[]
    for x,y,dx,dy,n in edges(r):
        hits = sum(walls[k] is None for k in cells(x,y,dx,dy,n))
        angle = math.atan2(dy,dx)
        if hits>=8 and hits>n*.45:
            shared.append(angle)
        elif n>=6:
            for i in range(1,n,2):
                samples.append((int(2*(x+dx*i+sign*dy*1.5)),int(2*(y+dy*i-sign*dx*1.5)),angle))
    kind = 2 if shared else 1
    if any(math.cos(a-b)<-.8 for a in shared for b in shared): kind=3
    if not samples: return (0,0,0)
    xs,ys,_=zip(*samples)
    wet=[]
    for m in maps:
        v=m.venster(min(xs),max(xs)+1,min(ys),max(ys)+1)
        directions=[]
        for x,y,a in samples:
            if v[max(ys)-y,x-min(xs)]>=.02 and all(math.cos(a-b)<.65 for b in directions):
                directions.append(a)
        wet.append(len(directions))
    return (kind,*wet)

profiles={}
for i,pid in enumerate(sorted(rings,key=lambda p:tuple(int(c//256) for c in rings[p][0]))):
    profiles[pid]=profile(pid)
    if i%50000==0: print(i,flush=True)
print(Counter(p[0] for p in profiles.values()))
for file in out.glob('[0-9][0-9][0-9][0-9].js'):
    body=file.read_text(encoding='utf-8')
    data=json.loads(body[body.index('{'):body.rindex('}')+1])
    for key,value in data.items():
        ids=links.get(key,[])
        extra=profiles.get(ids[0],(0,0,0)) if len(ids)==1 else (0,0,0)
        data[key]=','.join(value.split(',')[:5]+list(map(str,extra)))
    file.write_text(f'WATERWAL_ADRES("{file.stem}",'+json.dumps(data,separators=(',',':'))+');\n',encoding='utf-8',newline='')
