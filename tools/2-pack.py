import pickle,struct,zlib,base64,math,re
P=pickle.load(open('b.pkl','rb'))
def area(r): return abs(sum(r[i][0]*r[(i+1)%len(r)][1]-r[(i+1)%len(r)][0]*r[i][1] for i in range(len(r))))/2
def simp(r,e=.7):
  r=r[:]; ch=True
  while ch and len(r)>4:
    ch=False
    for i in range(len(r)):
      a,b,c=r[i-1],r[i],r[(i+1)%len(r)]; L=math.hypot(c[0]-a[0],c[1]-a[1]) or 1e-9
      if abs((c[0]-a[0])*(a[1]-b[1])-(a[0]-b[0])*(c[1]-a[1]))/L<e: r.pop(i); ch=True; break
  return r
LM=[(-161,761),(176,766),(793,858),(304,1089),(42,766),(-157,684),(432,2693),(427-0,0)]
out=b'';n=0;far=[];cpw=[];pts=0
for h,Q in P:
  r=Q[0]; cx=sum(p[0] for p in r)/len(r); cz=sum(p[1] for p in r)/len(r); a=area(r)
  if any(abs(cx-x)<4 and abs(cz-z)<4 and h>250 for x,z in LM): continue
  if -1010<cx<1190 and -3560<cz<1460:
    if a<45 or h<3: continue
    if 45<h and -400<cx<-315 and -2000<cz<520 and a>1200: cpw.append((round(h),round(cx),round(cz),round(a)))
    s=simp(r)[:60]; 
    # CCW normalise in x,z
    if sum(s[i][0]*s[(i+1)%len(s)][1]-s[(i+1)%len(s)][0]*s[i][1] for i in range(len(s)))<0: s=s[::-1]
    out+=struct.pack('<HB',int(h*10),len(s))+b''.join(struct.pack('<hh',round(x*5),round(z*5)) for x,z in s); n+=1; pts+=len(s)
  elif 1460<=cz<4300 and -1400<cx<1500 and h>95:
    xs=[p[0] for p in r]; zs=[p[1] for p in r]; f=min(1,math.sqrt(a/((max(xs)-min(xs))*(max(zs)-min(zs))+1)))
    far.append((round(cx),round(cz),round((max(xs)-min(xs))*f),round((max(zs)-min(zs))*f),round(h)))
raw=struct.pack('<H',n)+out; z=base64.b64encode(zlib.compress(raw,9)).decode()
print(n,pts,len(raw),len(z),'far',len(far)); print('CPW',sorted(cpw,key=lambda c:c[2]))
open('../src/citydata.js','w').write('// Real Manhattan building footprints and roof heights, from NYC Open Data (Building Footprints, 5zhs-2jue).\n// Rotated so uptown is -z, origin at Sheep Meadow. See tools/2-pack.py.\nexport const CITY="'+z+'";\nexport const FAR='+str([v for f in far for v in f]).replace(' ','')+';\n')
