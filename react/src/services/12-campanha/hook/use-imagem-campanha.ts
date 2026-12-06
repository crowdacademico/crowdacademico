import { useEffect, useState } from 'react';
import { identificarVideo } from '../util/video-incorporado.util';

// A imagem da campanha (cartões e banner): a capa ou, com vídeo, o quadro dele; sem nenhum, o frasco. YouTube tem
// endereço fixo (i.ytimg.com); o Vimeo é perguntado ao oEmbed público uma vez por vídeo.

interface CampanhaComImagem {
  imagemCapaUrl?: string | null;
  videoApresentacaoUrl?: string | null;
}

const quadrosVimeo = new Map<string, Promise<string | null>>();

function quadroVimeo(id: string): Promise<string | null> {
  let pedido = quadrosVimeo.get(id);
  if (!pedido) {
    pedido = fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${id}`)}`)
      .then((resposta) => (resposta.ok ? (resposta.json() as Promise<{ thumbnail_url?: string }>) : null))
      .then((dados) => dados?.thumbnail_url ?? null)
      .catch(() => null);
    quadrosVimeo.set(id, pedido);
  }
  return pedido;
}

export function useImagemCampanha(campanha: CampanhaComImagem): string | null {
  const video = campanha.imagemCapaUrl ? null : identificarVideo(campanha.videoApresentacaoUrl);
  const idVimeo = video?.servico === 'vimeo' ? video.id : null;
  const [vimeo, setVimeo] = useState<{ id: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!idVimeo) return;
    let ativo = true;
    void quadroVimeo(idVimeo).then((url) => {
      if (ativo) setVimeo({ id: idVimeo, url });
    });
    return () => {
      ativo = false;
    };
  }, [idVimeo]);

  if (campanha.imagemCapaUrl) return campanha.imagemCapaUrl;
  if (video?.servico === 'youtube') return `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
  if (idVimeo && vimeo?.id === idVimeo) return vimeo.url;
  return null;
}
