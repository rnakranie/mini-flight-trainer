import json,base64,struct,math
d=json.load(open('../m3d/data/manhattan_payload.json')); b=base64.b64decode(d.pop('b64')); print({k:(v if len(str(v))<300 else '..') for k,v in d.items()})
m=d.get('meta',d); la0,lo0=m['lat0'],m['lon0']
KX=math.cos(math.radians(la0))*111320; KY=110950
n=struct.unpack_from('<I',b,0)[0];o=4;B=[]
for i in range(n):
  h,rc=struct.unpack_from('<HB',b,o);o+=3;R=[]
  for r in range(rc):
    c=struct.unpack_from('<H',b,o)[0];o+=2
    v=struct.unpack_from('<%dh'%(2*c),b,o);o+=4*c;R.append([(v[2*k],v[2*k+1]) for k in range(c)])
  B.append((h/10,R))
import pickle
# local frame: origin Sheep Meadow, -z uptown, +x east
A=math.radians(28.95)
ox=(-73.9750-lo0)*KX; oy=(40.7718-la0)*KY
def loc(x,y):
  x-=ox;y-=oy
  return (x*math.cos(A)-y*math.sin(A), -(x*math.sin(A)+y*math.cos(A)))
def ll(lat,lon): return tuple(round(v) for v in loc((lon-lo0)*KX,(lat-la0)*KY))
for nme,la,lo in [('ColumbusCircle',40.76807,-73.98189),('5Av59',40.76455,-73.97345),('CPW110',40.80043,-73.95826),('5Av110',40.79697,-73.94950),('Bethesda',40.77429,-73.97080),('Belvedere',40.77942,-73.96905),('MetMus',40.77944,-73.96324),('432Park',40.76166,-73.97184),('CPT',40.76640,-73.98100),('ESB',40.74844,-73.98566)]: print(nme,ll(la,lo))
P=[]
for h,R in B:
  Q=[[loc(*p) for p in r] for r in R]; P.append((h,Q))
pickle.dump(P,open('b.pkl','wb'))
def cen(r): return sum(p[0] for p in r)/len(r),sum(p[1] for p in r)/len(r)
C=[(h,*cen(Q[0]),Q) for h,Q in P]
reg=[c for c in C if -1300<c[1]<1450 and -3650<c[2]<1500]; print('region',len(reg),sum(len(q) for c in reg for q in c[3]))

print('in park',[(round(c[0]),round(c[1]),round(c[2])) for c in reg if -330<c[1]<430 and -3350<c[2]<620 and c[0]>9])
def gaps(axis,lo,hi,sel):
  occ=[0]*(hi-lo)
  for c in sel:
    v=[p[axis] for p in c[3][0]]
    for k in range(max(lo,int(min(v))),min(hi,int(max(v))+1)): occ[k-lo]+=1
  med=sorted(occ)[len(occ)//2]; out=[];s=None
  for i,x in enumerate(occ+[99]):
    if x<=max(1,med*.06):
      s=i if s is None else s
    elif s is not None:
      if i-s>7: out.append((s+lo,i+lo))
      s=None
  return out
print('E streets',gaps(1,-3400,1300,[c for c in reg if 620<c[1]<800]))
print('W streets',gaps(1,-3400,1300,[c for c in reg if -480<c[1]<-380]))
print('E av',gaps(0,380,1450,[c for c in reg if -2000<c[2]<200]))
print('W av',gaps(0,-1300,-330,[c for c in reg if -2000<c[2]<200]))
print('mid av',gaps(0,-1000,1300,[c for c in reg if 700<c[2]<1300]))
print('PTS',{k:ll(*v) for k,v in dict(bow=(40.77577,-73.97178),beth=(40.77436,-73.97088),mallS=(40.76985,-73.97337),mallN=(40.77345,-73.97105),cons=(40.77413,-73.96733),turtle=(40.77962,-73.96848),glawn=(40.78145,-73.96655),resv=(40.7855,-73.9625),meer=(40.7967,-73.9517),pool=(40.7955,-73.9607),pond=(40.7660,-73.9742),woll=(40.76788,-73.97440),heck=(40.7690,-73.9780),lakeW=(40.7762,-73.9745),lakeE=(40.7752,-73.9702),straw=(40.77565,-73.97515),obel=(40.77963,-73.96538),castle=(40.77944,-73.96908),carousel=(40.76985,-73.97565),nmeadow=(40.7926,-73.9597),boathouse=(40.77528,-73.96882)).items()})
