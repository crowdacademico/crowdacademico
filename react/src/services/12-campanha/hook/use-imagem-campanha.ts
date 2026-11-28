import { useEffect, useState } from 'react';
import { identificarVideo } from '../util/video-incorporado.util';

// A imagem que representa a campanha (28-11-2026), num lugar só: o cartão da Home, do Explorar e do perfil e o fundo
// do banner da página da campanha. A campanha tem capa OU vídeo, nunca os dois (CK_CAMPANHA_VIDEO_OU_IMAGEM_CAPA, 01);
// quando tem vídeo, o quadro parado dele faz o papel de capa. Ordem: a capa enviada; o quadro do vídeo; nada (a tela
// mostra o frasco). É só imagem: o clique no cartão continua abrindo a página da campanha, nunca o vídeo.
//
// YouTube: o quadro tem endereço fixo a partir do código do vídeo (i.ytimg.com), sem chave e sem nada guardado.
// Vimeo: não tem endereço fixo; o navegador pergunta ao oEmbed público do próprio Vimeo, uma vez por vídeo (o
// resultado fica guardado enquanto a página está aberta). Se o Vimeo não responder, fica o frasco.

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
