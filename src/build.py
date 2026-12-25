#!/usr/bin/env python3
"""Builds the published pages in the repository's top folder from the files in src/."""
import base64, hashlib, json, re, shutil
from pathlib import Path

SRC = Path(__file__).parent
OUT = SRC.parent
read = lambda name: (SRC / name).read_text(encoding='utf-8')

# Open strings as MIDI notes, thickest to thinnest, for the chord listener.
OPEN = {
    'gl1': [45, 50, 55, 60, 64, 69],
    'guitar': [40, 45, 50, 55, 59, 64],
    'loog': [55, 59, 64],
    'toy-uke': [67, 60, 64, 69],
    'toy-guitar': [50, 55, 59, 64],
}

icon = base64.b64encode((SRC / 'icon.png').read_bytes()).decode()
tuner = read('index.template.html')

# Both pages offer the same guitars, named once in the tuner's INSTRUMENTS list.
labels = dict(re.findall(r"\{ id: '([\w-]+)', label: '([^']+)'", tuner))
assert labels.keys() == OPEN.keys(), 'INSTRUMENTS and OPEN list different guitars'
guitars = json.dumps([dict(id=k, label=v, open=OPEN[k]) for k, v in labels.items()], ensure_ascii=False)

# Changes whenever anything in src/ does, so open pages can tell that a newer version is online.
version = hashlib.sha1(b''.join(p.read_bytes() for p in sorted(SRC.iterdir()) if p.is_file())).hexdigest()[:7]

def fill(page, **parts):
    for name, text in parts.items():
        assert name in page, name
        page = page.replace(name, text)
    return page

(OUT / 'index.html').write_text(fill(tuner, ICON=icon, VERSIONCHECK=read('version.js'), BUILDID=version, **{'CHORDENGINE\n': read('chords.js'), 'TUNERENGINE\n': read('engine.js')}), encoding='utf-8')
(OUT / 'songs.html').write_text(fill(read('songs.template.html'), ICON=icon, SHARED=read('shared.js'), CHORDBOOK=read('chordbook.json'), GUITARLIST=guitars,
    VERSIONCHECK=read('version.js'), BUILDID=version, **{'CHORDENGINE\n': read('chords.js'), 'TUNERENGINE\n': read('engine.js'), 'DATA;': read('songs.json') + ';'}), encoding='utf-8')
(OUT / 'calibrate.html').write_text(fill(read('calibrate.template.html'), ICON=icon, SHARED=read('shared.js'), CHORDBOOK=read('chordbook.json'),
    GUITARLIST=guitars, VERSIONCHECK=read('version.js'), BUILDID=version, **{'CHORDENGINE\n': read('chords.js'), 'TUNERENGINE\n': read('engine.js')}), encoding='utf-8')
(OUT / 'manifest.webmanifest').write_text(json.dumps(dict(
    name='Guitar tuner and songs', short_name='Tuner', start_url='./', scope='./', display='standalone',
    background_color='#ffffff', theme_color='#ffffff', icons=[dict(src='icon.png', sizes='192x192', type='image/png')]), indent=1))
(OUT / 'version.json').write_text(json.dumps(dict(version=version)))
shutil.copy(SRC / 'icon.png', OUT / 'icon.png')
shutil.copy(SRC / 'sw.js', OUT / 'sw.js')
print('Built index.html, songs.html, calibrate.html, manifest.webmanifest, icon.png and sw.js')
