// GitHack redirige los recursos estáticos a GitHub sin CORS en el salto.
// La ruta conserva el repositorio y el SHA. En local se usa el servidor del proyecto.
export function assetUrl(relativePath, moduleUrl) {
  const resource = new URL(relativePath, moduleUrl);
  // Cambia sólo el host para conservar la revisión y los segmentos de ruta ya resueltos.
  // La música queda fuera del paquete de jsDelivr. GitHub sirve cada pista por separado.
  if (resource.hostname === 'cdn.jsdelivr.net') {
    const track = resource.pathname.match(/^\/gh\/([^/]+)\/([^/@]+)@([0-9a-f]{40})\/(sounds\/music\/.+)$/);
    if (track) return new URL('https://raw.githubusercontent.com/' + track.slice(1).join('/'));
  }
  if (resource.hostname === 'rawcdn.githack.com') {
    resource.hostname = 'raw.githubusercontent.com';
  }
  return resource;
}
