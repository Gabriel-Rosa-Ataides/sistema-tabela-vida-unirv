// Cobre: RF006, RF008, RF009, RN008, RN009, RN013, RN014
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class FaseColetaDto {
  @IsString()
  @IsNotEmpty()
  public codigoFase!: string;

  @IsString()
  @IsNotEmpty()
  public label!: string;

  @IsInt()
  @Min(1)
  public ordem!: number;

  @IsBoolean()
  public isInitial!: boolean;

  @IsBoolean()
  public isTerminal!: boolean;

  @IsBoolean()
  public isNymph!: boolean;
}

export class AmostraColetaDto {
  @IsInt()
  @Min(0)
  public indiceAmostra!: number;

  @IsNumber()
  @Min(-90)
  @Max(90)
  public latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  public longitude!: number;

  @IsString()
  @IsNotEmpty()
  public dataHoraColeta!: string;

  @IsOptional()
  @IsString()
  public observacao?: string | null;
}

export class TalhaoColetaDto {
  @IsOptional()
  @IsInt()
  public id?: number;

  @IsInt()
  @Min(1)
  public numeroTalhao!: number;

  @IsString()
  @IsNotEmpty()
  public nome!: string;

  @IsOptional()
  @IsString()
  public areaExperimentalId?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'Cada talhão deve possuir ao menos 1 amostra (RN009).' })
  @ValidateNested({ each: true })
  @Type(() => AmostraColetaDto)
  public amostras!: AmostraColetaDto[];

  @IsObject({ message: 'As contagens do talhão devem ser um objeto por fase.' })
  public contagens!: Record<string, number[]>;
}

// DTO de sincronização estrutural completa de fases, talhões, amostras e contagens.
export class SincronizarColetaDto {
  @IsArray()
  @ArrayMinSize(2, { message: 'O cenário precisa de ao menos 2 fases de desenvolvimento.' })
  @ValidateNested({ each: true })
  @Type(() => FaseColetaDto)
  public fases!: FaseColetaDto[];

  @IsArray()
  @ArrayMinSize(2, { message: 'O cenário deve possuir no mínimo 2 talhões (RN009).' })
  @ValidateNested({ each: true })
  @Type(() => TalhaoColetaDto)
  public talhoes!: TalhaoColetaDto[];
}

