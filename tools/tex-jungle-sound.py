# Makes lfma/assets/audio/tex-jungle.mp3: a 30-second looping jungle ambience (leaves + birds) for Tex, the LFMA AI gorilla.
# Fully synthesized with numpy (no samples), so there is no third-party license. Mixed at about -38 dBFS so speech stays clear.
# Run: python3 tools/tex-jungle-sound.py, then ffmpeg -i tex-jungle.wav -b:a 64k lfma/assets/audio/tex-jungle.mp3
import numpy as np, wave
sr=22050; T=32; n=sr*T; rng=np.random.default_rng(7)
t=np.arange(n)/sr
# leaves/wind: brown-ish noise, lowpassed, slow swells
w=rng.standard_normal(n)
a=0.985; y=np.empty(n); acc=0.0
for i in range(n): acc=a*acc+(1-a)*w[i]; y[i]=acc
hp=y-np.convolve(y,np.ones(200)/200,mode='same')   # remove rumble
leaves=hp*(0.6+0.4*np.sin(2*np.pi*t/9.0)+0.2*np.sin(2*np.pi*t/3.7))
leaves/=np.abs(leaves).max()
# birds: short chirps and trills
birds=np.zeros(n)
def chirp(start,dur,f0,f1,amp):
    m=int(dur*sr); s=int(start*sr)
    if s+m>=n: return
    tt=np.arange(m)/sr; f=np.linspace(f0,f1,m); ph=2*np.pi*np.cumsum(f)/sr
    env=np.sin(np.pi*tt/dur)**2
    birds[s:s+m]+=amp*env*np.sin(ph)
tm=0.8
while tm<T-2:
    kind=rng.integers(3); base=rng.uniform(2200,4200); amp=rng.uniform(.25,.6)
    if kind==0: chirp(tm,rng.uniform(.06,.14),base,base*rng.uniform(1.2,1.6),amp)
    elif kind==1:
        for k in range(rng.integers(3,7)): chirp(tm+k*0.09,0.06,base,base*0.8,amp*0.8)
    else:
        chirp(tm,0.18,base*1.3,base*0.7,amp); chirp(tm+0.25,0.12,base,base*1.2,amp*.7)
    tm+=rng.uniform(1.2,3.5)
mix=0.55*leaves+0.45*birds
# seamless loop: crossfade last 2s into first 2s
L=2*sr; fade=np.linspace(0,1,L)
out=mix[:n-L].copy(); out[:L]=mix[:L]*fade+mix[n-L:]*(1-fade)
# target -38 dBFS RMS
rms=np.sqrt(np.mean(out**2)); out*=10**(-38/20)/rms
print("peak dBFS",20*np.log10(np.abs(out).max()))
pcm=(np.clip(out,-1,1)*32767).astype(np.int16)
with wave.open("tex-jungle.wav","wb") as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(sr); f.writeframes(pcm.tobytes())
