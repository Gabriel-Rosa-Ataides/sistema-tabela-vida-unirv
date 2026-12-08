// Cobre: RF003, RF004, RF005, RN005, RN006, RN007, RN022, RNF005, RNF015
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiException } from '../common/exceptions/api.exception';
import { CenarioAnaliticoModel } from '../models/domain-models';
import { LifeTableMathEngine, ResultadoAnaliseEcologica } from '../analise/life-table-math.engine';
import { CenarioService } from './cenario.service';
import { AtualizarContagemDto } from './dto/atualizar-contagem.dto';
import { AtualizarMetadadosDto } from './dto/atualizar-metadados.dto';
import { CriarCenarioDto } from './dto/criar-cenario.dto';
import { MoverRegiaoDto } from './dto/mover-regiao.dto';
import { SincronizarColetaDto } from './dto/sincronizar-coleta.dto';

// Controlador REST para criação, listagem, edição, duplicação e exclusão de cenários analíticos.
@Controller('cenarios')
export class CenarioController {
  constructor(
    private readonly cenarioService: CenarioService,
    private readonly mathEngine: LifeTableMathEngine,
  ) {}

  @Get()
  public async listarCenarios(): Promise<CenarioAnaliticoModel[]> {
    return this.cenarioService.listarCenarios();
  }

  @Get(':id')
  public async buscarCenario(@Param('id') id: string): Promise<CenarioAnaliticoModel & { analiseEcologica: ResultadoAnaliseEcologica }> {
    const cenario = await this.cenarioService.buscarCenarioPorId(id);
    return {
      ...cenario,
      analiseEcologica: this.mathEngine.computeCompleteAnalysis(cenario.talhoes, cenario.fases),
    };
  }

  @Post()
  public async criarCenario(
    @Body() dto: CriarCenarioDto,
  ): Promise<CenarioAnaliticoModel> {
    return this.cenarioService.criarCenario(dto);
  }

  @Put(':id')
  public async atualizarMetadados(
    @Param('id') id: string,
    @Body() dto: AtualizarMetadadosDto,
  ): Promise<CenarioAnaliticoModel> {
    return this.cenarioService.atualizarMetadados(id, dto);
  }

  @Put(':id/coleta')
  public async sincronizarColeta(
    @Param('id') id: string,
    @Body() dto: SincronizarColetaDto,
  ): Promise<CenarioAnaliticoModel> {
    return this.cenarioService.sincronizarColeta(id, dto);
  }

  @Patch(':id/talhoes/:num/contagem')
  public async atualizarCelulaContagem(
    @Param('id') id: string,
    @Param(
      'num',
      new ParseIntPipe({
        exceptionFactory: () => new ApiException(400, 'Número do talhão inválido.'),
      }),
    )
    num: number,
    @Body() dto: AtualizarContagemDto,
  ): Promise<{
    cenarioId: string;
    numeroTalhao: number;
    codigoFase: string;
    indiceAmostra: number;
    quantidade: number;
  }> {
    return this.cenarioService.atualizarCelulaContagem(id, num, dto);
  }

  @Post(':id/talhoes/:num/mover-regiao')
  @HttpCode(HttpStatus.OK)
  public async moverRegiaoTalhao(
    @Param('id') id: string,
    @Param(
      'num',
      new ParseIntPipe({
        exceptionFactory: () => new ApiException(400, 'Número do talhão inválido.'),
      }),
    )
    num: number,
    @Body() dto: MoverRegiaoDto,
  ): Promise<CenarioAnaliticoModel> {
    return this.cenarioService.moverRegiaoTalhao(id, num, dto);
  }

  @Post(':id/duplicar')
  @HttpCode(HttpStatus.CREATED)
  public async duplicarCenario(@Param('id') id: string): Promise<CenarioAnaliticoModel> {
    return this.cenarioService.duplicarCenario(id);
  }

  @Delete(':id')
  public async excluirCenario(@Param('id') id: string): Promise<{ mensagem: string }> {
    return this.cenarioService.excluirCenario(id);
  }
}

