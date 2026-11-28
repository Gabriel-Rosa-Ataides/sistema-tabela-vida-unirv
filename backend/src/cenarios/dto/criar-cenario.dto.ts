// Cobre: RF003, RN001, RN009
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

// DTO de validação para criação de novo cenário analítico no assistente de 3 etapas.
export class CriarCenarioDto {
  @IsString({ message: 'O nome do cenário deve ser um texto válido.' })
  @IsNotEmpty({ message: 'O nome do cenário é obrigatório.' })
  public nome!: string;

  @IsString({ message: 'O nome do usuário responsável deve ser um texto válido.' })
  @IsNotEmpty({ message: 'O usuário responsável é obrigatório.' })
  public usuarioNome!: string;

  @IsOptional()
  @IsInt({ message: 'O identificador do usuário deve ser inteiro.' })
  public usuarioId?: number | null;

  @IsString({ message: 'A cultura é obrigatória.' })
  @IsNotEmpty({ message: 'A cultura é obrigatória.' })
  public culturaId!: string;

  @IsString({ message: 'A praga alvo é obrigatória.' })
  @IsNotEmpty({ message: 'A praga alvo é obrigatória.' })
  public pragaId!: string;

  @IsOptional()
  @IsString({ message: 'A área experimental deve ser uma string válida.' })
  public areaExperimentalId?: string;

  @IsInt({ message: 'A quantidade de talhões deve ser um número inteiro.' })
  @Min(2, { message: 'É necessário informar no mínimo 2 talhões (RN009).' })
  @Max(50, { message: 'A quantidade máxima permitida é de 50 talhões.' })
  public numTalhoes!: number;

  @IsInt({ message: 'A quantidade de amostras por talhão deve ser um número inteiro.' })
  @Min(1, { message: 'É necessário informar no mínimo 1 amostra por talhão (RN009).' })
  @Max(100, { message: 'A quantidade máxima permitida é de 100 amostras por talhão.' })
  public numAmostrasPorTalhao!: number;

  @IsOptional()
  @IsIn(['demo', 'zerado'], { message: "O modo inicial deve ser 'demo' ou 'zerado'." })
  public modo?: 'demo' | 'zerado';

  @IsOptional()
  @IsString({ message: 'As observações devem ser um texto válido.' })
  public observacoes?: string;

  @IsOptional()
  @IsArray({ message: 'A lista de fases deve ser um array de nomes.' })
  @IsString({ each: true, message: 'Cada fase deve ser um texto válido.' })
  public fases?: string[];

  @IsOptional()
  @IsBoolean({ message: 'O campo ativo deve ser booleano.' })
  public ativo?: boolean;
}

