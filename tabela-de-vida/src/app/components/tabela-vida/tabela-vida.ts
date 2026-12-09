// Cobre: RF010, RF011, RN010, RN015, RN016, RNF006
import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { LifeTableService } from '../../life-table.service';

@Component({
  selector: 'app-tabela-vida',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    @if (svc.cenarioAtivo(); as cenario) {
      <div class="tv-panel">
        <div class="tv-header">
          <h2>📊 Tabela de Vida por Talhão</h2>
          <div class="tv-controls">
            <label class="toggle-label">
              <input type="checkbox" [checked]="svc.useSpreadsheet100rx()"
                (change)="svc.setUseSpreadsheet100rx(!svc.useSpreadsheet100rx())" />
              Modo planilha (100rx)
            </label>
            <select [value]="svc.talhaoSelecionadoNumero()"
              (change)="svc.selecionarTalhao(+$any($event.target).value)">
              @for (t of cenario.talhoes; track t.numeroTalhao) {
                <option [value]="t.numeroTalhao">{{ t.nome }}</option>
              }
            </select>
          </div>
        </div>

        <p class="mode-explanation" role="status">
          @if (svc.useSpreadsheet100rx()) {
            Modo planilha encadeada: cálculo pela coorte normalizada. Os valores podem coincidir com o modo ecológico.
          } @else {
            Modo ecológico: 100rx = 100 × dx / L₀ do talhão.
          }
        </p>

        @if (tabelaAtual(); as tabela) {
          <div class="summary-cards">
            <div class="card-box kpi">
              <label>L₀</label>
              <span class="mono">{{ tabela.L0 }}</span>
            </div>
            <div class="card-box kpi">
              <label>Sobreviventes (Lf)</label>
              <span class="mono">{{ tabela.Lfinal }}</span>
            </div>
            <div class="card-box kpi">
              <label>Mortalidade</label>
              <span class="mono">{{ tabela.mortalidadeTotalPercentual | number:'1.2-2' }}%</span>
            </div>
            <div class="card-box kpi">
              <label>Total de mortos (Σdx)</label>
              <span class="mono">{{ tabela.totalMortos }}</span>
            </div>
            <div class="card-box kpi">
              <label>K total</label>
              <span class="mono">{{ tabela.kTotal | number:'1.4-4' }}</span>
            </div>
            @if (tabela.faseMaiorK) {
              <div class="card-box kpi kpi-gold">
                <label>Fator-chave</label>
                <span class="mono">{{ tabela.faseMaiorK }}</span>
              </div>
            }
          </div>

          <div class="card-box">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Fase</th>
                  <th class="num">Σ</th>
                  <th class="num">Lx</th>
                  <th class="num">dx</th>
                  <th class="num">lx</th>
                  <th class="num">100qx</th>
                  <th class="num">100rx</th>
                  <th class="num">Sx</th>
                  <th class="num">kx</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (linha of tabela.linhas; track linha.codigoFase) {
                  <tr [class.terminal]="linha.isTerminal">
                    <td><span class="fase-label">{{ linha.codigoFase }}</span> <small>{{ linha.label }}</small></td>
                    <td class="num mono">{{ linha.soma }}</td>
                    <td class="num mono">{{ linha.Lx }}</td>
                    <td class="num mono">{{ linha.isTerminal ? '—' : linha.dx }}</td>
                    <td class="num mono">{{ linha.lx | number:'1.4-4' }}</td>
                    <td class="num mono">{{ linha.isTerminal ? '—' : (linha.q100x | number:'1.4-4') }}</td>
                    <td class="num mono">{{ linha.isTerminal ? '—' : (linha.r100x | number:'1.4-4') }}</td>
                    <td class="num mono">{{ linha.isTerminal ? '—' : (linha.Sx | number:'1.4-4') }}</td>
                    <td class="num mono">{{ linha.isTerminal ? '—' : (linha.kx | number:'1.4-4') }}</td>
                    <td>
                      @if (!linha.isTerminal && linha.codigoFase === tabela.faseMaiorK) {
                        <span class="badge badge-gold">Maior k</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="8" style="text-align:right; font-weight:700;">K total =</td>
                  <td class="num mono" style="font-weight:700;">{{ tabela.kTotal | number:'1.4-4' }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .tv-panel { }
    .mode-explanation { font-size: 12px; color: var(--text-muted); margin: 0 0 12px; }
    .tv-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;
      h2 { margin: 0; font-size: 16px; } }
    .tv-controls { display: flex; align-items: center; gap: 12px;
      select { padding: 5px 8px; border: 1px solid var(--border-color); border-radius: 4px; font-size: 13px; } }
    .toggle-label { font-size: 12px; display: flex; align-items: center; gap: 5px; cursor: pointer; }
    .summary-cards { display: flex; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
    .kpi { text-align: center; padding: 10px 16px; min-width: 100px;
      label { display: block; font-size: 10px; text-transform: uppercase; color: var(--text-muted); font-weight: 700; margin-bottom: 4px; }
      span { font-size: 20px; font-weight: 700; }
      &.kpi-gold { border-color: var(--accent-gold); background: var(--accent-gold-bg); }
    }
    .fase-label { font-weight: 700; }
    small { font-size: 11px; color: var(--text-muted); margin-left: 4px; }
    tr.terminal td { color: var(--text-muted); font-style: italic; }
  `],
})
export class TabelaVidaComponent {
  public readonly svc = inject(LifeTableService);

  public readonly tabelaAtual = computed(() => {
    const tabelas = this.svc.plotLifeTables();
    const num = this.svc.talhaoSelecionadoNumero();
    return tabelas.find((t) => t.numeroTalhao === num) ?? tabelas[0] ?? null;
  });
}

