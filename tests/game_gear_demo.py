"""Render the player in the art-pass game with the recipe gear on, every direction and frame.

Run: python3 -I tests/game_gear_demo.py <out.png>
"""
import sys, base64
from playwright.sync_api import sync_playwright
out = sys.argv[1]
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); m = b.new_page(viewport={'width': 852, 'height': 393})
    m.on('pageerror', lambda e: errs.append(str(e)))
    m.goto('file:///home/claude/hearthrealm/game/artpass/hearthrealm_artpass.html'); m.wait_for_timeout(2500)
    m.evaluate("newGame(randomDraft({race:'human',prof:'warrior'}))"); m.wait_for_timeout(1500)
    d = m.evaluate("""(()=>{const W=240,H=320,cv=document.createElement('canvas');cv.width=5*W;cv.height=3*H;const c=cv.getContext('2d');
      c.fillStyle='#6a8a4a';c.fillRect(0,0,cv.width,cv.height);
      ['right','down','up'].forEach((dir,r)=>{for(let f=0;f<5;f++)drawSprite(c,f*W+W/2,r*H+H-12,'base',f,290,1,dir);});
      return [cv.toDataURL(), wornItems('base').map(d=>d.name)];})()""")
    open(out, 'wb').write(base64.b64decode(d[0].split(',')[1])); print('worn:', d[1])
    b.close()
print('errors:', errs)
