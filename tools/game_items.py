"""Write recipe-built gear into the art-pass game file as ITEM_DEFS.pd_<name>.

Each item's four direction strips (build/items/<name>/<dir>_overlay.png) are embedded as WebP.
Existing pd_ definitions are replaced, so this can be re-run after any rebuild.

Run: python3 -I tools/game_items.py trousers:9.9 tunic:10.0 gloves:11.2
"""
import os, sys, re, io, json, base64
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.join(ROOT, 'game', 'artpass', 'hearthrealm_artpass.html')


def atlas(item, d):
    b = io.BytesIO()
    Image.open(os.path.join(ROOT, 'build', 'items', item, f'{d}_overlay.png')).convert('RGBA').save(b, 'WEBP', quality=90, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()


s = open(GAME).read()
for spec in sys.argv[1:]:
    item, layer = spec.split(':')
    recipe = json.load(open(os.path.join(ROOT, 'items', item + '.json')))
    name = recipe.get('title', item.capitalize()) + ' (recipe build)'
    dirs = ','.join(f"{d}:{{atlas:'{atlas(item, d)}'}}" for d in ('right', 'left', 'down', 'up'))
    line = f"ITEM_DEFS.pd_{item}={{name:{json.dumps(name)},set:'base',layer:{layer},slot:{json.dumps(recipe.get('slot', ''))},dirs:{{{dirs}}}}};\n"
    s, n = re.subn(rf"ITEM_DEFS\.pd_{item}=\{{.*?\}}\}}\}};\n", lambda m: line, s, flags=re.S)
    if not n:
        s = s.replace('ITEM_DEFS.ph_robe=', line + 'ITEM_DEFS.ph_robe=', 1)
    print(item, 'replaced' if n else 'added')
open(GAME, 'w').write(s)
