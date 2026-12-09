// Consulta a API local sem alterar o banco. Execute: node verificar-ts12.cjs
const api = 'http://localhost:3000/api';
async function requisicao(caminho, opcoes) {
  const resposta = await fetch(api + caminho, opcoes);
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}: ${dados.erro || 'falha na API'}`);
  return { status: resposta.status, dados };
}
async function main() {
  const lista = (await requisicao('/cenarios')).dados;
  const cenario = lista.find(c => c.culturaId === 'soja' && c.pragaId === 'euschistus-heros');
  if (!cenario) throw new Error('Nenhum cenário de Soja / Percevejo-marrom encontrado. Crie ou selecione um cenário dessa combinação.');
  const url = '/cenarios/' + encodeURIComponent(cenario.id);
  const consulta = await requisicao(url);
  const { fases, talhoes, analiseEcologica } = consulta.dados;
  const calculo = await requisicao('/analise/calcular', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fases, talhoes }),
  });
  if (JSON.stringify(analiseEcologica) !== JSON.stringify(calculo.dados)) throw new Error('Os cálculos do GET e do POST são diferentes.');
  const analise = calculo.dados.analiseFatorChave;
  const totalBi = analise.porFase.reduce((s, f) => s + f.bi, 0);
  console.log(`Cenário: ${cenario.nome}\nID real: ${cenario.id}`);
  console.log(`GET ${api}${url} — HTTP ${consulta.status}`);
  console.log(`POST ${api}/analise/calcular — HTTP ${calculo.status}`);
  console.log(`Talhões: ${talhoes.length}; fases: ${fases.length}; tabelas: ${calculo.dados.tabelasPorTalhao.length}`);
  console.log(`L0 médio: ${calculo.dados.tabelaMedia.L0Medio.toFixed(4)}; K médio: ${calculo.dados.tabelaMedia.kTotalMedio.toFixed(4)}`);
  console.log(`Estágio crítico: ${analise.faseCritica ?? 'indeterminado'}; soma de bi: ${totalBi.toFixed(4)}`);
  console.log(`Primeiro do ranking: ${analise.ranking.find(r => r.criterio === 'podoler_varley' && r.posicao === 1)?.codigoFase ?? 'indeterminado'}`);
  console.log('GET e POST retornaram a mesma análise.');
}
main().catch(erro => { console.error('Falha na verificação TS-12:', erro.message); process.exitCode = 1; });
