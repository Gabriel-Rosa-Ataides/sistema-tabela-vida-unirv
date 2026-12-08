// Cobre: RF001-RF011, RNF004
import { Component, inject, OnInit } from '@angular/core';
import { SelecaoContextService } from './selecao-context.service';
import { LifeTableService } from './life-table.service';
import { TelaInicialSelecaoComponent } from './components/tela-inicial-selecao/tela-inicial-selecao';
import { CenariosAnaliticosComponent } from './components/cenarios-analiticos/cenarios-analiticos';
import { ColetaDadosComponent } from './components/coleta-dados/coleta-dados';
import { TabelaVidaComponent } from './components/tabela-vida/tabela-vida';
import { TabelaMediaComponent } from './components/tabela-media/tabela-media';
import {
  CorrelacaoFatorComponent,
  GraficosFatorComponent,
  RankingFatorComponent,
  MatrizKComponent,
} from './components/analise-fator-chave/analise-fator-chave';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    TelaInicialSelecaoComponent,
    CenariosAnaliticosComponent,
    ColetaDadosComponent,
    TabelaVidaComponent,
    TabelaMediaComponent,
    MatrizKComponent,
    CorrelacaoFatorComponent,
    GraficosFatorComponent,
    RankingFatorComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  public readonly ctx = inject(SelecaoContextService);
  public readonly svc = inject(LifeTableService);

  public async ngOnInit(): Promise<void> {
    await this.ctx.carregarCatalogos();
    await this.svc.carregarCenariosDoBackend();
  }
}

