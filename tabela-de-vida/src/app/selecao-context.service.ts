// Cobre: RF001, RF002, RF007, RN001, RN011, RN023, RNF002, RNF004
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  CulturaInfo,
  PragaInfo,
  UnirvExperimentalArea,
  UsuarioCatalogo,
} from './culturas-pragas.models';

// Serviço de estado reativo (Signals) para os catálogos vindos do PostgreSQL via API REST.
@Injectable({ providedIn: 'root' })
export class SelecaoContextService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3000/api';

  public readonly culturas = signal<CulturaInfo[]>([]);
  public readonly areasUnirv = signal<UnirvExperimentalArea[]>([]);
  public readonly usuarios = signal<UsuarioCatalogo[]>([]);
  public readonly carregando = signal<boolean>(false);
  public readonly erro = signal<string | null>(null);

  public readonly culturaAtivaId = signal<string | null>(null);
  public readonly pragaAtivaId = signal<string | null>(null);

  public readonly culturaSelecionada = computed<CulturaInfo | null>(() => {
    const id = this.culturaAtivaId();
    return this.culturas().find((c) => c.id === id) ?? null;
  });

  public readonly pragaSelecionada = computed<PragaInfo | null>(() => {
    const cultura = this.culturaSelecionada();
    const pragaId = this.pragaAtivaId();
    if (!cultura || !pragaId) return null;
    return cultura.pragas.find((p) => p.id === pragaId) ?? null;
  });

  public async carregarCatalogos(): Promise<void> {
    this.carregando.set(true);
    this.erro.set(null);
    try {
      const [culturas, areas, usuarios] = await Promise.all([
        firstValueFrom(this.http.get<CulturaInfo[]>(`${this.apiUrl}/catalogo/culturas`)),
        firstValueFrom(
          this.http.get<UnirvExperimentalArea[]>(`${this.apiUrl}/catalogo/areas-unirv`),
        ),
        firstValueFrom(this.http.get<UsuarioCatalogo[]>(`${this.apiUrl}/catalogo/usuarios`)),
      ]);
      this.culturas.set(culturas);
      this.areasUnirv.set(areas);
      this.usuarios.set(usuarios);
    } catch (e) {
      this.erro.set('Falha ao carregar catálogos do servidor.');
      console.error(e);
    } finally {
      this.carregando.set(false);
    }
  }

  public selecionarCultura(culturaId: string): void {
    this.culturaAtivaId.set(culturaId);
    this.pragaAtivaId.set(null);
  }

  public selecionarPraga(pragaId: string): void {
    this.pragaAtivaId.set(pragaId);
  }

  public definirContexto(culturaId: string, pragaId: string): void {
    this.culturaAtivaId.set(culturaId);
    this.pragaAtivaId.set(pragaId);
  }
}

