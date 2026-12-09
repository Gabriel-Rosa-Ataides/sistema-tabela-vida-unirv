// Cobre: RF006, RF007, RF008, RF009, RN009, RN010, RN011, RN012, RN014
import { Component, computed, effect, inject, signal, OnDestroy, AfterViewInit, ElementRef, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LifeTableService } from '../../life-table.service';
import { SelecaoContextService } from '../../selecao-context.service';
import { UnirvExperimentalArea } from '../../culturas-pragas.models';
import { ModoImportacao } from '../../life-table.models';
import * as L from 'leaflet';
import { planilhaParaTextoTabular } from '../../spreadsheet-import';

@Component({
  selector: 'app-coleta-dados',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (svc.cenarioAtivo(); as cenario) {
      <div class="coleta-layout">
        <div class="coleta-top">
          <h2>🔬 Coleta de Dados — {{ cenario.nome }}</h2>
          <div class="toolbar">
            <div class="talhao-selector">
              @for (t of cenario.talhoes; track t.numeroTalhao) {
                <button class="btn" [class.btn-primary]="svc.talhaoSelecionadoNumero() === t.numeroTalhao"
                  (click)="svc.selecionarTalhao(t.numeroTalhao)">T{{ t.numeroTalhao }}</button>
              }
            </div>
            <div class="actions-bar">
              <button class="btn" (click)="svc.addPlot()" [disabled]="cenario.talhoes.length >= 50">+ Talhão</button>
              <button class="btn btn-danger" (click)="svc.removePlot(svc.talhaoSelecionadoNumero())"
                [disabled]="cenario.talhoes.length <= 2">− Talhão</button>
              <button class="btn btn-gold" (click)="mostrarImportModal.set(true)">📥 Importar</button>
            </div>
          </div>
        </div>

        @if (talhaoAtual(); as talhao) {
          <div class="coleta-body">
            <div class="matrix-panel card-box">
              <div class="matrix-header">
                <h3>{{ talhao.nome }} — Matriz Fases × Amostras</h3>
                <div class="fase-toolbar">
                  <input type="text" [(ngModel)]="novaFaseNome" placeholder="Nome da fase..." class="fase-input" />
                  <button class="btn" (click)="adicionarFase()" [disabled]="!novaFaseNome.trim()">+ Fase</button>
                </div>
              </div>
              <div class="matrix-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Fase</th>
                      @for (a of talhao.amostras; track a.indiceAmostra) {
                        <th class="num">A{{ a.indiceAmostra + 1 }}</th>
                      }
                      <th class="num sum-col">Σ</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (fase of cenario.fases; track fase.codigoFase) {
                      <tr>
                        <td><span class="fase-label">{{ fase.codigoFase }}</span></td>
                        @for (a of talhao.amostras; track a.indiceAmostra) {
                          <td class="num">
                            <input type="number" class="cell-input mono"
                              [value]="getCellValue(talhao, fase.codigoFase, a.indiceAmostra)"
                              (input)="onCellChange($event, talhao.numeroTalhao, fase.codigoFase, a.indiceAmostra, false)"
                              (change)="onCellChange($event, talhao.numeroTalhao, fase.codigoFase, a.indiceAmostra)"
                              min="0" />
                          </td>
                        }
                        <td class="num sum-col mono">{{ somaFase(talhao, fase.codigoFase) }}</td>
                        <td>
                          @if (cenario.fases.length > 2) {
                            <button class="btn-icon" title="Remover fase" (click)="svc.removeStage(fase.codigoFase)">×</button>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <div class="map-panel card-box">
              <h3>🗺️ Mapa de Coleta</h3>
              <button class="btn map-move-toggle" (click)="verAreasUnirv()">Ver 4 Áreas UniRV</button>
              <div class="areas-grid" aria-label="Estações experimentais UniRV">
                @for (area of ctx.areasUnirv(); track area.id) {
                  <button class="area-card" [class.selected]="areaSelecionadaId() === area.id"
                    (click)="selecionarArea(area)" [attr.aria-label]="area.nomeCurto + ', ' + area.areaHa + ' hectares'">
                    <strong>{{ area.nomeCurto }}</strong>
                    <small>{{ area.areaHa }} ha · {{ contarTalhoesDaArea(area.id) }} talhões</small>
                  </button>
                }
              </div>
              <button class="btn map-move-toggle" [class.btn-primary]="modoRealocacao()"
                (click)="alternarModoRealocacao()">
                {{ modoRealocacao() ? '✖ Cancelar realocação' : '📍 Clique no Mapa: Mudar Região do Talhão' }}
              </button>
              @if (modoRealocacao()) {
                <p class="map-mode-banner" role="status">Modo de realocação ativo — clique no mapa para mover o talhão selecionado.</p>
              }
              <div #mapContainer class="map-container"></div>
              <div class="coords-list">
                @for (a of talhao.amostras; track a.indiceAmostra) {
                  <div class="coord-row">
                    <span class="mono">A{{ a.indiceAmostra + 1 }}</span>
                    <input type="number" step="0.000001" class="coord-input mono" [value]="a.latitude"
                      (change)="onCoordChange($event, talhao.numeroTalhao, a.indiceAmostra, 'lat')" />
                    <input type="number" step="0.000001" class="coord-input mono" [value]="a.longitude"
                      (change)="onCoordChange($event, talhao.numeroTalhao, a.indiceAmostra, 'lng')" />
                  </div>
                }
              </div>
            </div>
          </div>
        }
      </div>

      @if (mostrarImportModal()) {
        <div class="modal-overlay" (click)="mostrarImportModal.set(false)">
          <div class="modal-box card-box" (click)="$event.stopPropagation()">
            <h3>📥 Importar Dados (TSV / CSV / Excel)</h3>
            <div class="import-modes">
              <label><input type="radio" name="modo" value="replace" [(ngModel)]="importModo" /> Substituir todos os talhões</label>
              <label><input type="radio" name="modo" value="append" [(ngModel)]="importModo" /> Adicionar como novos talhões</label>
              <label><input type="radio" name="modo" value="single" [(ngModel)]="importModo" /> Substituir talhão atual (T{{ svc.talhaoSelecionadoNumero() }})</label>
            </div>
            <label class="file-import">Escolha uma planilha ou arquivo CSV/TSV
              <input type="file" accept=".xlsx,.csv,.tsv,.txt" (change)="selecionarArquivo($event)" />
            </label>
            <textarea [(ngModel)]="importTexto" rows="12" class="import-area"
              placeholder="Cole os dados aqui (TAB, ; ou espaços)..."></textarea>
            <div class="import-actions">
              <button class="btn" (click)="preencherExemplo()">📋 Preencher Exemplo</button>
              <button class="btn btn-primary" (click)="executarImportacao()" [disabled]="!importTexto.trim()">Importar</button>
              <button class="btn" (click)="mostrarImportModal.set(false)">Cancelar</button>
            </div>
          </div>
        </div>
      }
    }
  `,
  styles: [`
    .coleta-layout { display: flex; flex-direction: column; gap: 12px; }
    .coleta-top h2 { margin: 0 0 8px; font-size: 16px; }
    .toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    .talhao-selector { display: flex; gap: 4px; flex-wrap: wrap; }
    .actions-bar { display: flex; gap: 4px; }
    .coleta-body { display: grid; grid-template-columns: 1fr 380px; gap: 12px; }
    @media (max-width: 900px) { .coleta-body { grid-template-columns: 1fr; } }
    .matrix-panel { overflow: hidden; }
    .matrix-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;
      h3 { margin: 0; font-size: 14px; } }
    .fase-toolbar { display: flex; gap: 4px; }
    .fase-input { padding: 5px 8px; border: 1px solid var(--border-color); border-radius: 4px; font-size: 12px; width: 140px; }
    .matrix-scroll { overflow-x: auto; max-height: 500px; overflow-y: auto; }
    .cell-input { width: 48px; padding: 3px 5px; border: 1px solid var(--border-color); border-radius: 3px; text-align: right; font-size: 12px;
      &:focus { border-color: var(--accent-primary); outline: none; } }
    .sum-col { background: #f8f6f0; font-weight: 700; }
    .fase-label { font-weight: 700; font-size: 12px; }
    .btn-icon { border: none; background: none; color: var(--accent-danger); cursor: pointer; font-size: 16px; font-weight: 700; padding: 2px 6px; }
    .map-panel { h3 { margin: 0 0 8px; font-size: 14px; } }
    .areas-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; margin-bottom: 8px; }
    .area-card { min-width: 0; padding: 6px 8px; border: 1px solid var(--border-color); border-radius: var(--radius-sm);
      background: #fff; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 2px;
      strong { font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      small { color: var(--text-muted); font-size: 10px; }
      &:hover, &.selected { border-color: var(--accent-primary); background: #f0f6ef; }
    }
    .map-move-toggle { width: 100%; margin-bottom: 6px; }
    .map-mode-banner { margin: 0 0 6px; padding: 6px 8px; border: 1px solid #a8d5ae; border-radius: var(--radius-sm);
      background: #e6f4ea; color: #1e6b34; font-size: 11px; }
    .map-container { height: 300px; border-radius: var(--radius-sm); border: 1px solid var(--border-color); margin-bottom: 8px; }
    .coords-list { max-height: 200px; overflow-y: auto; }
    .coord-row { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 12px;
      span { width: 28px; font-weight: 700; } }
    .coord-input { width: 100px; padding: 3px 5px; border: 1px solid var(--border-color); border-radius: 3px; text-align: right; font-size: 11px; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 1000; }
    .modal-box { width: 600px; max-height: 80vh; overflow-y: auto;
      h3 { margin: 0 0 12px; font-size: 15px; } }
    .import-modes { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; font-size: 13px;
      label { cursor: pointer; } }
    .import-area { width: 100%; padding: 8px; border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-family: monospace; font-size: 12px; resize: vertical; }
    .file-import { display: flex; flex-direction: column; gap: 5px; margin: 8px 0; font-size: 12px; color: var(--text-muted); }
    .import-actions { display: flex; gap: 6px; margin-top: 10px; }
  `],
})
export class ColetaDadosComponent implements AfterViewInit, OnDestroy {
  public readonly svc = inject(LifeTableService);
  public readonly ctx = inject(SelecaoContextService);

  @ViewChild('mapContainer') public mapContainerRef!: ElementRef<HTMLDivElement>;
  private map: L.Map | null = null;
  private markersLayer: L.LayerGroup | null = null;
  private mapInitTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;
  public readonly areaSelecionadaId = signal<string | null>(null);
  public readonly modoRealocacao = signal(false);

  public novaFaseNome = '';
  public mostrarImportModal = signal(false);
  public importModo: ModoImportacao = 'replace';
  public importTexto = '';

  public constructor() {
    effect(() => {
      this.talhaoAtual();
      this.svc.talhaoSelecionadoNumero();
      queueMicrotask(() => {
        if (this.map) {
          this.map.invalidateSize();
          this.atualizarMarcadores();
        }
      });
    });
  }

  public readonly talhaoAtual = computed(() => this.svc.talhaoAtual());

  public ngAfterViewInit(): void {
    this.mapInitTimer = setTimeout(() => {
      this.mapInitTimer = null;
      if (!this.destroyed) this.inicializarMapa();
    }, 100);
  }

  public ngOnDestroy(): void {
    this.destroyed = true;
    this.modoRealocacao.set(false);
    if (this.mapInitTimer !== null) {
      clearTimeout(this.mapInitTimer);
      this.mapInitTimer = null;
    }
    // Encerrar pan/zoom antes de remover o container evita que o timer de
    // transição do Leaflet acesse um mapa já desmontado ao trocar de aba.
    this.map?.stop();
    this.map?.off();
    this.markersLayer?.clearLayers();
    this.map?.remove();
    this.markersLayer = null;
    this.map = null;
  }

  public getCellValue(talhao: { contagens: Record<string, number[]> }, fase: string, idx: number): number {
    return (talhao.contagens[fase] ?? [])[idx] ?? 0;
  }

  public somaFase(talhao: { contagens: Record<string, number[]> }, fase: string): number {
    return (talhao.contagens[fase] ?? []).reduce((a, v) => a + (Number(v) || 0), 0);
  }

  public onCellChange(event: Event, numeroTalhao: number, fase: string, idx: number, persistir = true): void {
    const valor = Number((event.target as HTMLInputElement).value) || 0;
    void this.svc.updateSampleValue(numeroTalhao, fase, idx, valor, persistir);
  }

  public onCoordChange(event: Event, num: number, idx: number, tipo: 'lat' | 'lng'): void {
    const valor = Number((event.target as HTMLInputElement).value) || 0;
    const talhao = this.talhaoAtual();
    if (!talhao) return;
    const amostra = talhao.amostras[idx];
    if (!amostra) return;
    const lat = tipo === 'lat' ? valor : amostra.latitude;
    const lng = tipo === 'lng' ? valor : amostra.longitude;
    this.svc.updateSampleCoordinate(num, idx, lat, lng);
  }

  public adicionarFase(): void {
    if (this.novaFaseNome.trim()) {
      this.svc.addStage(this.novaFaseNome.trim());
      this.novaFaseNome = '';
    }
  }

  public contarTalhoesDaArea(areaId: string): number {
    return (this.svc.cenarioAtivo()?.talhoes ?? []).filter(
      (talhao) => talhao.areaExperimentalId === areaId,
    ).length;
  }

  public selecionarArea(area: UnirvExperimentalArea): void {
    this.areaSelecionadaId.set(area.id);
    this.map?.flyTo([area.latitude, area.longitude], Math.max(14, this.map.getZoom()), {
      duration: 0.6,
    });
  }

  public verAreasUnirv(): void {
    const areas = this.ctx.areasUnirv();
    if (this.map && areas.length) {
      this.map.fitBounds(L.latLngBounds(areas.map((area) => [area.latitude, area.longitude] as [number, number])).pad(0.1), { animate: false });
    }
  }

  public alternarModoRealocacao(): void {
    this.modoRealocacao.update((ativo) => !ativo);
  }

  public preencherExemplo(): void {
    const cenario = this.svc.cenarioAtivo();
    if (!cenario) return;
    const fases = cenario.fases;
    const linhas = fases.map(f => {
      const vals = Array.from({ length: cenario.numAmostrasPorTalhao }, () => Math.floor(Math.random() * 10));
      return `${f.codigoFase}\t${vals.join('\t')}`;
    });
    this.importTexto = `# Talhão 1\n${linhas.join('\n')}\n\n# Talhão 2\n${linhas.join('\n')}`;
  }

  public async selecionarArquivo(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    const cenario = this.svc.cenarioAtivo();
    if (!arquivo || !cenario) return;
    try {
      if (/\.xlsx$/i.test(arquivo.name)) {
        this.importTexto = await planilhaParaTextoTabular(
          arquivo,
          cenario.fases.map((fase) => fase.codigoFase),
          cenario.numAmostrasPorTalhao,
        );
      } else {
        this.importTexto = await arquivo.text();
      }
      this.svc.mensagemSucesso.set(`Arquivo '${arquivo.name}' carregado. Confira a matriz antes de importar.`);
    } catch (erro) {
      this.svc.mensagemErro.set(erro instanceof Error ? erro.message : 'Não foi possível ler o arquivo selecionado.');
    } finally {
      input.value = '';
    }
  }

  public async executarImportacao(): Promise<void> {
    const ok = await this.svc.importFromTSV(
      this.importTexto,
      this.importModo,
      this.importModo === 'single' ? this.svc.talhaoSelecionadoNumero() : undefined,
    );
    if (ok) {
      this.mostrarImportModal.set(false);
      this.importTexto = '';
    }
  }

  private inicializarMapa(): void {
    if (this.destroyed || !this.mapContainerRef?.nativeElement) return;
    const areas = this.ctx.areasUnirv();
    const centro = areas.length > 0 ? [areas[0].latitude, areas[0].longitude] as [number, number] : [-17.7865, -50.962] as [number, number];
    this.areaSelecionadaId.set(
      this.svc.cenarioAtivo()?.areaExperimentalId ?? areas[0]?.id ?? null,
    );

    this.map = L.map(this.mapContainerRef.nativeElement, {
      // A aba desmonta o componente ao navegar. Zoom animado agenda um callback
      // de 250 ms no Leaflet e pode tentar mover o mapa depois do remove().
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    }).setView(centro, 14);

    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: '© Esri',
    });
    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
    });
    satellite.addTo(this.map);
    L.control.layers({ Satélite: satellite, OpenStreetMap: osm }).addTo(this.map);

    for (const area of areas) {
      L.circle([area.latitude, area.longitude], {
        radius: Math.sqrt(area.areaHa * 10000 / Math.PI),
        color: '#2f5d34',
        weight: 2,
        fillOpacity: 0.1,
      }).addTo(this.map!).bindTooltip(area.nomeCurto);
    }
    if (areas.length > 0) {
      this.map.fitBounds(
        L.latLngBounds(areas.map((area) => [area.latitude, area.longitude] as [number, number])).pad(0.1),
        { animate: false },
      );
    }

    this.markersLayer = L.layerGroup().addTo(this.map);
    this.atualizarMarcadores();

    this.map.on('click', (e: L.LeafletMouseEvent) => {
      if (!this.modoRealocacao()) return;
      const talhao = this.talhaoAtual();
      if (talhao) {
        this.modoRealocacao.set(false);
        void this.realocarTalhao(talhao.numeroTalhao, e.latlng.lat, e.latlng.lng);
      }
    });
  }

  private atualizarMarcadores(): void {
    if (!this.markersLayer || !this.map) return;
    this.markersLayer.clearLayers();
    const talhao = this.talhaoAtual();
    if (!talhao) return;

    const bounds: L.LatLng[] = [];
    for (const a of talhao.amostras) {
      const latlng = L.latLng(a.latitude, a.longitude);
      bounds.push(latlng);
      L.marker(latlng, {
        icon: L.divIcon({
          className: 'sample-marker',
          html: `<div style="background:#2f5d34;color:#fff;padding:2px 6px;border-radius:10px;font-size:10px;font-weight:700;white-space:nowrap;">A${a.indiceAmostra + 1}</div>`,
          iconSize: [30, 16],
          iconAnchor: [15, 8],
        }),
      }).addTo(this.markersLayer!);
    }

    if (bounds.length > 0) {
      L.polygon(bounds, { color: '#b8860b', weight: 2, dashArray: '6, 6', fillOpacity: 0.05 }).addTo(this.markersLayer);
    }
  }

  private async realocarTalhao(numeroTalhao: number, latitude: number, longitude: number): Promise<void> {
    await this.svc.movePlotToCoordinates(numeroTalhao, latitude, longitude);
    this.atualizarMarcadores();
  }
}

