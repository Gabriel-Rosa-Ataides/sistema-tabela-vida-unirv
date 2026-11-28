// Cobre: RF006, RN009, RN014
import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

// DTO de validação para atualização unitária de contagem em uma célula (fase × amostra).
export class AtualizarContagemDto {
  @IsString({ message: 'O código da fase deve ser um texto válido.' })
  @IsNotEmpty({ message: 'O código da fase é obrigatório.' })
  public codigoFase!: string;

  @IsInt({ message: 'O índice da amostra deve ser um número inteiro.' })
  @Min(0, { message: 'O índice da amostra deve ser maior ou igual a zero.' })
  public indiceAmostra!: number;

  @IsInt({ message: 'A contagem deve ser um número inteiro (RN009).' })
  @Min(0, { message: 'A contagem não pode ser negativa (RN009).' })
  public quantidade!: number;
}

