"""Encrypts a songbook PDF so it can sit next to the app without being readable by anyone else.
Usage: python3 tools/lock_songbook.py songbook.pdf passwords.txt
The passwords, one per line, are read from a file kept outside this repository. Any of them opens the book, so it
is only as safe as the weakest: the encrypted file is public, and anyone may try to guess.
Result (songbook.enc): "SB2", number of passwords (1 byte), salt (16), then for each password a nonce (12) and the
encrypted book key (48), then a nonce (12) and the encrypted PDF. All AES-256-GCM. Password keys: PBKDF2-SHA-256, 3,000,000 rounds."""
import hashlib, os, re, sys
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

pdf = Path(sys.argv[1]).read_bytes()
# The page tidies what is typed in the same way.
passwords = [re.sub(r'[\s-]+', ' ', line.strip().lower()) for line in Path(sys.argv[2]).read_text().splitlines() if line.strip()]
assert passwords and all(len(p) >= 20 for p in passwords), 'Use longer passwords'
def lock(key, data):
    nonce = os.urandom(12)
    return nonce + AESGCM(key).encrypt(nonce, data, None)
book, salt = os.urandom(32), os.urandom(16)
slots = [lock(hashlib.pbkdf2_hmac('sha256', p.encode(), salt, 3_000_000, 32), book) for p in passwords]
out = Path(__file__).parent.parent / 'songbook.enc'
out.write_bytes(b'SB2' + bytes([len(slots)]) + salt + b''.join(slots) + lock(book, pdf))
print(f'{out.name}: {out.stat().st_size / 1e6:.1f} MB, {len(slots)} passwords')
