let layer;

// Mezcla dentro de la silueta y conserva el alfa de la animación y del propio sprite.
export function drawTintedSprite(ctx,image,sx,sy,sw,sh,dx,dy,dw,dh) {
  const filter=ctx.filter;
  if (!filter || filter==='none') {
    ctx.drawImage(image,sx,sy,sw,sh,dx,dy,dw,dh);
    return;
  }
  layer??=document.createElement('canvas').getContext('2d');
  if (layer.canvas.width<sw) layer.canvas.width=sw;
  if (layer.canvas.height<sh) layer.canvas.height=sh;
  layer.clearRect(0,0,sw,sh);
  layer.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
  layer.save();
  layer.filter=filter;
  layer.globalAlpha=.5;
  layer.globalCompositeOperation='source-atop';
  layer.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
  layer.restore();
  ctx.filter='none';
  ctx.drawImage(layer.canvas,0,0,sw,sh,dx,dy,dw,dh);
  ctx.filter=filter;
}
