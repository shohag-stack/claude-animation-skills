import numpy as np, soundfile as sf
from scipy import signal
SR=44100; DUR=16.2; N=int(DUR*SR); rng=np.random.default_rng(5)
def ld(p):
    x,_=sf.read(p); return x if x.ndim==2 else np.stack([x,x],1)
out=np.zeros((N,2)); vo,_=sf.read('vo44.wav'); vo_bus=np.zeros(N); vo_bus[:min(N,len(vo))]=vo[:N]
def bp(x,lo,hi): b,a=signal.butter(2,[lo/(SR/2),hi/(SR/2)],'band'); return signal.lfilter(b,a,x,axis=0)
def lp(x,f): b,a=signal.butter(2,f/(SR/2),'low'); return signal.lfilter(b,a,x,axis=0)
def place(x,at,g=1.):
    i=int(at*SR); j=min(N,i+len(x))
    if x.ndim==1: x=np.stack([x,x],1)
    out[i:j]+=x[:j-i]*g
env=lp(np.abs(vo_bus),6); env=np.clip(env/(env.max()+1e-9)*4,0,1)
bed=ld('bed.wav')[int(4*SR):int(4*SR)+N]; g=np.ones(N); g[:int(.3*SR)]=np.linspace(0,1,int(.3*SR)); g[-int(.8*SR):]=np.linspace(1,0,int(.8*SR))
# muffle the music while underwater (5.99-12.22)
uw=np.zeros(N); uw[int(5.99*SR):int(12.22*SR)]=1; uw[:int(1.6*SR)]=1; uw=lp(uw,3)
bedm=lp(bed,600)
out+=(bed*(1-uw)[:,None]+bedm*uw[:,None]*1.4)*(0.28*(1-.45*env)*g)[:,None]
def whoosh(d=.45,lo=400,hi=6000):
    n=int(d*SR); x=bp(rng.standard_normal((n,2)),lo,hi); e=np.sin(np.linspace(0,np.pi,n))**3; return x*e[:,None]*.25
place(whoosh(),5.99-.25,1.)
# opening: under the water, then the camera breaks the surface (splash) and rises
n=int(1.6*SR); r=lp(rng.standard_normal((n,2)),200)*.5; e=np.ones(n); e[-int(.2*SR):]=np.linspace(1,0,int(.2*SR)); place(r*e[:,None],0,1.)
for k in range(14):
    t=np.arange(int(.06*SR))/SR; fq=rng.uniform(500,1400); b=np.sin(2*np.pi*(fq+fq*3*t)*t)*np.exp(-t*60)*.05; place(b,rng.uniform(.1,1.5),1.)
n=int(.7*SR); x=bp(rng.standard_normal((n,2)),300,9000); e=np.exp(-np.linspace(0,7,n)); e[:int(.03*SR)]*=np.linspace(0,1,int(.03*SR)); place(x*e[:,None]*.45,1.55,1.)
n=int(2.2*SR); x=bp(rng.standard_normal((n,2)),200,1500)*.06; e=np.sin(np.linspace(0,np.pi,n)); place(x*e[:,None],1.7,1.)   # harbour air / waves                     # whip pan
place(ld('hit.wav'),5.30,.45)                    # "armor" push-in
# underwater: low rumble + bubbles
n=int(6.23*SR); r=lp(rng.standard_normal((n,2)),180)*.6; e=np.ones(n); f=int(.2*SR); e[:f]=np.linspace(0,1,f); e[-f:]=np.linspace(1,0,f); place(r*e[:,None],5.99,1.)
for k in range(25):
    t=np.arange(int(.06*SR))/SR; fq=rng.uniform(500,1400); b=np.sin(2*np.pi*(fq+fq*3*t)*t)*np.exp(-t*60)*.05; place(b,rng.uniform(6.1,12.0),1.)
# barnacle pops (pops follow the build-up of shot 4)
for k in range(30):
    t=np.arange(int(.05*SR))/SR; b=np.sin(2*np.pi*rng.uniform(700,1200)*t)*np.exp(-t*90)*.08; place(b,8.95+rng.uniform(.05,2.6),1.)
# gauge: ticking as the needle climbs, alarm-ish blip at +40%
for k in range(14):
    t=np.arange(int(.02*SR))/SR; b=np.sin(2*np.pi*2400*t)*np.exp(-t*200)*.06; place(b,12.22+1.5+k*.08,1.)
t=np.arange(int(.35*SR))/SR; bl=(np.sin(2*np.pi*880*t)+.5*np.sin(2*np.pi*1320*t))*np.exp(-t*7)*.07; place(bl,12.22+2.62,1.)
out+=np.stack([vo_bus,vo_bus],1)*0.95
out/=np.abs(out).max()/0.9; sf.write('premix.wav',out,SR)
