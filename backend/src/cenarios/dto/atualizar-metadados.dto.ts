// Cobre: RF005, RN007
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

// DTO de validação para edição dos metadados do cenário na Central de Cenários.
export class AtualizarMetadadosDto {
  @IsString({ message: 'O nome do cenário deve ser um texto válido.' })
  @IsNotEmpty({ message: 'O nome do cenário é obrigatório.' })
  public nome!: string;

  @IsString({ message: 'O usuário responsável deve ser um texto válido.' })
  @IsNotEmpty({ message: 'O usuário responsável é obrigatório.' })
  public usuarioNome!: string;

  @IsOptional()
  @IsString({ message: 'A data/hora de criação deve ser uma string ISO ou timestamp válido.' })
  public criadoEm?: string;

  @IsOptional()
  @IsString({ message: 'As observações devem ser um texto válido.' })
  public observacoes?: string | null;

  @IsOptional()
  @IsBoolean({ message: 'O campo ativo deve ser booleano.' })
  public ativo?: boolean;
}

