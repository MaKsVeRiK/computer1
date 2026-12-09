"""Rasterize the game's own polygon logo into native icon formats. Requires Pillow only when regenerating icons."""
from pathlib import Path
from PIL import Image, ImageDraw
out=Path(__file__).resolve().parent/'branding'
out.mkdir(exist_ok=True)
image=Image.new('RGBA',(1024,1024))
draw=ImageDraw.Draw(image)
draw.rounded_rectangle((12,12,1012,1012),radius=206,fill='#171d17',outline='#58664b',width=8)
def point(p):return (85+p[0]*22,60+p[1]*22)
draw.polygon([point(p) for p in [(9,13),(5,3),(18,10),(30,3),(33,15),(30,32),(16,37),(4,29)]],fill='#e4ead4')
draw.line([point((12,20)),point((17,22))],fill='#171d17',width=66)
draw.line([point((24,19)),point((29,17))],fill='#171d17',width=66)
draw.polygon([point(p) for p in [(17,29),(23,28),(20,32)]],fill='#ff7137')
draw.line((220,907,804,907),fill='#ff7137',width=24)
for x in [220,804]:draw.ellipse((x-12,895,x+12,919),fill='#ff7137')
image.save(out/'icon.png')
image.save(out/'icon.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
image.save(out/'icon.icns')
print('Created PNG, Windows ICO and macOS ICNS icons.')
