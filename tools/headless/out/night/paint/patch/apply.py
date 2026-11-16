# apply.py <root> <pairs.json>: exact old->new edits; every old must be in its file exactly once, else nothing of that file is written.
import json, sys
root, pairs = sys.argv[1], json.load(open(sys.argv[2], encoding='utf-8'))
by = {}
for p in pairs: by.setdefault(p['file'], []).append(p)
bad = 0
for f, ps in by.items():
    raw = open(f'{root}/{f}', 'rb').read(); crlf = b'\r\n' in raw
    s = raw.decode('utf-8').replace('\r\n', '\n')
    miss = [p['old'][:70] for p in ps if s.count(p['old']) != 1]
    if miss:
        print('NOT APPLIED', f, miss); bad += 1; continue
    for p in ps: s = s.replace(p['old'], p['new'])
    if crlf: s = s.replace('\n', '\r\n')
    open(f'{root}/{f}', 'wb').write(s.encode('utf-8'))
    print('applied', f, len(ps))
sys.exit(1 if bad else 0)
