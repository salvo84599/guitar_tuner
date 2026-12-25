"""Shared by the page tests: a local server and stand-ins for the microphone."""
import http.server, os, re, threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCENES = ROOT / 'tests/.scenes'
SONGBOOK = os.environ.get('SONGBOOK')        # path to your own songbook PDF. It is never part of this repository.

class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript'}
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass

def serve():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}/'

# Replaces the microphone with a quiet room, and adds pluck(hz) to play a string into it.
PLUCK = '''()=>{
navigator.mediaDevices.getUserMedia = async () => {
  const c = window.__c = new AudioContext(), d = c.createMediaStreamDestination();
  const nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate), a=nb.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1);
  const n=c.createBufferSource();n.buffer=nb;n.loop=true;const ng=c.createGain();ng.gain.value=0.002;n.connect(ng).connect(d);n.start();
  window.pluck=(hz,amp=0.1,weak=1)=>{const t=c.currentTime;[.5*weak,1,.6,.4,.25,.1].forEach((l,k)=>{
    const o=c.createOscillator(),g=c.createGain();o.frequency.value=hz*(k+1);
    g.gain.setValueAtTime(l*amp,t);g.gain.exponentialRampToValueAtTime(l*amp*.05,t+2/(1+k*.3));g.gain.linearRampToValueAtTime(0,t+2.1);
    o.connect(g).connect(d);o.start();o.stop(t+2.2)})};
  return d.stream;};
}'''
# Replaces the microphone with a recording, played by play().
RECORDING = '''async(b64)=>{const raw=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const f=new Float32Array(raw.buffer);window.play=()=>{const c=window.__c,b=c.createBuffer(1,f.length,48000);b.copyToChannel(f,0);const s=c.createBufferSource();s.buffer=b;s.connect(window.__d);s.start()};
navigator.mediaDevices.getUserMedia=async()=>{const c=window.__c=new AudioContext(),d=window.__d=c.createMediaStreamDestination();return d.stream}}'''
