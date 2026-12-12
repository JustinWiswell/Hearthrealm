"""Joint landmarks for the 1024 paper-doll master, read from docs/walk_cycle.md.

Each frame gives points along each limb, top to bottom:
  head: crown, chin   torso: neck base, hips
  aA/aB: shoulder, elbow, wrist   lA/lB: hip, knee, ankle, toe
Left is the mirror of right (x' = 1023 - x).
"""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRAMES = ['walk_01', 'walk_02', 'walk_03', 'walk_04', 'idle_05']

def load():
    txt = open(os.path.join(ROOT, 'docs', 'walk_cycle.md')).read()
    block = txt[txt.index('```', txt.index('Appendix')) + 3:]
    block = block[:block.index('```')]
    lm, cur = {}, None
    for line in block.splitlines():
        line = line.strip()
        if line.startswith('# '):
            cur = line[2:].strip(); lm[cur] = []
        elif ':' in line and cur:
            name, rest = line.split(':', 1)
            parts = {}
            for seg in rest.split(';'):
                seg = seg.strip().split()
                parts[seg[0]] = [tuple(map(int, p.split(','))) for p in seg[1:]]
            lm[cur].append(parts)
    lm['left'] = [{k: [(1023 - x, y) for x, y in v] for k, v in f.items()} for f in lm['right']]
    return lm

if __name__ == '__main__':
    L = load()
    for d, fr in L.items(): print(d, len(fr), list(fr[0]))
