// Entrega 2: matriz de k, correlação/regressão, ANOVA e gráficos do fator-chave.
import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LifeTableService } from '../../life-table.service';
import { FactorStageResult } from '../../factor-analysis.math';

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
                <tr><th>{{ talhao.nomeTalhao }}</th>
                  @for (fase of cenario.fases; track fase.codigoFase) { @if (!fase.isTerminal) {
                    <td class="num mono">{{ valorKx(talhao.linhas, fase.codigoFase) | number:'1.4-4' }}</td>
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
    .total-col { background:#f5f4ee; font-weight:700; } .footnote { color:var(--text-muted); font-size:11px; }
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
}

@Component({
  selector: 'app-correlacao-fator',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (svc.cenarioAtivo()) {
      <section class="analysis-panel">
        <header><h2>Correlação de Pearson e regressão por estágio</h2><p>Relação entre kx do estágio e Ktotal de cada talhão.</p></header>
        <div class="table-scroll card-box"><table class="data-table">
          <thead><tr><th>Estágio</th><th class="num">n</th><th class="num">r</th><th class="num">t</th><th class="num">p (bilateral)</th><th class="num">R²</th><th class="num">bᵢ</th><th class="num">EP(bᵢ)</th><th>Interpretação (α=0,05)</th></tr></thead>
          <tbody>@for (fase of svc.factorAnalysis().porFase; track fase.codigoFase) {
            <tr [class.critical-row]="fase.codigoFase === svc.factorAnalysis().faseCritica">
              <th>{{ fase.codigoFase }} <small>{{ fase.label }}</small></th><td class="num">{{ svc.factorAnalysis().n }}</td>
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
          <div class="critical-banner"><span>Estágio crítico estimado</span><strong>{{ critica }}</strong><small>Maior inclinação positiva bᵢ entre os estágios analisáveis.</small></div>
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
        <div class="graph-grid">@for (fase of svc.factorAnalysis().porFase; track fase.codigoFase) {
          <article class="graph-card card-box" [class.critical]="fase.codigoFase === svc.factorAnalysis().faseCritica">
            <header><strong>{{ fase.codigoFase }}</strong><span>{{ fase.label }}</span></header>
            <svg viewBox="0 0 100 100" role="img" [attr.aria-label]="'Dispersão de kx em Ktotal para ' + fase.codigoFase">
              <line x1="8" y1="92" x2="92" y2="92" class="axis"/><line x1="8" y1="8" x2="8" y2="92" class="axis"/>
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
    .regression { stroke:#bf7540; stroke-width:1.3; } .point { fill:#276b92; opacity:.8; } .graph-card footer { text-align:center; font:11px monospace; color:var(--text-muted); }
    .footnote { color:var(--text-muted); font-size:11px; }
    @media(max-width:560px) { .slope-row { grid-template-columns:40px minmax(50px,1fr) 60px; } .slope-row small { display:none; } }
  `],
})
export class GraficosFatorComponent {
  public readonly svc = inject(LifeTableService);
  public larguraBarra(value: number): number {
    const max = Math.max(0.01, ...this.svc.factorAnalysis().porFase.map((fase) => Math.abs(fase.bi)));
    return (Math.abs(value) / max) * 100;
  }
}
