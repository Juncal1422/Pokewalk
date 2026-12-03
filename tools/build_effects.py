"""Ejecutar desde cualquier carpeta con Python y Pillow tras editar assets/effects."""
import json
import re
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
EFFECTS = ROOT / 'assets/effects'
INDEX = ROOT / 'js/data/effect-atlas.js'
aliases = {'electricball': 'electric_ball', 'rock_explosion/pieces': 'rock_explosion_pieces', 'battery_burst': 'battery', 'purple_smite': 'purple',
           'bone_throw/impact': 'bone_impact', 'heal_aura/pieces': 'heal_pieces'}


def frame_files(folder):
    return sorted((p for p in folder.glob('*.png') if p.stem.split('_')[0].isdigit()),
                  key=lambda p: int(p.stem.split('_')[0]))


def join(rows):
    if len({len(row) for row in rows}) != 1:
        raise ValueError(f'Número desigual de fotogramas en {rows[0][0].parent}')
    images = [[Image.open(p).convert("RGBA") for p in row] for row in rows]
    w = max(im.width for row in images for im in row)
    h = max(im.height for row in images for im in row)
    sheet = Image.new('RGBA', (w * len(rows[0]), h * len(rows)))
    for y, row in enumerate(images):
        for x, im in enumerate(row):
            sheet.paste(im, (x*w+(w-im.width)//2, y*h+(h-im.height)//2))
    return sheet, w, h


def build():
    """Conserva las celdas editadas y añade las hojas nuevas al pie del atlas."""
    source = INDEX.read_text()
    entries = {k: json.loads(v) for k,v in re.findall(r'  (\w+): (\{[^}]+\})', source)}
    atlas = Image.open(EFFECTS/'effects.png').convert('RGB')
    key_color = (255, 0, 255)
    x, y, height = 0, atlas.height, 0
    additions = []
    for folder in sorted(p for p in EFFECTS.rglob('*') if p.is_dir() and not p.name.isdigit()):
        path = folder.relative_to(EFFECTS).as_posix()
        key = aliases.get(path, path.replace('/', '_').replace('-', '_'))
        if key in entries:
            continue
        rows = [frame_files(d) for d in sorted(folder.iterdir()) if d.is_dir() and d.name.isdigit()]
        if not rows:
            rows = [frame_files(folder)]
        if not rows[0]:
            continue
        sheet,w,h = join(rows)
        if x + sheet.width > atlas.width:
            x,y,height = 0,y+height,0
        additions.append((sheet,x,y))
        entries[key] = dict(x=x,y=y,width=w,height=h,columns=len(rows[0]),rows=len(rows),offsetX=0,offsetY=0)
        x += sheet.width
        height = max(height,sheet.height)
    if additions:
        canvas = Image.new('RGB',(max(atlas.width,max(x+im.width for im,x,y in additions)),y+height),key_color)
        canvas.paste(atlas)
        for im,x,y in additions:
            canvas.paste(im,(x,y),im.getchannel('A'))
        atlas = canvas
        atlas.save(EFFECTS/'effects.png',optimize=True)
        INDEX.write_text(source[:source.rindex('};')] + ''.join(
            '  '+k+': '+json.dumps(v)+',\n' for k,v in entries.items() if not re.search(r'^  '+k+r':',source,re.M))+'};\n')
    # Si todos los colores caben en una paleta, ambas copias mantienen los RGB exactos.
    if atlas.getcolors(256):
        indexed = atlas.quantize(colors=256,dither=Image.Dither.NONE)
        indexed.save(EFFECTS/'effects.png',optimize=True)
        palette = indexed.getpalette()
        alpha = bytes(0 if tuple(palette[i:i+3]) == key_color else 255 for i in range(0,len(palette),3))
        indexed.save(EFFECTS/'effects_transparent.png',transparency=alpha,optimize=True)
    else:
        diff = ImageChops.difference(atlas, Image.new('RGB',atlas.size,key_color))
        r,g,b = diff.split()
        atlas.putalpha(ImageChops.lighter(ImageChops.lighter(r,g),b).point(lambda n: 255 if n else 0))
        atlas.save(EFFECTS/'effects_transparent.png',optimize=True)


if __name__ == '__main__':
    build()
