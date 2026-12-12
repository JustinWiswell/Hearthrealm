Hearthrealm gear silhouette kit
================================
Built from the locked bald base sprite (all four directions, walk 1-4 + idle).
Every shape lines up pixel-for-pixel with the body in that frame.

PIECES (file name -> slot)
  head       helmets and hats: the skull above the brow (Head slot)
  shoulders  pauldrons over the top of each upper arm (Shoulders slot)
  torso      chest from neck to waist, no sleeves (Torso slot)
  bracers    both forearms, wrist to mid-forearm (Bracer slots)
  legs       trousers: a waistband that overlaps the tunic hem, down to
             the ankle (Legs slot). The dark line between the legs is the
             inseam; keep it so the two legs read separately.
  boots      mid-shin to toe (Boots slot)
  gloves     the fists; also where weapons and shields are held

FOLDERS
  to_paint/   flat grey shape on #FF00FF. This is what you give ChatGPT.
  guides/     the same shape on the faded body, for reference.
  masks/      white-on-transparent cut-out masks I use to clip painted art.
              bracerA / bracerB are each forearm on its own, for the
              separate right and left bracer slots.
  overview.png        every piece on every frame, colour-coded.
  grip_points.json    fist centre per frame, for placing weapons/shields.
  GPT_BRIEF.txt       the prompt to paste with each strip.

DIRECTIONS
  right, left (mirror of right), down (toward viewer), up (away).
  Each strip: 1280 x 256, five 256 x 256 frames: walk1-4, idle.
  Feet stand on y = 247.

WHAT TO SEND BACK
  The painted strip(s) on #FF00FF, one per direction, same file names.
  I clip them to the masks, outline, remove fringes, check every frame
  over the body, and add them as equipment items.

KNOWN LIMITS
  - Shapes are body-hugging. Loose items (capes, skirts, big plate
    pauldrons) can overhang the shape: tell me and I will widen it.
  - In side views the torso shape is a short-sleeved tunic: it covers the
    upper arms too. The dark lines inside it are the arm outlines; keep them
    so the arms still read under the sleeves.
  - Weapons and shields are rigid objects, not body shapes. Use
    grip_points.json and the gloves silhouette to see where the hand is.

base/ — the bald base body sheets (5 frames each: right, left, down, up), unpainted. Paint gear on top of these; the masks and guides line up with them pixel for pixel.

robe — a long robe built on the tunic: same collar, sleeves and cuffs, with a skirt from the waist to just above the ankles (A-line, cloth hangs straight across between the legs). Worn in the torso slot, drawn over trousers; boots show below the hem.
robeShade masks: a small cast shadow on the robe under the bare forearm/elbow (side views). Paint it a shade darker than the cloth.

base_1024/ — the primary 1024 paper-doll master (Master V1). Every gear mask, guide and to-paint sheet in this kit is on the 256 grid and lines up with it at exactly 4x (anchor 512,988). base/ now holds 256 versions of the same master for painting at 256.

legs_1024/ — the APPROVED trouser shapes at 1024 (exactly what the game draws): mask, line mask, to-paint (magenta background, grey cloth, dark seam/cuff lines) and guide over the 1024 body, for all four directions. The 256 legs sheets in masks/, to_paint/ and guides/ are the same shapes scaled down.
