import json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro('models/kokoro-v1.0.onnx', 'models/voices-v1.0.bin')
lines = json.load(open('script.json')); out=[]; meta=[]; t=0.0; SR=24000
for i,l in enumerate(lines):
    a, sr = k.create(l, voice='am_michael', speed=1.12, lang='en-us'); SR=sr
    # trim silence
    idx=np.where(np.abs(a)>0.01)[0]; a=a[max(0,idx[0]-200):idx[-1]+800]
    meta.append({'i':i,'text':l,'start':round(t,3),'dur':round(len(a)/sr,3)}); out.append(a); t+=len(a)/sr
    gap=0.22 if i < len(lines)-1 else 0; out.append(np.zeros(int(gap*sr))); t+=gap
sf.write('audio/vo.wav', np.concatenate(out), SR); json.dump(meta, open('audio/lines.json','w'), indent=1)
print(json.dumps(meta, indent=1), t)
