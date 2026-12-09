// Cobre: RF004, RF005, RN005, RN006, RN007
import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LifeTableService } from '../../life-table.service';
import { CenarioAnalitico } from '../../life-table.models';
import { computeAllPlotLifeTables } from '../../life-table.math';
import { computeFactorAnalysis } from '../../factor-analysis.math';

@Component({
  selector: 'app-cenarios-analiticos',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="cenarios-panel card-box">
      <div class="header-row">
        <h2>📋 Central de Cenários</h2>
        <input type="text" class="search-input" placeholder="🔍 Buscar cenário..."
          [(ngModel)]="filtro" />
      </div>

      @for (cenario of cenariosFiltrados(); track cenario.id) {
        <div class="cenario-row" [class.ativo]="cenario.ativo" [class.expandido]="expandidoId() === cenario.id">
          <div class="cenario-header" (click)="toggleExpandido(cenario.id)">
            <span class="indicator" [class.on]="cenario.ativo">●</span>
            <div class="info">
              @if (editandoId() === cenario.id) {
                <div class="edit-fields" (click)="$event.stopPropagation()">
                  <input type="text" [(ngModel)]="editNome" class="edit-inline" aria-label="Nome do cenário" />
                  <input type="text" [(ngModel)]="editUsuario" class="edit-inline" aria-label="Responsável" />
                  <input type="datetime-local" [(ngModel)]="editCriadoEm" class="edit-inline small" aria-label="Data e hora" />
                  <textarea [(ngModel)]="editObservacoes" class="edit-inline edit-observacoes" aria-label="Observações"
                    placeholder="Observações"></textarea>
                </div>
              } @else {
                <strong>{{ cenario.nome }}</strong>
                <small>{{ cenario.usuarioNome }} · {{ cenario.culturaNome }} × {{ cenario.pragaNome }}</small>
              }
            </div>
            <div class="meta">
              <span class="mono">{{ cenario.numTalhoes }}T × {{ cenario.numAmostrasPorTalhao }}A</span>
              <small>{{ cenario.criadoEm | date:'dd/MM/yyyy HH:mm' }}</small>
            </div>
            <div class="actions" (click)="$event.stopPropagation()">
              @if (editandoId() === cenario.id) {
                <button class="btn btn-primary" (click)="salvarEdicao(cenario)">Salvar</button>
                <button class="btn" (click)="editandoId.set(null)">Cancelar</button>
              } @else {
                <button class="btn btn-primary" (click)="abrirColeta(cenario)">Abrir Coleta</button>
                <button class="btn" (click)="iniciarEdicao(cenario)">✏️</button>
                <button class="btn" (click)="svc.duplicarCenario(cenario.id)">📋</button>
                <button class="btn btn-danger" (click)="svc.excluirCenario(cenario.id)"
                  [disabled]="svc.salvando()" aria-label="Excluir cenário">🗑️</button>
              }
            </div>
          </div>
          @if (expandidoId() === cenario.id) {
            <div class="cenario-detalhe">
              <div class="detail-grid">
                <div><label>ID</label><span class="mono">{{ cenario.id }}</span></div>
                <div><label>Observações</label><span>{{ cenario.observacoes || '—' }}</span></div>
                <div><label>Fases</label><span>{{ cenario.fases.length }} estágios</span></div>
                <div><label>Total pontos</label><span class="mono">{{ cenario.numTalhoes * cenario.numAmostrasPorTalhao }}</span></div>
                <div><label>Estágio crítico · Podoler &amp; Rogers</label><span>{{ estagioCritico(cenario) }}</span></div>
              </div>
              @if (cenario.talhoes.length > 0) {
                <table class="data-table">
                  <thead><tr><th>Talhão</th>
                    @for (fase of cenario.fases; track fase.codigoFase) { <th class="num">{{ fase.codigoFase }}</th> }
                  </tr></thead>
                  <tbody>
                    @for (talhao of cenario.talhoes; track talhao.numeroTalhao) {
                      <tr><td>{{ talhao.nome }}</td>
                        @for (fase of cenario.fases; track fase.codigoFase) {
                          <td class="num mono">{{ somaFase(talhao, fase.codigoFase) }}</td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              }
            </div>
          }
        </div>
      }

      @if (cenariosFiltrados().length === 0) {
        <p class="empty">Nenhum cenário encontrado.</p>
      }
    </div>
  `,
  styles: [`
    .cenarios-panel { margin-top: 16px; }
    .header-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;
      h2 { margin: 0; font-size: 16px; }
    }
    .search-input { padding: 6px 10px; border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-size: 13px; width: 240px; }
    .cenario-row { border: 1px solid var(--border-color); border-radius: var(--radius-sm); margin-bottom: 8px; overflow: hidden;
      &.ativo { border-left: 3px solid var(--accent-primary); }
    }
    .cenario-header { display: flex; align-items: center; gap: 12px; padding: 10px 14px; cursor: pointer; transition: background 0.1s;
      &:hover { background: #f8f6f0; }
    }
    .indicator { font-size: 10px; color: #ccc; &.on { color: var(--accent-primary); } }
    .info { flex: 1; display: flex; flex-direction: column; gap: 2px;
      strong { font-size: 13px; }
      small { font-size: 11px; color: var(--text-muted); }
    }
    .meta { text-align: right; font-size: 12px; display: flex; flex-direction: column; gap: 2px;
      small { color: var(--text-muted); font-size: 10px; }
    }
    .actions { display: flex; gap: 4px; }
    .edit-inline { padding: 4px 8px; border: 1px solid var(--accent-primary); border-radius: 4px; font-size: 13px;
      &.small { font-size: 12px; }
    }
    .edit-fields { display: grid; grid-template-columns: repeat(2, minmax(120px, 1fr)); gap: 4px; }
    .edit-observacoes { min-height: 32px; resize: vertical; font: inherit; }
    .cenario-detalhe { padding: 12px 14px; background: #fafaf6; border-top: 1px solid var(--border-color); }
    .detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px;
      label { font-size: 10px; text-transform: uppercase; color: var(--text-muted); font-weight: 700; display: block; }
      span { font-size: 13px; }
    }
    .empty { text-align: center; color: var(--text-muted); padding: 20px; }
  `],
})
export class CenariosAnaliticosComponent {
  public readonly svc = inject(LifeTableService);

  public readonly expandidoId = signal<string | null>(null);
  public readonly editandoId = signal<string | null>(null);
  public filtro = '';
  public editNome = '';
  public editUsuario = '';
  public editCriadoEm = '';
  public editObservacoes = '';

  public cenariosFiltrados(): CenarioAnalitico[] {
    const f = this.filtro.toLowerCase();
    return this.svc.cenarios().filter(
      (c) =>
        !f ||
        c.nome.toLowerCase().includes(f) ||
        c.usuarioNome.toLowerCase().includes(f) ||
        (c.culturaNome ?? '').toLowerCase().includes(f) ||
        (c.pragaNome ?? '').toLowerCase().includes(f),
    );
  }

  public toggleExpandido(id: string): void {
    this.expandidoId.set(this.expandidoId() === id ? null : id);
  }

  public iniciarEdicao(cenario: CenarioAnalitico): void {
    this.editandoId.set(cenario.id);
    this.editNome = cenario.nome;
    this.editUsuario = cenario.usuarioNome;
    this.editCriadoEm = this.paraDataHoraLocal(cenario.criadoEm);
    this.editObservacoes = cenario.observacoes ?? '';
  }

  public async salvarEdicao(cenario: CenarioAnalitico): Promise<void> {
    await this.svc.atualizarMetadadosCenario(cenario.id, {
      nome: this.editNome,
      usuarioNome: this.editUsuario,
      // O banco usa timestamp sem fuso; manter a hora local evita deslocá-la
      // ao serializar datetime-local como UTC antes do UPDATE.
      criadoEm: this.editCriadoEm || cenario.criadoEm,
      observacoes: this.editObservacoes.trim() || null,
    });
    this.editandoId.set(null);
  }

  private paraDataHoraLocal(valor: string): string {
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return '';
    return new Date(data.getTime() - data.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  }

  public abrirColeta(cenario: CenarioAnalitico): void {
    this.svc.ativarCenario(cenario, true);
  }

  public somaFase(talhao: { contagens: Record<string, number[]> }, codigoFase: string): number {
    return (talhao.contagens[codigoFase] ?? []).reduce((a, v) => a + (Number(v) || 0), 0);
  }

  public estagioCritico(cenario: CenarioAnalitico): string {
    const tabelas = computeAllPlotLifeTables(cenario.talhoes, cenario.fases);
    const codigo = computeFactorAnalysis(tabelas, cenario.fases).faseCritica;
    return cenario.fases.find((fase) => fase.codigoFase === codigo)?.label ?? 'Indeterminado';
  }
}

