# Demonstração da TS-12

Inicie o sistema com `INICIAR-SISTEMA.cmd` e mantenha o backend conectado ao PostgreSQL.

## TC-12.1: API e comparação

1. Abra `http://localhost:3000/api/cenarios` no navegador. Localize o cenário de Soja / Percevejo-marrom e copie seu valor `id`.
2. Abra `http://localhost:3000/api/cenarios/ID`, substituindo `ID` pelo identificador copiado. A resposta contém o cenário e `analiseEcologica`. Não digite `:id` no endereço.
3. Na pasta do projeto, execute `VERIFICAR-TS12.cmd`. Ele localiza um cenário de soja, envia as fases e os talhões ao endpoint com método POST e confere se o GET e o POST geram a mesma análise. Ele não altera o banco.
4. No sistema Angular, abra esse mesmo cenário e compare os indicadores nas abas 2 a 7 com os dados retornados pela API. O resumo do verificador mostra L0 médio, K médio, estágio crítico, soma das inclinações e primeiro colocado.

Abrir `http://localhost:3000/api/analise/calcular` na barra de endereços envia GET. O endpoint de cálculo recebe POST com um corpo JSON e deve ser chamado por uma ferramenta de API ou pelo verificador. Não inclua ponto final no endereço.

## TC-12.2: coleta até ranking

1. Crie um cenário de apresentação no assistente e abra a coleta.
2. Em **Importar**, use **Preencher Exemplo** e processe a matriz. Selecione o modo de importação desejado e verifique a mensagem de sucesso.
3. Ative **Clique no Mapa: Mudar Região do Talhão**, clique no mapa e aguarde a confirmação de salvamento.
4. Na aba 7, selecione os quatro critérios e anote os dois primeiros colocados em cada um.
5. Recarregue a página, abra novamente o cenário e confira as contagens, as coordenadas, os gráficos e o ranking.

O teste integrado deve ser demonstrado em um cenário de apresentação escolhido pelo usuário. A soma das inclinações depende de haver variação suficiente em Ktotal; em cenário zerado ou constante, a regressão pode ser indeterminada.
