"""I suoni degli oggetti. uso: python3 prepara.py <cartella sounds di SFX Kit> <public/suoni>. Richiede ffmpeg e numpy.
Toglie gli acuti e porta ogni suono allo stesso volume: a -27 dB nel suo tratto più forte di 50 ms."""
import subprocess,sys,json,numpy as np
K,O=sys.argv[1:3]; F=44100
S=dict( # voce: file, velocità, taglio degli acuti (Hz)
 bucklet=('swipes/swipe-medium-soft',1,4500), docs=('writing-and-drawing/writing-pencil-tick',.9,2800), zenit=('keyboard/keyboard-return-soft',.95,3800),
 napkin=('foley/foley-fabric-touch',1,4500), plugin=('foley/foley-card-slide',.9,2800), musica=('mechanical/mechanical-ratchet-light',.9,3500),
 batteria=('impacts/impact-medium-soft',1,4000), **{'chi-sono':('everyday-props/props-page-turn',1,5000)}, giappone=('foley/foley-glass-touch',.6,3000),
 lego=('foley/foley-plastic-touch',.95,3800), contatti=('foley/foley-paper-touch',1,3500), lampada=('mechanical/mechanical-switch-light',.8,3500), logo=('foley/foley-wood-touch',1,3500))
def leggi(f,af='anull'): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-af',af,'-ac','1','-ar',str(F),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).copy()
def forza(x): n=int(.05*F); x=np.pad(x,(0,n)); e=np.convolve(x**2,np.ones(n)/n,'valid')[::50]; return 10*np.log10(e.max()+1e-12)
def baricentro(x): s=np.abs(np.fft.rfft(x))**2; f=np.fft.rfftfreq(len(x),1/F); return (s*f).sum()/s.sum(),s[(f>2500)&(f<6000)].sum()/s.sum()
for v,(f,r,t) in S.items():
    x=leggi(f'{K}/{f}.flac'); c0=baricentro(x)
    y=leggi(f'{K}/{f}.flac',f'aresample={F},asetrate={int(F*r)},aresample={F},highpass=f=60,lowpass=f={t}:p=2')
    q=int(.004*F); y[:q]*=np.linspace(0,1,q); c=int(min(.06,len(y)/F/3)*F); y[-c:]*=np.linspace(1,0,c)
    y*=10**((-27-forza(y))/20); p=np.abs(y).max()
    if p>.4: y*=.4/p
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(F),'-ac','1','-i','-','-map_metadata','-1','-c:a','libmp3lame','-b:a','96k',f'{O}/{v}.mp3'],input=y.astype(np.float32).tobytes(),check=True)
    z=leggi(f'{O}/{v}.mp3'); b=baricentro(z)
    print(f'{v:9} {len(z)/F:.2f}s rms {forza(z):.1f} picco {np.abs(z).max():.2f} baricentro {c0[0]:.0f}->{b[0]:.0f} Hz, 2.5-6k {b[1]*100:.0f}%')
