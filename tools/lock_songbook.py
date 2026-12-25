"""Encrypts a songbook PDF so it can sit next to the app without being readable by anyone else.
Usage: python3 tools/lock_songbook.py songbook.pdf password.txt
The password is read from a file kept outside this repository. Use several random words: the
encrypted file is public, so anyone may try to guess it.
Result (songbook.enc): 16 bytes salt, 12 bytes nonce, then AES-256-GCM. Key: PBKDF2-SHA-256, 1,000,000 rounds."""
import hashlib, os, re, sys
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

pdf, secret = Path(sys.argv[1]).read_bytes(), Path(sys.argv[2]).read_text()
words = re.sub(r'[\s-]+', ' ', secret.strip().lower())          # the page tidies what is typed in the same way
assert len(words) >= 20, 'Use a longer password'
salt, nonce = os.urandom(16), os.urandom(12)
key = hashlib.pbkdf2_hmac('sha256', words.encode(), salt, 1_000_000, 32)
out = Path(__file__).parent.parent / 'songbook.enc'
out.write_bytes(salt + nonce + AESGCM(key).encrypt(nonce, pdf, None))
print(f'{out.name}: {out.stat().st_size / 1e6:.1f} MB')
