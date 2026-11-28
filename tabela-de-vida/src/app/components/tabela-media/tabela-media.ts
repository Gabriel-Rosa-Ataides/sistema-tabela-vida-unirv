// Cobre: RF010, RF011, RN017, RNF006
import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LifeTableService } from '../../life-table.service';

@Component({
  selector: 'app-tabela-media',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (svc.cenarioAtivo(); as cenario) {
      <div class="tm-panel">
        <h2>📈 Tabela Média ({{ svc.meanLifeTable().numTalhoes }} talhões)</h2>

        <div class="summary-cards">
          <div class="card-box kpi"><label>L₀ Médio</label><span class="mono">{{ svc.meanLifeTable().L0Medio | number:'1.2-2' }}</span></div>
          <div class="card-box kpi"><label>Lf Médio</label><span class="mono">{{ svc.meanLifeTable().LfinalMedio | number:'1.2-2' }}</span></div>
          <div class="card-box kpi"><label>Mortalidade Média</label><span class="mono">{{ svc.meanLifeTable().mortalidadeTotalMedia | number:'1.2-2' }}%</span></div>
          <div class="card-box kpi"><label>K total Médio</label><span class="mono">{{ svc.meanLifeTable().kTotalMedio | number:'1.4-4' }}</span></div>
          <div class="card-box kpi"><label>Sobrevivência</label><span class="mono">{{ svc.meanLifeTable().sobrevivenciaGlobal | number:'1.2-2' }}%</span></div>
          @if (svc.meanLifeTable().faseMaiorKMedio) {
            <div class="card-box kpi kpi-gold"><label>Fator-chave</label><span class="mono">{{ svc.meanLifeTable().faseMaiorKMedio }}</span></div>
          }
          @if (svc.meanLifeTable().faseMaiorMI) {
            <div class="card-box kpi kpi-gold"><label>Maior MIx</label><span class="mono">{{ svc.meanLifeTable().faseMaiorMI }}</span></div>
          }
        </div>

        <div class="card-box">
          <table class="data-table">
            <thead>
              <tr>
                <th>Fase</th>
                <th class="num">Lx̄</th>
                <th class="num">dx̄</th>
                <th class="num">σ(Lx)</th>
                <th class="num">lx</th>
                <th class="num">100qx</th>
                <th class="num">100rx</th>
                <th class="num">Sx</th>
                <th class="num">kx</th>
                <th class="num">MIx</th>
                <th class="num">%MIx</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (linha of svc.meanLifeTable().linhas; track linha.codigoFase) {
                <tr [class.terminal]="linha.isTerminal">
                  <td><span class="fase-label">{{ linha.codigoFase }}</span></td>
                  <td class="num mono">{{ linha.LxMedio | number:'1.2-2' }}</td>
                  <td class="num mono">{{ linha.isTerminal ? '—' : (linha.dxMedio | number:'1.2-2') }}</td>
                  <td class="num mono">{{ linha.desvioPadraoLx | number:'1.2-2' }}</td>
                  <td class="num mono">{{ linha.lx | number:'1.4-4' }}</td>
                  <td class="num mono">{{ linha.isTerminal ? '—' : (linha.q100x | number:'1.4-4') }}</td>
                  <td class="num mono">{{ linha.isTerminal ? '—' : (linha.r100x | number:'1.4-4') }}</td>
                  <td class="num mono">{{ linha.isTerminal ? '—' : (linha.Sx | number:'1.4-4') }}</td>
                  <td class="num mono">{{ linha.isTerminal ? '—' : (linha.kx | number:'1.4-4') }}</td>
                  <td class="num mono">{{ linha.isTerminal ? '—' : (linha.MIx | number:'1.4-4') }}</td>
                  <td class="num mono">{{ linha.isTerminal ? '—' : (linha.percentualMIx | number:'1.4-4') }}%</td>
                  <td>
                    @if (!linha.isTerminal && linha.codigoFase === svc.meanLifeTable().faseMaiorKMedio) {
                      <span class="badge badge-gold">Fator-chave</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr>
                <td colspan="8" style="text-align:right; font-weight:700;">K total médio =</td>
                <td class="num mono" style="font-weight:700;">{{ svc.meanLifeTable().kTotalMedio | number:'1.4-4' }}</td>
                <td colspan="3"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    }
  `,
  styles: [`
    h2 { margin: 0 0 14px; font-size: 16px; }
    .summary-cards { display: flex; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
    .kpi { text-align: center; padding: 10px 16px; min-width: 100px;
      label { display: block; font-size: 10px; text-transform: uppercase; color: var(--text-muted); font-weight: 700; margin-bottom: 4px; }
      span { font-size: 18px; font-weight: 700; }
      &.kpi-gold { border-color: var(--accent-gold); background: var(--accent-gold-bg); }
    }
    .fase-label { font-weight: 700; }
    tr.terminal td { color: var(--text-muted); font-style: italic; }
  `],
})
export class TabelaMediaComponent {
  public readonly svc = inject(LifeTableService);
}

