# Above the tipping point: perceived reversal (match -> 0) or guessing (match -> 0.5)? Barna 2026-12-14.
# Pooled ML fit over the valid S22 runs in uploads/, run-specific v50 and slope (deg/frame), common floor f:
# P(match) = f + (0.995 - f) / (1 + exp(slope * (dpf - v50))). Floor 0 vs 0.5 vs free, LR tests, profile of f.
# Usage: python3 tools/reversal_vs_guess.py   (needs numpy, scipy). Results: docs/reversal_vs_guess.md
import csv, glob, os
import numpy as np
RUNS=['02-06-25','02-31-59','05-17-13','05-26-47','05-34-12','05-37-11']
def load():
    out={}
    for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), '..', 'uploads', '*trials.csv'))):
        k=[r for r in RUNS if r in f]
        if not k: continue
        R=[x for x in csv.DictReader(open(f)) if x['valid'] in('1','true','True')]
        hz=float(R[0]['calib_hz'])
        x=np.array([float(r['speed_dps'])/hz for r in R]); y=np.array([int(r['match']) for r in R]); rt=np.array([float(r['rt_ms']) for r in R])
        out[k[0]]=dict(x=x,y=y,rt=rt,hz=hz,order=np.arange(len(R)))
    return out

from scipy.optimize import minimize; from scipy.stats import chi2
D=load(); keys=['02-06-25','05-17-13','05-26-47','05-34-12','05-37-11']  # 02-31 has no reversal
def nll(p, floor_mode, ret=False):
    # per run: v50_k, log slope_k ; common floor f (match prob far above), top fixed at 0.995 (lapse)
    i=0; tot=0; f = {'zero':0.0,'half':0.5}.get(floor_mode)
    if f is None: f=1/(1+np.exp(-p[-1]))
    for k in keys:
        d=D[k]; v=p[i]; s=np.exp(p[i+1]); i+=2
        q=1/(1+np.exp(s*(d['x']-v)))            # 1 below, 0 above
        P=f+(0.995-f)*q; P=np.clip(P,1e-12,1-1e-12)
        tot-=np.sum(d['y']*np.log(P)+(1-d['y'])*np.log(1-P))
    return tot
best={}
for mode in ['zero','half','free']:
    res=None
    for f0 in ([-3,0,3] if mode=='free' else [0]):
        for s0 in [0.5,1.5,3]:
            p0=[]
            for k in keys: p0+= [{'02-06-25':10.7,'05-17-13':12.0,'05-26-47':10.6,'05-34-12':11.4,'05-37-11':11.6}[k], np.log(s0)]
            if mode=='free': p0.append(f0)
            r=minimize(nll,p0,args=(mode,),method='Nelder-Mead',options=dict(maxiter=40000,maxfev=40000,xatol=1e-6,fatol=1e-8))
            if res is None or r.fun<res.fun: res=r
    best[mode]=res
    extra = f" floor={1/(1+np.exp(-res.x[-1])):.4f}" if mode=='free' else ''
    print(mode, 'nll', round(res.fun,3), 'v50s', np.round(res.x[0:10:2],2), 'slopes', np.round(np.exp(res.x[1:10:2]),2), extra)
lr=2*(best['half'].fun-best['free'].fun); print('LR half vs free', round(lr,2), 'p', chi2.sf(lr,1))
lr=2*(best['zero'].fun-best['free'].fun); print('LR zero vs free', round(lr,3))
# profile upper bound of floor (free model): find f where LR = 3.84
def prof(f):
    m=best['free']; 
    def g(p): return nll(np.append(p,np.log(f/(1-f))),'free')
    return minimize(g,m.x[:-1],method='Nelder-Mead',options=dict(maxiter=40000,maxfev=40000)).fun
for f in [0.02,0.05,0.1,0.15,0.2,0.3]:
    print('floor',f,'LR',round(2*(prof(f)-best['free'].fun),2))
# raw counts above each run's v50 (zero model)
x=best['zero'].x; tot=[0,0]
for i,k in enumerate(keys):
    d=D[k]; v=x[2*i]; s=np.exp(x[2*i+1])
    for lo,hi in [(0,0.25),(0.25,10)]:
        m=(d['x']>v+lo)&(d['x']<=v+hi)
        print(k,f'v50 {v:.2f}', f'({lo},{hi}] above:', f"{d['y'][m].sum()}/{m.sum()}", 'max x', round(d['x'].max(),2))
