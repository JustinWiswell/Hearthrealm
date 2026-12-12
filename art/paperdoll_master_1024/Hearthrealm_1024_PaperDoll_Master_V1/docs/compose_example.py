from PIL import Image
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
direction='right'; frame='idle_05'
base=Image.open(ROOT/'character'/direction/f'{frame}.png').convert('RGBA')
equipment=Image.open(ROOT/'equipment/blank_overlays'/f'{direction}_{frame}_gear_blank.png').convert('RGBA')
# A final gear sprite must be painted to the exact coordinates of base.
base.alpha_composite(equipment)
base.save(ROOT/'previews'/f'{direction}_{frame}_equipped_demo.png')
