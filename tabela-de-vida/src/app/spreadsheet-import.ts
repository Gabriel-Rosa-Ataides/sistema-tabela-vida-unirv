/** Lê planilhas XLSX sem dependência externa e converte linhas de fases/amostras em TSV. */
export async function planilhaParaTextoTabular(
  arquivo: File,
  codigosFase: string[],
  quantidadeAmostras = Number.MAX_SAFE_INTEGER,
): Promise<string> {
  const zip = new DataView(await arquivo.arrayBuffer());
  const bytes = new Uint8Array(zip.buffer, zip.byteOffset, zip.byteLength);
  const eocd = localizarAssinatura(bytes, 0x06054b50);
  if (eocd < 0) throw new Error('O arquivo não parece ser uma planilha XLSX válida.');

  const quantidade = zip.getUint16(eocd + 10, true);
  const inicioDiretorio = zip.getUint32(eocd + 16, true);
  const arquivos = new Map<string, { metodo: number; tamanhoCompactado: number; local: number }>();
  let pos = inicioDiretorio;
  for (let i = 0; i < quantidade; i++) {
    if (zip.getUint32(pos, true) !== 0x02014b50) break;
    const tamanhoNome = zip.getUint16(pos + 28, true);
    const tamanhoExtra = zip.getUint16(pos + 30, true);
    const tamanhoComentario = zip.getUint16(pos + 32, true);
    const nome = new TextDecoder().decode(bytes.subarray(pos + 46, pos + 46 + tamanhoNome));
    arquivos.set(nome, {
      metodo: zip.getUint16(pos + 10, true),
      // No diretório central do ZIP, +20 é o tamanho comprimido e +24 é o
      // tamanho original. O fluxo deflate precisa receber exatamente o bloco
      // comprimido, sem consumir a entrada seguinte.
      tamanhoCompactado: zip.getUint32(pos + 20, true),
      local: zip.getUint32(pos + 42, true),
    });
    pos += 46 + tamanhoNome + tamanhoExtra + tamanhoComentario;
  }

  const lerXml = async (nome: string): Promise<Document> => {
    const entrada = arquivos.get(nome);
    if (!entrada) throw new Error(`A planilha não contém ${nome}.`);
    const inicio = entrada.local;
    const nomeLocal = zip.getUint16(inicio + 26, true);
    const extraLocal = zip.getUint16(inicio + 28, true);
    const inicioDados = inicio + 30 + nomeLocal + extraLocal;
    const comprimido = bytes.subarray(inicioDados, inicioDados + entrada.tamanhoCompactado);
    let dados: Uint8Array;
    if (entrada.metodo === 0) dados = comprimido;
    else if (entrada.metodo === 8) {
      const fluxo = new Blob([comprimido]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat));
      dados = new Uint8Array(await new Response(fluxo).arrayBuffer());
    } else throw new Error('A planilha usa um método de compactação não suportado.');
    return new DOMParser().parseFromString(new TextDecoder().decode(dados), 'application/xml');
  };

  const compartilhadas: string[] = [];
  if (arquivos.has('xl/sharedStrings.xml')) {
    const doc = await lerXml('xl/sharedStrings.xml');
    for (const item of Array.from(doc.getElementsByTagNameNS('*', 'si'))) {
      compartilhadas.push(Array.from(item.getElementsByTagNameNS('*', 't')).map((t) => t.textContent ?? '').join(''));
    }
  }
  const planilha = await lerXml('xl/worksheets/sheet1.xml');
  const linhas = Array.from(planilha.getElementsByTagNameNS('*', 'row'));
  const blocos = new Map<string, string[]>();
  let talhao = 'Talhão 1';
  let indiceFase = 0;

  for (const linha of linhas) {
    const celulas = new Map<number, string>();
    for (const celula of Array.from(linha.getElementsByTagNameNS('*', 'c'))) {
      const referencia = celula.getAttribute('r') ?? '';
      const letras = referencia.match(/[A-Z]+/i)?.[0]?.toUpperCase();
      if (!letras) continue;
      const coluna = letras.split('').reduce((n, letra) => n * 26 + letra.charCodeAt(0) - 64, 0) - 1;
      const valor = celula.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? '';
      const tipo = celula.getAttribute('t');
      const texto = tipo === 's' ? (compartilhadas[Number(valor)] ?? '') :
        tipo === 'inlineStr' ? Array.from(celula.getElementsByTagNameNS('*', 't')).map((t) => t.textContent ?? '').join('') : valor;
      if (texto !== '') celulas.set(coluna, texto.trim());
    }
    const valores = Array.from(celulas.values());
    if (!valores.length) { indiceFase = 0; continue; }

    const cabecalhoTalhao = valores.find((v) => /^talh[aã]o\s*\d+/i.test(v));
    if (cabecalhoTalhao) {
      talhao = cabecalhoTalhao;
      indiceFase = 0;
      if (!blocos.has(talhao)) blocos.set(talhao, []);
      continue;
    }

    const faseExistente = valores.map((v) => codigosFase.find((codigo) => codigo.toLowerCase() === v.toLowerCase())).find(Boolean);
    const numericos = valores.filter((v) => v !== '' && Number.isFinite(Number(v.replace(',', '.'))));
    if (numericos.length < 1) continue;

    let codigo = faseExistente;
    let amostras: string[];
    if (codigo) {
      const posFase = valores.findIndex((v) => v.toLowerCase() === codigo!.toLowerCase());
      amostras = valores.slice(posFase + 1)
        .filter((v) => v !== '' && Number.isFinite(Number(v.replace(',', '.'))))
        .slice(0, quantidadeAmostras);
      indiceFase = Math.max(indiceFase, codigosFase.indexOf(codigo) + 1);
    } else {
      // Em matrizes comuns, a fase ocupa a primeira célula e as amostras vêm à direita.
      const primeiraColuna = Math.min(...celulas.keys());
      const primeiro = celulas.get(primeiraColuna) ?? '';
      if (/^(fase|fases|amostras?)$/i.test(primeiro)) continue;
      codigo = codigosFase[indiceFase];
      if (!codigo) continue;
      const valoresLinha = Array.from(celulas.entries()).filter(([col]) => col > primeiraColuna).map(([, v]) => v);
      amostras = valoresLinha.filter((v) => v !== '' && Number.isFinite(Number(v.replace(',', '.'))))
        .slice(0, quantidadeAmostras);
      indiceFase++;
    }
    if (codigo && amostras.length) {
      const linhasDoTalhao = blocos.get(talhao) ?? [];
      linhasDoTalhao.push(`${codigo}\t${amostras.join('\t')}`);
      blocos.set(talhao, linhasDoTalhao);
    }
  }

  const resultado = Array.from(blocos.entries()).filter(([, linhasBloco]) => linhasBloco.length)
    .map(([nome, linhasBloco]) => `# ${nome}\n${linhasBloco.join('\n')}`).join('\n\n');
  if (!resultado) throw new Error('Não encontrei linhas de contagem com fases e valores numéricos na primeira aba.');
  return resultado;
}

function localizarAssinatura(bytes: Uint8Array, assinatura: number): number {
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (bytes[i] === (assinatura & 0xff) && bytes[i + 1] === ((assinatura >>> 8) & 0xff) &&
        bytes[i + 2] === ((assinatura >>> 16) & 0xff) && bytes[i + 3] === ((assinatura >>> 24) & 0xff)) return i;
  }
  return -1;
}
