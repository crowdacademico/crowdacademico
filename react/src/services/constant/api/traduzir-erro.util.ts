import { ErroHttp } from './http.util';
import { DETALHE_PERMISSAO } from '../../2-papel-permissao/constants/permissao-nomes-amigaveis.constants';

// O backend já manda as mensagens em português. Falha de rede chega como TypeError do fetch, com o texto do
// navegador; qualquer outro erro mostra a própria mensagem. Use setErro(traduzirErro(erro)) no catch.
export function traduzirErro(erro: unknown): string {
  if (erro instanceof ErroHttp) {
    return nomearPermissoes(erro.message || `Erro inesperado (HTTP ${erro.status}).`);
  }
  if (erro instanceof TypeError || !(erro instanceof Error) || !erro.message) {
    return 'Não foi possível falar com o servidor. Verifique sua internet e tente de novo.';
  }
  return nomearPermissoes(erro.message);
}

// As recusas por permissão citam o código interno ("Sem permissão 'papel_gerenciar' para..."): a tela troca pelo nome
// que o painel usa em Papéis & Permissões ("Gerenciar Papéis"), para quem administra saber o que conceder. Código
// fora do dicionário fica como veio.
function nomearPermissoes(mensagem: string): string {
  return mensagem.replace(/'([a-z]+(?:_[a-z]+)+)'/g, (trecho, codigo: string) => {
    const detalhe = DETALHE_PERMISSAO[codigo];
    return detalhe ? `"${detalhe.nome}"` : trecho;
  });
}
