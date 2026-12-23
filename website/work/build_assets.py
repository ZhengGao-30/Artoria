"""build_assets.py [name ...] [name=picture ...] [--to folder] : cut line, shadow and measures of every standee.

`claude`              trace the picture that is already in assets/print again
`claude=new-art.png`  take a new picture (transparent background, nothing around the figure) and write its two sizes too
Without names: all ten. Results go to assets/ unless --to names another folder.
"""
import json, os, sys
import cv2, numpy as np
from PIL import Image
from scipy import ndimage as ndi
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
args=sys.argv[1:]; TO='assets'
if '--to' in args: k=args.index('--to'); TO=args[k+1]; del args[k:k+2]
for d in ('print','shadow'): os.makedirs(f'{TO}/{d}',exist_ok=True)
OUT={}
def trace(id,im,H_world,margin=50,tex_h=(900,1500),busty=False,new=False):
    a=np.array(im)[...,3].astype(np.float32)/255; h,w=a.shape
    pad=140; A=np.pad(a,pad); k=2
    S=cv2.resize(A,None,fx=1/k,fy=1/k,interpolation=cv2.INTER_AREA)
    u=H_world/h
    r=int(margin/k*h/1530)
    el=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
    M=(S>0.25).astype(np.uint8); M=cv2.dilate(M,el(r)); M=cv2.morphologyEx(M,cv2.MORPH_CLOSE,el(int(30/k*h/1000)))
    M=ndi.binary_fill_holes(M).astype(np.uint8)
    G=cv2.GaussianBlur(M.astype(np.float32),(0,0),13/k*h/1000*1.6)
    # flat foot: cut straight just under the feet, and widen it so the plate stands on something
    foot=int((pad+h+ (0 if busty else 10))/k)
    rows=a[int(h*.93):].sum(0); cx=(rows*np.arange(w)).sum()/rows.sum() if not busty else w/2
    tw=int((0.30 if not busty else .34)/u/k)
    cxs=int((cx+pad)/k); lift=int(0.10/u/k)
    G[foot-lift:foot+6,cxs-tw:cxs+tw]=1
    G=cv2.GaussianBlur(G,(0,0),5); G[foot:]=0
    B=(G>0.5).astype(np.uint8)
    c=max(cv2.findContours(B,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=cv2.contourArea)[:,0,:].astype(np.float64)
    # smooth, keep the flat foot flat
    f=9; cs=np.stack([ndi.gaussian_filter1d(c[:,i],f,mode='wrap') for i in (0,1)],1)
    cs[c[:,1]>=foot-2,1]=foot-1
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(np.r_[cs,cs[:1]],axis=0).T))]
    N=190; t=np.linspace(0,d[-1],N,endpoint=False)
    P=np.stack([np.interp(t,d,np.r_[cs[:,i],cs[0,i]]) for i in (0,1)],1)*k
    X=(P[:,0]-pad-cx)*u; Y=(foot*k-P[:,1])*u; 
    left=(0-cx)*u; bottom=(foot*k-pad-h)*u
    OUT[id]=dict(pts=[[round(float(x),4),round(float(y),4)] for x,y in zip(X,Y)],
        quad=[round(left,4),round(bottom,4),round(w*u,4),round(H_world,4)],h=round(float(Y.max()),4),x0=round(float(X.min()),4),x1=round(float(X.max()),4))
    for size,th in zip('sl',tex_h if new else ()):
        t=im if th>=h else im.resize((round(w*th/h),th),Image.LANCZOS)
        t.save(f'{TO}/print/{id}-{size}.webp',quality=86,alpha_quality=92,method=6)
    # shadow: print is dense, clear plate faint, cut edge a darker line; blur grows with height (penumbra)
    hh=384; bx0,bx1=X.min()-.35,X.max()+.35; by1=Y.max()+.35; sc=hh/(by1+.12); ww=int((bx1-bx0)*sc)
    plate=np.zeros((hh,ww),np.float32); q=np.stack([(X-bx0)*sc,(by1-Y)*sc],1).astype(np.int32)
    cv2.fillPoly(plate,[q],1.0); edge=np.zeros_like(plate); cv2.polylines(edge,[q],True,1.0,2,cv2.LINE_AA)
    pr=np.zeros_like(plate); pw,ph=int(w*u*sc),int(h*u*sc); pa=cv2.resize(a,(pw,ph),interpolation=cv2.INTER_AREA)
    ox=int((left-bx0)*sc); oy=int((by1-bottom-H_world)*sc); pr[oy:oy+ph,ox:ox+pw]=pa[:min(ph,hh-oy),:ww-ox]
    D=np.clip(pr*.92+plate*.10*(1-pr)+edge*.30,0,1)
    lv=[D]+[cv2.GaussianBlur(D,(0,0),s) for s in (1.5,3,5,8,12,17,23,30)]
    y=np.arange(hh); hgt=np.clip((by1-y/sc)/2.2,0,1); f=np.clip(hgt**.9*11,0,len(lv)-1.001); i=f.astype(int); fr=(f-i)[:,None]
    L=np.stack(lv); R=L[i,y]*(1-fr)+L[i+1,y]*fr
    Image.fromarray((R*255).astype(np.uint8)).save(f'{TO}/shadow/{id}.webp',quality=80,method=6)
    OUT[id]['sh']=[round(float(bx0),4),round(float(by1-hh/sc),4),round(float(ww/sc),4),round(float(hh/sc),4)]
ids=args or ['artoria','claude','gpt','gemini','grok','deepseek','kimi','c-working','c-happy','c-sleepy']
for a in ids:
    id,_,path=a.partition('='); large=f'assets/print/{id}-l.webp'
    im=Image.open(path or (large if os.path.exists(large) else f'assets/print/{id}-s.webp')).convert('RGBA'); new=bool(path)
    if new: im=im.crop(im.getbbox())
    if id=='artoria': trace(id,im,2.12,margin=44,tex_h=(1100,1420),new=new)
    elif id[:2]=='c-': trace(id,im,.98,margin=80,tex_h=(im.height,),busty=True,new=new)   # the four copies of the accounts chapter
    else: trace(id,im,1.62,new=new)
f=f'{TO}/outlines.json'; J=json.load(open(f)) if os.path.exists(f) else {}
J.update(OUT); json.dump(J,open(f,'w'),separators=(',',':'))
print(*OUT)
