// Entrega 2: matriz de k, correlação/regressão, ANOVA e gráficos do fator-chave.
import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LifeTableService } from '../../life-table.service';
import { FactorStageResult, twoSidedTProbability } from '../../factor-analysis.math';

@Component({
  selector: 'app-matriz-k',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (svc.cenarioAtivo(); as cenario) {
      <section class="analysis-panel">
        <header class="analysis-heading">
          <div><h2>Matriz de kx e Ktotal por Talhão</h2><p>{{ cenario.nome }} · {{ svc.factorAnalysis().n }} talhões</p></div>
          <div class="summary-pill"><span>Ktotal médio</span><strong>{{ svc.factorAnalysis().mediaKTotal | number:'1.4-4' }}</strong><small>EP {{ svc.factorAnalysis().erroPadraoKTotal | number:'1.4-4' }}</small></div>
        </header>
        <div class="table-scroll card-box">
          <table class="data-table matrix-table">
            <thead><tr><th>Talhão</th>
              @for (fase of cenario.fases; track fase.codigoFase) { @if (!fase.isTerminal) { <th class="num">kx {{ fase.codigoFase }}</th> } }
              <th class="num total-col">Ktotal</th>
            </tr></thead>
            <tbody>
              @for (talhao of svc.plotLifeTables(); track talhao.numeroTalhao) {
                <tr>
                  <th>{{ talhao.nomeTalhao }}</th>
                  @for (fase of cenario.fases; track fase.codigoFase) { @if (!fase.isTerminal) {
                    <td class="num mono" [class.max-k]="fase.codigoFase === faseMaiorK(talhao.linhas)">{{ valorKx(talhao.linhas, fase.codigoFase) | number:'1.4-4' }}</td>
                  } }
                  <td class="num mono total-col">{{ talhao.kTotal | number:'1.4-4' }}</td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr><th>Média</th>
                @for (fase of cenario.fases; track fase.codigoFase) { @if (!fase.isTerminal) {
                  <td class="num mono">{{ estatistica(fase.codigoFase)?.mediaKx | number:'1.4-4' }}</td>
                } }
                <td class="num mono total-col">{{ svc.factorAnalysis().mediaKTotal | number:'1.4-4' }}</td>
              </tr>
              <tr><th>Erro padrão</th>
                @for (fase of cenario.fases; track fase.codigoFase) { @if (!fase.isTerminal) {
                  <td class="num mono">{{ estatistica(fase.codigoFase)?.erroPadraoKx | number:'1.4-4' }}</td>
                } }
                <td class="num mono total-col">{{ svc.factorAnalysis().erroPadraoKTotal | number:'1.4-4' }}</td>
              </tr>
              <tr><th>Soma (Σ)</th>
                @for (fase of cenario.fases; track fase.codigoFase) { @if (!fase.isTerminal) { <td class="num mono">{{ estatResumo(fase.codigoFase, 'soma') | number:'1.4-4' }}</td> } }
                <td class="num mono total-col">{{ estatResumo('Ktotal', 'soma') | number:'1.4-4' }}</td>
              </tr>
              <tr><th>Desvio padrão (s)</th>
                @for (fase of cenario.fases; track fase.codigoFase) { @if (!fase.isTerminal) { <td class="num mono">{{ estatResumo(fase.codigoFase, 'dp') | number:'1.4-4' }}</td> } }
                <td class="num mono total-col">{{ estatResumo('Ktotal', 'dp') | number:'1.4-4' }}</td>
              </tr>
              <tr><th>% de Ktotal</th>
                @for (fase of cenario.fases; track fase.codigoFase) { @if (!fase.isTerminal) { <td class="num mono">{{ percentual(fase.codigoFase) | number:'1.2-2' }}%</td> } }
                <td class="num mono total-col">100%</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p class="footnote">kx é obtido da tabela de vida de cada talhão. EP = desvio padrão amostral ÷ √n.</p>
      </section>
    }
  `,
  styles: [`
    .analysis-panel { display:grid; gap:14px; }
    .analysis-heading { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
    h2 { margin:0; font-size:18px; } p { margin:4px 0 0; color:var(--text-muted); font-size:12px; }
    .summary-pill { background:var(--accent-primary-bg,#eef6ec); border:1px solid var(--border-color); border-radius:10px; padding:9px 14px; display:grid; gap:2px; text-align:right; }
    .summary-pill span,.summary-pill small { color:var(--text-muted); font-size:10px; text-transform:uppercase; font-weight:700; }
    .summary-pill strong { font-size:18px; } .table-scroll { overflow:auto; }
    .matrix-table { min-width:600px; } .matrix-table tfoot th,.matrix-table tfoot td { border-top:2px solid var(--border-color); font-weight:700; }
    .total-col { background:#f5f4ee; font-weight:700; } .max-k { background:#fff0bd; color:#664f00; font-weight:800; } .critical-row { background:#fffefa; } .footnote { color:var(--text-muted); font-size:11px; }
  `],
})
export class MatrizKComponent {
  public readonly svc = inject(LifeTableService);
  public valorKx(linhas: { codigoFase: string; kx: number }[], codigo: string): number {
    return linhas.find((linha) => linha.codigoFase === codigo)?.kx ?? 0;
  }
  public estatistica(codigo: string): FactorStageResult | undefined {
    return this.svc.factorAnalysis().porFase.find((fase) => fase.codigoFase === codigo);
  }
  private valores(codigo: string): number[] {
    return codigo === 'Ktotal' ? this.svc.plotLifeTables().map((talhao) => talhao.kTotal)
      : this.svc.plotLifeTables().map((talhao) => this.valorKx(talhao.linhas, codigo));
  }
  public estatResumo(codigo: string, tipo: 'soma' | 'dp'): number {
    const valores = this.valores(codigo);
    const media = valores.length ? valores.reduce((total, valor) => total + valor, 0) / valores.length : 0;
    if (tipo === 'soma') return valores.reduce((total, valor) => total + valor, 0);
    return valores.length > 1 ? Math.sqrt(valores.reduce((total, valor) => total + (valor - media) ** 2, 0) / (valores.length - 1)) : 0;
  }
  public percentual(codigo: string): number {
    const total = this.estatResumo('Ktotal', 'soma');
    return total > 0 ? (this.estatResumo(codigo, 'soma') / total) * 100 : 0;
  }
  public faseMaiorK(linhas: { codigoFase: string; kx: number }[]): string | null {
    return [...linhas].sort((a, b) => b.kx - a.kx)[0]?.codigoFase ?? null;
  }
}

@Component({
  selector: 'app-correlacao-fator',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (svc.cenarioAtivo()) {
      <section class="analysis-panel">
        <header><h2>Correlação de Pearson e regressão por estágio</h2><p>Relação entre kx do estágio e Ktotal de cada talhão.</p></header>
        <header><h2>Matriz triangular de Pearson entre estágios</h2><p>Correlação dos valores kx dos estágios observados nos mesmos talhões.</p></header>
        <div class="table-scroll card-box"><table class="data-table">
          <thead><tr><th>Estágio</th>@for (coluna of svc.cenarioAtivo()?.fases ?? []; track coluna.codigoFase) { @if (!coluna.isTerminal) { <th class="num">{{ coluna.codigoFase }}</th> } }</tr></thead>
          <tbody>@for (linha of svc.cenarioAtivo()?.fases ?? []; track linha.codigoFase; let i = $index) { @if (!linha.isTerminal) {
            <tr><th>{{ linha.codigoFase }}</th>@for (coluna of svc.cenarioAtivo()?.fases ?? []; track coluna.codigoFase; let j = $index) { @if (!coluna.isTerminal) { <td class="num mono">@if (j <= i) { {{ correlacaoFases(linha.codigoFase, coluna.codigoFase) | number:'1.4-4' }} } @else { — }</td> } }</tr>
          } }</tbody>
        </table></div>
        <div class="table-scroll card-box"><table class="data-table">
          <thead><tr><th>Estágio</th><th class="num">n</th><th class="num">gl</th><th class="num">r</th><th class="num">t</th><th class="num">p (bilateral)</th><th class="num">R²</th><th class="num">bᵢ</th><th class="num">EP(bᵢ)</th><th>Interpretação (α=0,05)</th></tr></thead>
          <tbody>@for (fase of svc.factorAnalysis().porFase; track fase.codigoFase) {
            <tr [class.critical-row]="fase.codigoFase === svc.factorAnalysis().faseCritica">
              <th>{{ fase.codigoFase }} <small>{{ fase.label }}</small></th><td class="num">{{ svc.factorAnalysis().n }}</td><td class="num">{{ fase.glErro }}</td>
              <td class="num mono">{{ fase.r | number:'1.4-4' }}</td><td class="num mono">{{ formatar(fase.t) }}</td>
              <td class="num mono">{{ formatarProb(fase.pCorrelacao) }}</td><td class="num mono">{{ fase.r2 | number:'1.4-4' }}</td>
              <td class="num mono">{{ fase.bi | number:'1.4-4' }}</td><td class="num mono">{{ fase.erroPadraoBi | number:'1.4-4' }}</td>
              <td>@if (fase.pCorrelacao === null) { <span class="muted">n insuficiente (mínimo 3)</span> } @else if (fase.pCorrelacao < 0.05) { <span class="sig">Significativa</span> } @else { <span class="muted">Não significativa</span> }</td>
            </tr>
          }</tbody>
        </table></div>
        <p class="footnote">Teste bilateral H₀: ρ = 0. O valor de p é calculado pela distribuição t de Student com n−2 graus de liberdade.</p>
        <header><h2>ANOVA da regressão linear simples</h2><p>Para cada fase, decomposição da variação de kx explicada por Ktotal.</p></header>
        <div class="table-scroll card-box"><table class="data-table anova-table">
          <thead><tr><th>Estágio</th><th>Fonte</th><th class="num">SQ</th><th class="num">gl</th><th class="num">QM</th><th class="num">F</th><th class="num">p</th></tr></thead>
          <tbody>@for (fase of svc.factorAnalysis().porFase; track fase.codigoFase) {
            <tr [class.critical-row]="fase.codigoFase === svc.factorAnalysis().faseCritica"><th rowspan="3">{{ fase.codigoFase }}<small>{{ fase.label }}</small></th><td>Regressão</td><td class="num mono">{{ fase.somaQuadradosRegressao | number:'1.4-4' }}</td><td class="num">{{ fase.glRegressao }}</td><td class="num mono">{{ fase.quadradoMedioRegressao | number:'1.4-4' }}</td><td class="num mono" rowspan="3">{{ formatar(fase.F) }}</td><td class="num mono" rowspan="3">{{ formatarProb(fase.pAnova) }}</td></tr>
            <tr><td>Resíduo</td><td class="num mono">{{ fase.somaQuadradosErro | number:'1.4-4' }}</td><td class="num">{{ fase.glErro }}</td><td class="num mono">{{ fase.quadradoMedioErro | number:'1.4-4' }}</td></tr>
            <tr><td>Total</td><td class="num mono">{{ fase.somaQuadradosTotal | number:'1.4-4' }}</td><td class="num">{{ fase.glRegressao + fase.glErro }}</td><td class="num">—</td></tr>
          }</tbody>
        </table></div>
        <p class="footnote">ANOVA: H₀: inclinação bᵢ = 0. SQ = soma de quadrados; QM = SQ/gl; F = QM da regressão ÷ QM do resíduo.</p>
        <header><h2>Coeficientes da regressão e IC 95%</h2><p>Estimativas e inferência bilateral com gl = n − 2.</p></header>
        <div class="table-scroll card-box"><table class="data-table">
          <thead><tr><th>Estágio</th><th>Coeficiente</th><th class="num">Estimativa</th><th class="num">Erro padrão</th><th class="num">t</th><th class="num">p</th><th class="num">IC 95% inferior</th><th class="num">IC 95% superior</th></tr></thead>
          <tbody>@for (fase of svc.factorAnalysis().porFase; track fase.codigoFase) {
            <tr><th rowspan="2">{{ fase.codigoFase }} · {{ fase.label }}</th><td>Interseção (a)</td><td class="num mono">{{ formatar(fase.intercepto) }}</td><td class="num mono">{{ formatar(inferencia(fase).seA) }}</td><td class="num mono">{{ formatar(inferencia(fase).tA) }}</td><td class="num mono">{{ formatarProb(inferencia(fase).pA) }}</td><td class="num mono">{{ formatar(inferencia(fase).aInferior) }}</td><td class="num mono">{{ formatar(inferencia(fase).aSuperior) }}</td></tr>
            <tr><td>Inclinação (b)</td><td class="num mono">{{ formatar(fase.bi) }}</td><td class="num mono">{{ formatar(fase.erroPadraoBi) }}</td><td class="num mono">{{ formatar(inferencia(fase).tB) }}</td><td class="num mono">{{ formatarProb(inferencia(fase).pB) }}</td><td class="num mono">{{ formatar(inferencia(fase).bInferior) }}</td><td class="num mono">{{ formatar(inferencia(fase).bSuperior) }}</td></tr>
          }</tbody>
        </table></div>
      </section>
    }
  `,
  styles: [`
    .analysis-panel { display:grid; gap:14px; } h2 { margin:0; font-size:18px; } p { margin:4px 0 0; color:var(--text-muted); font-size:12px; }
    .table-scroll { overflow:auto; } table { min-width:900px; } .anova-table { min-width:750px; } small { display:block; font-weight:400; color:var(--text-muted); }
    .critical-row { background:#fff9e6; } .sig { color:#176b36; font-weight:700; } .muted,.footnote { color:var(--text-muted); font-size:11px; }
  `],
})
export class CorrelacaoFatorComponent {
  public readonly svc = inject(LifeTableService);
  public inferencia(fase: FactorStageResult): { seA: number | null; tA: number | null; pA: number | null; aInferior: number | null; aSuperior: number | null; tB: number | null; pB: number | null; bInferior: number | null; bSuperior: number | null } {
    const pontos = fase.pontos;
    const n = pontos.length;
    const gl = n - 2;
    const vazio = { seA: null, tA: null, pA: null, aInferior: null, aSuperior: null, tB: null, pB: null, bInferior: null, bSuperior: null };
    if (gl <= 0) return vazio;
    const mediaX = pontos.reduce((soma, ponto) => soma + ponto.kTotal, 0) / n;
    const sxx = pontos.reduce((soma, ponto) => soma + (ponto.kTotal - mediaX) ** 2, 0);
    if (sxx <= 0) return vazio;
    const qmErro = fase.somaQuadradosErro / gl;
    const seA = Math.sqrt(qmErro * (1 / n + (mediaX ** 2) / sxx));
    const seB = Math.sqrt(qmErro / sxx);
    const tA = seA > 0 ? fase.intercepto / seA : null;
    const tB = seB > 0 ? fase.bi / seB : null;
    const critico = this.tCritico95(gl);
    return { seA, tA, pA: tA === null ? null : twoSidedTProbability(tA, gl), aInferior: fase.intercepto - critico * seA, aSuperior: fase.intercepto + critico * seA,
      tB, pB: tB === null ? fase.pAnova : twoSidedTProbability(tB, gl), bInferior: fase.bi - critico * seB, bSuperior: fase.bi + critico * seB };
  }
  private tCritico95(gl: number): number {
    // Inverte a distribuição t para todos os graus de liberdade permitidos.
    let inferior = 0;
    let superior = 20;
    for (let i = 0; i < 60; i++) {
      const meio = (inferior + superior) / 2;
      if (twoSidedTProbability(meio, gl) > 0.05) inferior = meio;
      else superior = meio;
    }
    return (inferior + superior) / 2;
  }
  public correlacaoFases(faseA: string, faseB: string): number | null {
    if (faseA === faseB) return 1;
    const talhoes = this.svc.plotLifeTables();
    const pares = talhoes.flatMap((talhao) => {
      const a = talhao.linhas.find((linha) => linha.codigoFase === faseA)?.kx;
      const b = talhao.linhas.find((linha) => linha.codigoFase === faseB)?.kx;
      return a !== undefined && b !== undefined ? [{ a, b }] : [];
    });
    if (pares.length < 2) return null;
    const ma = pares.reduce((soma, par) => soma + par.a, 0) / pares.length;
    const mb = pares.reduce((soma, par) => soma + par.b, 0) / pares.length;
    const cov = pares.reduce((soma, par) => soma + (par.a - ma) * (par.b - mb), 0);
    const va = pares.reduce((soma, par) => soma + (par.a - ma) ** 2, 0);
    const vb = pares.reduce((soma, par) => soma + (par.b - mb) ** 2, 0);
    return va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : 0;
  }
  public formatar(value: number | null): string {
    if (value === null) return '—';
    if (!Number.isFinite(value)) return value < 0 ? '−∞' : '∞';
    return value.toFixed(4);
  }
  public formatarProb(value: number | null): string {
    if (value === null) return '—';
    if (value < 0.0001) return '<0,0001';
    return value.toFixed(4);
  }
}

@Component({
  selector: 'app-graficos-fator',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (svc.cenarioAtivo()) {
      <section class="analysis-panel">
        <header><h2>Estágio crítico e dispersão de kx × Ktotal</h2><p>Inclinação bᵢ da regressão de kx em Ktotal e dispersão observada por estágio.</p></header>
        @if (svc.factorAnalysis().faseCritica; as critica) {
          <div class="critical-banner"><span>Estágio crítico estimado</span><strong>{{ critica }}</strong><small>Maior inclinação positiva bᵢ entre os estágios analisáveis.</small>
            @for (fase of svc.factorAnalysis().porFase; track fase.codigoFase) {
              @if (fase.codigoFase === critica) {
                <span>bᵢ: {{ fase.bi | number:'1.4-4' }} · R²: {{ fase.r2 | number:'1.4-4' }} · r: {{ fase.r | number:'1.4-4' }} · F: {{ fase.F === null ? '—' : (fase.F | number:'1.4-4') }}</span>
              }
            }
          </div>
        } @else { <div class="empty-note">Não há dados suficientes para identificar um estágio crítico. Registre contagens em mais talhões.</div> }
        <div class="slope-chart card-box">
          <h3>Inclinações bᵢ por estágio</h3>
          <div class="slope-list">@for (fase of svc.factorAnalysis().porFase; track fase.codigoFase) {
            <div class="slope-row" [class.critical]="fase.codigoFase === svc.factorAnalysis().faseCritica">
              <span>{{ fase.codigoFase }}</span><div class="bar-track"><i [style.width.%]="larguraBarra(fase.bi)" [class.negative]="fase.bi < 0"></i></div>
              <strong>{{ fase.bi | number:'1.4-4' }}</strong><small>DP kx {{ fase.desvioPadraoKx | number:'1.4-4' }}</small>
            </div>
          }</div>
        </div>
        <article class="graph-card card-box">
          <h3>Flutuação de kx entre estágios · Varley &amp; Gradwell</h3>
          <svg viewBox="0 0 100 100" role="img" aria-label="Flutuação da média de kx ao longo dos estágios">
            <line x1="8" y1="92" x2="92" y2="92" class="axis"/><line x1="8" y1="8" x2="8" y2="92" class="axis"/>
            <polyline [attr.points]="flutuacaoSvg()" class="fluctuation" />
            @for (fase of svc.factorAnalysis().porFase; track fase.codigoFase; let i = $index) {
              <circle [attr.cx]="flutuacaoX(i)" [attr.cy]="flutuacaoY(fase.mediaKx)" r="2" class="point"><title>{{ fase.codigoFase }} · média kx {{ fase.mediaKx.toFixed(4) }}</title></circle>
              <text [attr.x]="flutuacaoX(i)" y="98" text-anchor="middle">{{ fase.codigoFase }}</text>
            }
          </svg>
        </article>
        <div class="graph-grid">@for (fase of svc.factorAnalysis().porFase; track fase.codigoFase) {
          <article class="graph-card card-box" [class.critical]="fase.codigoFase === svc.factorAnalysis().faseCritica">
            <header><strong>{{ fase.codigoFase }}</strong><span>{{ fase.label }}</span></header>
            <svg viewBox="0 0 100 100" role="img" [attr.aria-label]="'Dispersão de kx em Ktotal para ' + fase.codigoFase">
              <line x1="8" y1="92" x2="92" y2="92" class="axis"/><line x1="8" y1="8" x2="8" y2="92" class="axis"/>
              <polyline [attr.points]="pontosSvg(fase.pontos)" class="fluctuation" />
              <line [attr.x1]="fase.lineSvgX1" [attr.y1]="fase.lineSvgY1" [attr.x2]="fase.lineSvgX2" [attr.y2]="fase.lineSvgY2" class="regression"/>
              @for (ponto of fase.pontos; track ponto.talhao) { <circle [attr.cx]="ponto.svgX" [attr.cy]="ponto.svgY" r="2.2" class="point"><title>{{ 'Talhão ' + ponto.talhao + ' · Ktotal ' + ponto.kTotal.toFixed(4) + ' · kx ' + ponto.kx.toFixed(4) }}</title></circle> }
              <text x="50" y="99" text-anchor="middle">Ktotal</text><text x="4" y="8" text-anchor="start">kx</text>
            </svg>
            <footer>r={{ fase.r | number:'1.3-3' }} · R²={{ fase.r2 | number:'1.3-3' }} · bᵢ={{ fase.bi | number:'1.3-3' }}</footer>
          </article>
        }</div>
        <p class="footnote">Cada ponto é um talhão; a linha mostra a regressão linear simples. A dispersão é resumida também pelo DP de kx na tabela.</p>
      </section>
    }
  `,
  styles: [`
    .analysis-panel { display:grid; gap:14px; } h2 { margin:0; font-size:18px; } h3 { margin:0 0 10px; font-size:14px; } p { margin:4px 0 0; color:var(--text-muted); font-size:12px; }
    .critical-banner { display:flex; align-items:center; gap:12px; flex-wrap:wrap; border:1px solid #e7c767; border-radius:10px; padding:12px 16px; background:#fff9e6; }
    .critical-banner span { color:#785b00; font-weight:700; } .critical-banner strong { font-size:22px; } .critical-banner small { color:var(--text-muted); }
    .empty-note { padding:14px; border:1px dashed var(--border-color); border-radius:8px; color:var(--text-muted); }
    .slope-list { display:grid; gap:7px; } .slope-row { display:grid; grid-template-columns:52px minmax(70px,1fr) 70px 120px; gap:10px; align-items:center; font-size:12px; }
    .slope-row.critical { color:#785b00; } .bar-track { height:12px; background:#eeeae0; border-radius:10px; overflow:hidden; }
    .bar-track i { display:block; height:100%; background:#2c7a49; border-radius:10px; min-width:1px; } .bar-track i.negative { background:#ba514c; }
    .graph-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(230px,1fr)); gap:12px; } .graph-card { min-width:0; }
    .graph-card.critical { border-color:#e7c767; } .graph-card header { display:flex; gap:8px; align-items:baseline; } .graph-card header span { color:var(--text-muted); font-size:11px; }
    svg { width:100%; height:180px; margin-top:6px; overflow:visible; } svg text { font-size:4px; fill:#68736a; } .axis { stroke:#b8b9b2; stroke-width:.6; }
    .regression { stroke:#bf7540; stroke-width:1.3; } .fluctuation { fill:none; stroke:#276b92; stroke-width:.8; stroke-dasharray:2 1; opacity:.7; } .point { fill:#276b92; opacity:.8; } .graph-card footer { text-align:center; font:11px monospace; color:var(--text-muted); }
    .footnote { color:var(--text-muted); font-size:11px; }
    @media(max-width:560px) { .slope-row { grid-template-columns:40px minmax(50px,1fr) 60px; } .slope-row small { display:none; } }
  `],
})
export class GraficosFatorComponent {
  public readonly svc = inject(LifeTableService);
  public pontosSvg(pontos: { svgX: number; svgY: number }[]): string {
    return pontos.map((ponto) => `${ponto.svgX},${ponto.svgY}`).join(' ');
  }
  public larguraBarra(value: number): number {
    const max = Math.max(0.01, ...this.svc.factorAnalysis().porFase.map((fase) => Math.abs(fase.bi)));
    return (Math.abs(value) / max) * 100;
  }
  public flutuacaoX(index: number): number {
    const n = this.svc.factorAnalysis().porFase.length;
    return n > 1 ? 8 + (index / (n - 1)) * 84 : 50;
  }
  public flutuacaoY(value: number): number {
    const values = this.svc.factorAnalysis().porFase.map((fase) => fase.mediaKx);
    const min = Math.min(...values, 0);
    const max = Math.max(...values, 1);
    return 92 - ((value - min) / (max - min || 1)) * 84;
  }
  public flutuacaoSvg(): string {
    return this.svc.factorAnalysis().porFase.map((fase, index) => `${this.flutuacaoX(index)},${this.flutuacaoY(fase.mediaKx)}`).join(' ');
  }
}

type RankingCriterio = 'podoler' | 'mix' | 'potencial' | 'determinacao';

@Component({
  selector: 'app-ranking-fator',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (svc.cenarioAtivo()) {
      <section class="ranking-panel">
        <header><h2>Ranking de criticidade por estágio</h2><p>Compare os estágios pelos quatro critérios do plano de testes.</p></header>
        <div class="criteria">
          <button [class.selected]="criterio() === 'podoler'" (click)="criterio.set('podoler')">Podoler &amp; Rogers · bᵢ + Varley &amp; Gradwell · |r|</button>
          <button [class.selected]="criterio() === 'mix'" (click)="criterio.set('mix')">Mortalidade indispensável · MIx</button>
          <button [class.selected]="criterio() === 'potencial'" (click)="criterio.set('potencial')">Potencial de aumento · 1/Sx</button>
          <button [class.selected]="criterio() === 'determinacao'" (click)="criterio.set('determinacao')">Determinação · R²</button>
        </div>
        <div class="podium">
          @for (item of ranking().slice(0, 3); track item.codigoFase; let i = $index) {
            <article [class.first]="i === 0"><span>{{ i + 1 }}º</span><strong>{{ item.codigoFase }}</strong><small>{{ item.label }}</small><b>{{ item.valor | number:'1.4-4' }}</b></article>
          }
        </div>
        <div class="card-box"><table class="data-table">
          <thead><tr><th>Posição</th><th>Estágio</th><th>Indicador</th><th class="num">Valor</th><th class="num">Participação no ranking</th></tr></thead>
          <tbody>@for (item of ranking(); track item.codigoFase; let i = $index) {
            <tr><td>{{ i + 1 }}º</td><th>{{ item.codigoFase }} · {{ item.label }}</th><td>{{ rotuloIndicador() }}</td><td class="num mono">{{ item.valor | number:'1.4-4' }}</td><td class="num">{{ item.score | number:'1.0-0' }}%</td></tr>
          }</tbody>
        </table></div>
        @if (ranking().length) { <p class="recommendation"><strong>Prioridade de monitoramento:</strong> {{ ranking()[0].label }}. O estágio aparece em primeiro lugar pelo critério selecionado; interprete o resultado junto às condições de campo e ao tamanho amostral (n={{ svc.factorAnalysis().n }}).</p> }
      </section>
    }
  `,
  styles: [`
    .ranking-panel { display:grid; gap:14px; } h2 { margin:0; font-size:18px; } p { margin:4px 0 0; color:var(--text-muted); font-size:12px; }
    .criteria { display:flex; flex-wrap:wrap; gap:8px; } .criteria button { border:1px solid var(--border-color); background:white; border-radius:8px; padding:9px 12px; cursor:pointer; }
    .criteria button.selected { background:#edf5ed; border-color:#2c7a49; color:#205c36; font-weight:700; }
    .podium { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); align-items:end; gap:10px; } .podium article { display:grid; gap:4px; text-align:center; padding:14px 8px; border:1px solid var(--border-color); border-radius:10px; min-height:90px; }
    .podium article.first { min-height:112px; background:#fff9e6; border-color:#e7c767; } .podium span { color:var(--text-muted); font-size:12px; } .podium strong { font-size:18px; } .podium small { color:var(--text-muted); } .podium b { font:13px monospace; }
    .recommendation { padding:12px; border-left:3px solid #2c7a49; background:#f5f8f3; color:var(--text-main); line-height:1.5; }
    @media(max-width:620px) { .podium { grid-template-columns:1fr; } }
  `],
})
export class RankingFatorComponent {
  public readonly svc = inject(LifeTableService);
  public readonly criterio = signal<RankingCriterio>('podoler');

  public readonly ranking = computed(() => {
    const fator = this.svc.factorAnalysis().porFase;
    const media = this.svc.meanLifeTable().linhas;
    const indicador = (codigo: string, bi: number, r: number, r2: number): number => {
      const linha = media.find((item) => item.codigoFase === codigo);
      switch (this.criterio()) {
        case 'podoler': return bi + Math.abs(r);
        case 'mix': return linha?.MIx ?? 0;
        case 'potencial': return linha && linha.Sx > 0 ? 1 / linha.Sx : 0;
        case 'determinacao': return r2;
      }
    };
    const ordered = fator.map((item) => ({ codigoFase: item.codigoFase, label: item.label,
      valor: indicador(item.codigoFase, item.bi, item.r, item.r2), score: 0 }))
      .sort((a, b) => b.valor - a.valor);
    ordered.forEach((item, index) => { item.score = ordered.length ? ((ordered.length - index) / ordered.length) * 100 : 0; });
    return ordered;
  });

  public rotuloIndicador(): string {
    return ({ podoler: 'bᵢ + |r|', mix: 'MIx', potencial: '1/Sx', determinacao: 'R²' } as const)[this.criterio()];
  }
}
