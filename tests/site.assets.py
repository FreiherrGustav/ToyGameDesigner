# Builds the image files in site/ from brand-preview/ (no system fonts, no lettering drawn).
import shutil
from PIL import Image
B, S = "brand-preview/", "site/"
NAVY = (13, 24, 66)
shutil.copy(B + "favicon-32.png", S + "favicon-32.png")
shutil.copy(B + "apple-touch-icon-180.png", S + "apple-touch-icon.png")
icon = Image.open(B + "icon_master_1024.png").convert("RGB")
icon.resize((192, 192), Image.NEAREST).save(S + "icon-192.png", optimize=True)
icon.resize((512, 512), Image.NEAREST).save(S + "icon-512.png", optimize=True)
icon.resize((48, 48), Image.NEAREST).save(S + "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
logo = Image.open(B + "logo_clean.png").convert("RGBA")
logo.resize((666, 329), Image.LANCZOS).save(S + "logo.png", optimize=True)
# og-image: the logo (its own pixel lettering) centred on the brand navy, 1200x630
W, H = 1200, 630
bg = Image.new("RGB", (W, H), NAVY)
lw = 1000; lh = round(logo.height * lw / logo.width)
l2 = logo.resize((lw, lh), Image.LANCZOS)
bg.paste(l2, ((W - lw) // 2, (H - lh) // 2), l2)
bg.save(S + "og-image.png", optimize=True)
print("ok", Image.open(S + "og-image.png").size)
