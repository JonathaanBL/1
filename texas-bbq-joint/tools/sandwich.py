# Splits the Smoke Stack photo into its seven layers. Run it before cutouts.py:
#   python3 tools/sandwich.py <folder with the original photos>
import cv2,sys,os,numpy as np
im=cv2.imread(sys.argv[1]+'/stack.png',cv2.IMREAD_UNCHANGED);A=im[...,3].copy();rgb=im[...,:3].copy();H,W=A.shape
A[A<24]=0; n,l,st,_=cv2.connectedComponentsWithStats((A>0).astype(np.uint8)); A[l!=1+np.argmax(st[1:,4])]=0
on=A>0; Y,X=np.mgrid[:H,:W]; k=W/1200
hsv=cv2.cvtColor(rgb,cv2.COLOR_BGR2HSV);h,s,v=[c.astype(int) for c in cv2.split(hsv)]
def big(m,n=1):
    c,l,st,_=cv2.connectedComponentsWithStats(m.astype(np.uint8)); o=np.argsort(-st[1:,4])[:n]+1; return np.isin(l,o)
E=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def smooth(m,r=4): m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,E(r)); return cv2.morphologyEx(m,cv2.MORPH_CLOSE,E(r)).astype(bool)
line=lambda pts:np.interp(np.arange(W),[p[0]*k for p in pts],[p[1]*k for p in pts])
bunline=line([(190,474),(260,486),(480,493),(700,494),(900,488),(1000,474)])
top=on&(Y<bunline[None,:])
yel=(h>=13)&(h<=30)&(s>120)&(v>110)
P1=[(256,484),(262,522),(275,560),(288,605),(300,622),(320,627),(345,610),(375,580),(410,556),(440,549),(500,551),(560,546),(610,530),(650,528),(690,540),(740,556),(780,568),(810,595),(840,627),(865,638),(880,630),(895,590),(915,545),(941,524),(941,484)]
P2=[(235,890),(250,930),(265,980),(280,1015),(300,1023),(325,1010),(365,965),(400,940),(450,925),(520,918),(590,908),(640,920),(700,930),(745,945),(780,965),(820,1000),(855,1032),(880,1038),(895,1020),(915,970),(935,925),(952,896),(900,880),(760,880),(560,870),(420,870),(330,875)]
def ched(P,sure):
    p=cv2.fillPoly(np.zeros((H,W),np.uint8),[(np.array(P)*k).astype(np.int32)],1); m=np.full((H,W),0,np.uint8)
    m[cv2.dilate(p,E(12))>0]=3 if sure else 2; m[(m==3)&(p==0)]=2; m[(p>0)]=3
    m[(cv2.erode(p,E(16))>0)&(yel|sure)]=1; m[~on|top]=0
    y0,y1,x0,x1=[int(q) for q in (min(b for a,b in P)*k-40,max(b for a,b in P)*k+40,200*k,990*k)]
    a=rgb[y0:y1,x0:x1].copy();mm=m[y0:y1,x0:x1].copy();cv2.grabCut(a,mm,None,np.zeros((1,65)),np.zeros((1,65)),3,cv2.GC_INIT_WITH_MASK)
    o=np.zeros((H,W),bool);o[y0:y1,x0:x1]=(mm==1)|(mm==3);return big(smooth(o,6),1 if sure else 2)&on&~top
