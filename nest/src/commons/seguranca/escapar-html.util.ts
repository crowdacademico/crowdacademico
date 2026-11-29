// Texto vindo do banco ou do usuário que entra num HTML montado à mão (a prévia do link da campanha e o e-mail):
// troca os caracteres que abririam uma tag ou fechariam um atributo.
export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
