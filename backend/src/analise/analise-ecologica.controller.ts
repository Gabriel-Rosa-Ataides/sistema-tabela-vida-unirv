// Cobre: RF010, RF011, RN010, RN015, RN016, RN017, RN022, RNF005, RNF006
import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { CenarioRepository } from '../cenarios/cenario.repository';
import { FaseColetaDto, TalhaoColetaDto } from '../cenarios/dto/sincronizar-coleta.dto';
import { ApiException } from '../common/exceptions/api.exception';
import {
  LifeTableMathEngine,
  ResultadoAnaliseEcologica,
} from './life-table-math.engine';

export class CalcularAnaliseDto {
  @IsOptional()
  @IsString()
  public cenarioId?: string;

  @IsOptional()
  @IsBoolean()
  public usarPlanilha?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FaseColetaDto)
  public fases?: FaseColetaDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TalhaoColetaDto)
  public talhoes?: TalhaoColetaDto[];
}

// Controlador REST para cálculo da Tabela de Vida Ecológica por talhão e Tabela Média.
@Controller('analise')
export class AnaliseEcologicaController {
  constructor(
    private readonly mathEngine: LifeTableMathEngine,
    private readonly cenarioRepository: CenarioRepository,
  ) {}

  @Post('calcular')
  @HttpCode(HttpStatus.OK)
  public async calcularTabelaDeVida(
    @Body() dto: CalcularAnaliseDto,
  ): Promise<ResultadoAnaliseEcologica> {
    const usarPlanilha = dto.usarPlanilha ?? false;

    if (dto.cenarioId && (!dto.talhoes || !dto.fases)) {
      const cenario = await this.cenarioRepository.buscarCenarioPorId(dto.cenarioId);
      if (!cenario) {
        throw new ApiException(404, `Cenário '${dto.cenarioId}' não encontrado.`);
      }
      return this.mathEngine.computeCompleteAnalysis(
        cenario.talhoes,
        cenario.fases,
        usarPlanilha,
      );
    }

    if (!dto.fases || dto.fases.length < 2 || !dto.talhoes || dto.talhoes.length === 0) {
      throw new ApiException(
        400,
        'Informe cenarioId válido ou payload contendo fases (>= 2) e talhoes (>= 1).',
      );
    }

    return this.mathEngine.computeCompleteAnalysis(
      dto.talhoes,
      dto.fases,
      usarPlanilha,
    );
  }
}