c1=ched(P1,True); c2=ched(P2,False)
def split(certA,certB,area):
    ys,xs=np.where(area); y0,y1=max(ys.min()-60,0),min(ys.max()+60,H); m=np.where(certA,1,np.where(certB,0,3)).astype(np.uint8)
    m[~on|c1|c2]=0; sub=rgb[y0:y1].copy(); mm=m[y0:y1].copy(); ig=(~on|c1|c2)[y0:y1]; sub[ig]=(0,255,0)
    q=.5; sm=cv2.resize(sub,None,fx=q,fy=q,interpolation=cv2.INTER_AREA); ms=cv2.resize(mm,(sm.shape[1],sm.shape[0]),interpolation=cv2.INTER_NEAREST)
    cv2.grabCut(sm,ms,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    r=cv2.resize(((ms==1)|(ms==3)).astype(np.uint8),(W,y1-y0),interpolation=cv2.INTER_NEAREST).astype(bool); out=certA.copy(); out[y0:y1]|=r; out&=~certB; return out&on&~c1&~c2
rest=on&~top&~c1&~c2
b=lambda a,z:(Y>a*k)&(Y<z*k)
up=split(rest&(Y<=735*k),rest&(Y>=815*k),rest&b(735,815)); up=smooth(up,3); up=big(up)
low=rest&~up
s1=split(low&(Y<=870*k),low&(Y>=945*k),low&b(870,945)); s1=big(smooth(s1,3))
br=low&~s1
bk=split(br&(Y<=1040*k)|(br&(v<105)),br&(Y>=1200*k)|(br&(Y>1140*k)&(s<130)&(v>170)),br&b(1040,1200)); bk=big(smooth(bk,3))
bot=big(smooth(br&~bk,4))
names=['bun','cheese1','pork','slaw','cheese2','brisket','base'];M=dict(zip(names,[top,c1,up,s1,c2,bk,bot]))

# ---- hidden parts: grow every layer under the one above it with its own texture
rng=np.random.default_rng(3)
def fill(img,have,hole,shifts):
    out=img.astype(np.float32).copy(); todo=hole&~have; got=have.copy()
    for dx,dy in shifts:
        src=np.roll(img,(dy,dx),(0,1)); ok=np.roll(cv2.erode(have.astype(np.uint8),E(10)).astype(bool),(dy,dx),(0,1))&todo
        out[ok]=src[ok]; got|=ok; todo&=~ok
    if todo.any(): out=cv2.inpaint(out.clip(0,255).astype(np.uint8),(todo).astype(np.uint8),9,cv2.INPAINT_TELEA).astype(np.float32)
    # soften the seam
    seam=cv2.dilate(cv2.morphologyEx(hole.astype(np.uint8),cv2.MORPH_GRADIENT,E(3)),E(2)).astype(np.float32); seam=cv2.GaussianBlur(seam,(0,0),4)[...,None]
    bl=cv2.GaussianBlur(out,(0,0),3); return out*(1-seam*.7)+bl*seam*.7
def mound(m,up,edge):   # raise the top edge of a layer by `up`, as a bumpy heap
    xs=np.where(m.any(0))[0]; t=np.full(W,H,float); t[xs]=m[:,xs].argmax(0); L,R=xs.min()+edge,xs.max()-edge
    base=cv2.GaussianBlur(t[None,:].astype(np.float32),(0,0),40)[0]; u=np.clip((np.arange(W)-L)/(R-L),0,1); bump=np.interp(np.arange(W),np.arange(0,W+60,60),rng.normal(0,14,len(np.arange(0,W+60,60))))
    crest=np.minimum(t,base)-up*np.sin(np.pi*u)**.55+bump*(np.sin(np.pi*u)**.5); g=(Y>crest[None,:])&(Y<t[None,:]+60)&(X>L)&(X<R); return g
out={}
grow=lambda m:cv2.dilate(m.astype(np.uint8),E(3)).astype(bool)&on
wide=lambda m,n:cv2.dilate(m.astype(np.uint8),E(n)).astype(bool)
o_=(top,c1,up,s1,c2,bk,bot); core={n:o_[i]&~(wide(np.any(o_[:i],0),6) if i else np.zeros((H,W),bool)) for i,n in enumerate(names)}
top,c1,up,s1,c2,bk,bot=[cv2.dilate(m.astype(np.uint8),E(6)).astype(bool)&on for m in o_]
def put(n,img,m,soft=1.1):
    a=np.where(m,255,0).astype(np.float32); a=cv2.GaussianBlur(a,(0,0),soft); a=np.clip((a-110)*1.9,0,255); edge=~cv2.erode(on.astype(np.uint8),E(4)).astype(bool)&on; a=np.where(edge&m,np.minimum(a+60,A),a)
    out[n]=np.dstack([img.clip(0,255),a]).astype(np.uint8)
put('bun',rgb,top)
def cheese(n,c,quad):
    q=cv2.fillPoly(np.zeros((H,W),np.uint8),[(np.array(quad)*k).astype(np.int32)],1).astype(bool); m=c|q; good=c&yel&(s>165)
    good=cv2.erode(good.astype(np.uint8),E(3)).astype(bool); w=good.astype(np.float32); a=rgb.astype(np.float32)*w[...,None]
    acc=np.zeros_like(a); 
    for sg in (70,35,16,7):
        bw=cv2.GaussianBlur(w,(0,0),sg)[...,None]; b=cv2.GaussianBlur(a,(0,0),sg)/np.maximum(bw,1e-4); t=np.clip(bw*6,0,1); acc=np.where(sg==70,b,acc*(1-t)+b*t)
    keep=c&~(~yel&cv2.dilate((q&~c1&~c2).astype(np.uint8),E(20)).astype(bool)); f=cv2.GaussianBlur(cv2.erode(keep.astype(np.uint8),E(5)).astype(np.float32),(0,0),3)[...,None]
    top_=np.clip((Y-Y[m].min())/(60*k),0,1)[...,None]; put(n,rgb*f+np.minimum(acc*(1.1-.1*top_),255)*(1-f),m)
cheese('cheese1',c1,[(256,500),(285,462),(915,462),(941,500),(900,520),(700,520),(480,520)])
H1=(c1|mound(up,60,60))&~up; H1&=~(Y<440*k); put('pork',fill(rgb,core['pork'],H1|(up&~core['pork']),[(0,-190),(120,-230),(-140,-210),(60,-300),(0,-120),(260,-160),(-260,-160)]),up|H1)
H2=mound(s1,95,70)&~s1; put('slaw',fill(rgb,core['slaw'],H2|(s1&~core['slaw']),[(0,-110),(90,-120),(-120,-105),(200,-100),(-240,-110),(40,-70),(0,-150)]),s1|H2)
cheese('cheese2',c2,[(236,896),(275,858),(915,858),(951,898),(900,925),(700,918),(500,912),(300,925)])
H3=(c2|((Y>line([(200,905),(330,880),(600,868),(860,880),(1000,905)])[None,:])&(X>200*k)&(X<1000*k)&(Y<960*k)))&~bk; bk2=core['brisket']; H3|=bk&~bk2; put('brisket',fill(rgb,bk2,H3,[(0,-130),(160,-140),(-200,-150),(330,-130),(-360,-120),(0,-210)]),bk|H3)
# cut face of the bottom bun
cx,cy,rx,ry=603*k,1075*k,402*k,72*k; el=((X-cx)/rx)**2+((Y-cy)/ry)**2<1; tp=np.where(bot.any(0),bot.argmax(0),0); el&=(Y<tp[None,:]+4)|~bot.any(0)[None,:]; el|=(Y>cy)&(Y<tp[None,:]+4)&(abs(X-cx)<rx); el&=~bot
face=np.zeros((H,W,3),np.float32); nz=sum(cv2.resize(rng.normal(0,1,(H//q+1,W//q+1)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)*w for q,w in((4,4),(12,5),(60,7)))
r=np.sqrt(((X-cx)/rx)**2+((Y-cy)/ry)**2); face[:]=(168,214,240); face+=nz[...,None]; toast=(np.clip((r-.82)/.18,0,1)**1.5)[...,None]; face=face*(1-toast*.55)+np.array((70,140,205),np.float32)*toast*.55
i2=rgb.astype(np.float32); el2=(el|bot)&~core['base']&(wide(el,8)); f=cv2.GaussianBlur(cv2.erode((~el2).astype(np.uint8),E(4)).astype(np.float32),(0,0),6)[...,None]; f[~wide(el2,14)]=1; i2=i2*f+face*(1-f); put('base',i2,bot|el)

from PIL import Image
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../src/photos/food/'); os.makedirs(D,exist_ok=True); q=.62; meta=[]
bb=(int(170*k*.0)+150,280,1660,2010)
for n in ['base','brisket','cheese2','slaw','pork','cheese1','bun']:
    i=Image.fromarray(cv2.cvtColor(out[n],cv2.COLOR_BGRA2RGBA)); x0,y0,x1,y1=i.split()[3].point(lambda v:255 if v>8 else 0).getbbox(); c=i.crop((x0,y0,x1,y1)); c=c.resize((round(c.width*q),round(c.height*q)),Image.LANCZOS); c.save(D+f'stack-{n}.webp',quality=84,method=6); meta.append(dict(n=n,x=round(x0*q),y=round(y0*q),w=c.width,h=c.height))
import json; json.dump(dict(w=round(W*q),h=round(H*q),layers=meta),open(D+'stack.json','w'),indent=0); print(meta)
