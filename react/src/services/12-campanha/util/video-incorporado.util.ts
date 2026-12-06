// RF-057: lê endereços do YouTube e do Vimeo e monta o src do iframe e a miniatura (use-imagem-campanha.ts).
// Outro endereço devolve null, e a página mostra o link. YouTube pelo youtube-nocookie.com (sem cookie).

const ID_YOUTUBE = /^[\w-]{11}$/;
const ID_VIMEO = /^\d+$/;

export interface VideoIdentificado {
  servico: 'youtube' | 'vimeo';
  id: string;
}

export function identificarVideo(endereco: string | null | undefined): VideoIdentificado | null {
  if (!endereco) return null;
  let url: URL;
  try {
    url = new URL(endereco.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
  const partes = url.pathname.split('/').filter(Boolean);

  let idYoutube: string | null = null;
  if (host === 'youtu.be') idYoutube = partes[0] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (partes[0] === 'watch') idYoutube = url.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(partes[0] ?? '')) idYoutube = partes[1] ?? null;
  }
  if (idYoutube && ID_YOUTUBE.test(idYoutube)) return { servico: 'youtube', id: idYoutube };

  if (host === 'vimeo.com') {
    const id = partes.find((parte) => ID_VIMEO.test(parte));
    if (id) return { servico: 'vimeo', id };
  }
  if (host === 'player.vimeo.com' && partes[0] === 'video' && ID_VIMEO.test(partes[1] ?? '')) {
    return { servico: 'vimeo', id: partes[1] };
  }
  return null;
}

export function enderecoVideoIncorporado(endereco: string | null | undefined): string | null {
  const video = identificarVideo(endereco);
  if (!video) return null;
  return video.servico === 'youtube'
    ? `https://www.youtube-nocookie.com/embed/${video.id}`
    : `https://player.vimeo.com/video/${video.id}`;
}
