// Cobre: RF001, RF002, RF003, RN001, RN009
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelecaoContextService } from '../../selecao-context.service';
import { LifeTableService } from '../../life-table.service';
import { CulturaInfo, PragaInfo } from '../../culturas-pragas.models';

@Component({
  selector: 'app-tela-inicial-selecao',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="wizard card-box">
      <h2>🌾 Novo Cenário Analítico</h2>
      <div class="steps-bar">
        <span [class.active]="etapa() >= 1">1. Cultura</span>
        <span [class.active]="etapa() >= 2">2. Praga</span>
        <span [class.active]="etapa() >= 3">3. Configurar</span>
      </div>

      @if (etapa() === 1) {
        <div class="step-content">
          <p>Selecione a cultura agrícola:</p>
          <div class="grid-cards">
            @for (cultura of ctx.culturas(); track cultura.id) {
              <button class="card-option" [class.selected]="ctx.culturaAtivaId() === cultura.id"
                (click)="selecionarCultura(cultura)">
                <img class="catalog-image" [src]="cultura.imagem" [alt]="cultura.nome" loading="eager" />
                <strong>{{ cultura.nome }}</strong>
                <small><em>{{ cultura.nomeCientifico }}</em> · {{ cultura.familia }}</small>
                <span class="badge badge-active">{{ cultura.pragas.length }} pragas</span>
              </button>
            }
          </div>
          <button class="btn btn-primary" [disabled]="!ctx.culturaAtivaId()" (click)="etapa.set(2)">Próximo →</button>
        </div>
      }

      @if (etapa() === 2) {
        <div class="step-content">
          <p>Selecione a praga alvo de <strong>{{ ctx.culturaSelecionada()?.nome }}</strong>:</p>
          <div class="grid-cards">
            @for (praga of ctx.culturaSelecionada()?.pragas ?? []; track praga.id) {
              <button class="card-option" [class.selected]="ctx.pragaAtivaId() === praga.id"
                (click)="selecionarPraga(praga)">
                <img class="catalog-image pest" [src]="praga.imagem" [alt]="praga.nomeComum" loading="eager" />
                <strong>{{ praga.nomeComum }}</strong>
                <small><em>{{ praga.nomeCientifico }}</em></small>
                <small>{{ praga.ordem }}</small>
                <span class="fases-preview">{{ praga.fasesSugeridas.join(' → ') }}</span>
              </button>
            }
          </div>
          <div class="step-actions">
            <button class="btn" (click)="etapa.set(1)">← Voltar</button>
            <button class="btn btn-primary" [disabled]="!ctx.pragaAtivaId()" (click)="prepararConfiguracao()">Próximo →</button>
          </div>
        </div>
      }

      @if (etapa() === 3) {
        <div class="step-content">
          <p>Configure o cenário para <strong>{{ ctx.culturaSelecionada()?.nome }}</strong> ×
            <strong>{{ ctx.pragaSelecionada()?.nomeComum }}</strong>:</p>
          <p class="form-help">Este formulário cria um novo cenário. Para alterar o nome de um cenário existente, use ✏️ na Central de Cenários.</p>
          <div class="form-grid">
            <label>Nome do cenário
              <input type="text" [(ngModel)]="nome" required placeholder="Digite o nome do novo cenário" />
              @if (!nome.trim()) {
                <small role="status">Preencha o nome do cenário para criar a planilha.</small>
              }
            </label>
            <label>Responsável
              <input type="text" [(ngModel)]="usuario" />
            </label>
            <label>Área experimental
              <select [(ngModel)]="areaId">
                @for (area of ctx.areasUnirv(); track area.id) {
                  <option [value]="area.id">{{ area.nomeCurto }} ({{ area.areaHa }} ha)</option>
                }
              </select>
            </label>
            <label>Talhões (T: 2–50)
              <input type="number" [(ngModel)]="numTalhoes" min="2" max="50" />
            </label>
            <label>Amostras/talhão (A: 1–100)
              <input type="number" [(ngModel)]="numAmostras" min="1" max="100" />
            </label>
            <label>Observações
              <textarea [(ngModel)]="observacoes" rows="2"></textarea>
            </label>
          </div>
          <div class="resumo">
            📊 Total: <strong>{{ numTalhoes }}T × {{ numAmostras }}A = {{ numTalhoes * numAmostras }}</strong> pontos amostrais
            · <strong>{{ numTalhoes * numAmostras * (ctx.pragaSelecionada()?.fasesSugeridas?.length ?? 6) }}</strong> células
          </div>
          @if (!dimensionamentoValido()) {
            <p role="status">Informe de 2 a 50 talhões e de 1 a 100 amostras por talhão, usando números inteiros.</p>
          }
          <div class="step-actions">
            <button class="btn" (click)="etapa.set(2)">← Voltar</button>
            <button class="btn btn-gold" (click)="criar('demo')" [disabled]="svc.salvando() || !nome.trim() || !dimensionamentoValido()">🎲 Dados Demo</button>
            <button class="btn btn-primary" (click)="criar('zerado')" [disabled]="svc.salvando() || !nome.trim() || !dimensionamentoValido()">📋 Planilha Zerada</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .wizard { margin-bottom: 20px; }
    .form-help { font-size: 12px; color: var(--text-muted); }
    h2 { margin: 0 0 12px; font-size: 18px; }
    .steps-bar { display: flex; gap: 16px; margin-bottom: 16px; font-size: 13px; color: var(--text-muted);
      span.active { color: var(--accent-primary); font-weight: 700; } }
    .grid-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; margin-bottom: 14px; }
    .card-option { text-align: left; padding: 10px 12px; border: 1px solid var(--border-color); border-radius: var(--radius-sm);
      background: #fff; cursor: pointer; display: flex; flex-direction: column; gap: 3px; transition: border-color 0.15s;
      &:hover { border-color: var(--accent-primary); }
      &.selected { border-color: var(--accent-primary); background: #f0f7f0; }
      strong { font-size: 14px; }
      small { font-size: 11px; color: var(--text-muted); }
    }
    .catalog-image { width: 100%; height: 110px; object-fit: cover; border-radius: 5px; margin-bottom: 5px; background: #f2f2ec;
      &.pest { height: 125px; }
    }
    .fases-preview { font-size: 10px; color: var(--accent-gold); margin-top: 4px; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px;
      label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 600; color: var(--text-muted); }
      input, select, textarea { padding: 7px 10px; border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-size: 13px; }
    }
    .resumo { padding: 10px; background: #f8f6f0; border-radius: var(--radius-sm); font-size: 13px; margin-bottom: 14px; }
    .step-actions { display: flex; gap: 8px; }
  `],
})
export class TelaInicialSelecaoComponent {
  public readonly ctx = inject(SelecaoContextService);
  public readonly svc = inject(LifeTableService);

  public readonly etapa = signal(1);
  public nome = '';
  private ultimoNomeSugerido = '';
  public usuario = 'Eng. Agr. Dr. Sérgio';
  public areaId = '';
  public numTalhoes = 10;
  public numAmostras = 10;
  public observacoes = '';

  public selecionarCultura(cultura: CulturaInfo): void {
    this.ctx.selecionarCultura(cultura.id);
  }

  public selecionarPraga(praga: PragaInfo): void {
    this.ctx.selecionarPraga(praga.id);
    if (!this.areaId && this.ctx.areasUnirv().length > 0) {
      this.areaId = this.ctx.areasUnirv()[0].id;
    }
  }

  public prepararConfiguracao(): void {
    const praga = this.ctx.pragaSelecionada();
    const cultura = this.ctx.culturaSelecionada();
    if (!praga || !cultura) return;
    if (!this.nome.trim() || this.nome === this.ultimoNomeSugerido) {
      const base = `Cenário ${cultura.nome} - ${praga.nomeComum}`;
      const nomes = new Set(this.svc.cenarios().map((cenario) => cenario.nome.trim().toLocaleLowerCase('pt-BR')));
      let sugestao = base;
      let numero = 2;
      while (nomes.has(sugestao.toLocaleLowerCase('pt-BR'))) sugestao = `${base} (${numero++})`;
      this.nome = sugestao;
      this.ultimoNomeSugerido = sugestao;
    }
    this.etapa.set(3);
  }

  public dimensionamentoValido(): boolean {
    return Number.isInteger(this.numTalhoes) && this.numTalhoes >= 2 && this.numTalhoes <= 50 &&
      Number.isInteger(this.numAmostras) && this.numAmostras >= 1 && this.numAmostras <= 100;
  }

  public async criar(modo: 'demo' | 'zerado'): Promise<void> {
    const praga = this.ctx.pragaSelecionada();
    if (!praga || !this.nome.trim() || !this.dimensionamentoValido() || this.svc.salvando()) return;
    const criado = await this.svc.criarCenario({
      nome: this.nome.trim(),
      usuarioNome: this.usuario,
      culturaId: praga.culturaId,
      pragaId: praga.id,
      areaExperimentalId: this.areaId || undefined,
      numTalhoes: this.numTalhoes,
      numAmostrasPorTalhao: this.numAmostras,
      modo,
      observacoes: this.observacoes || undefined,
      fases: praga.fasesSugeridas,
      ativo: true,
    });
    if (criado) {
      this.etapa.set(1);
      this.nome = '';
      this.ultimoNomeSugerido = '';
    }
  }
}

