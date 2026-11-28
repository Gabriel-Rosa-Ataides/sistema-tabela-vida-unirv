// Cobre: RF008, RN011, RN012
import { IsNumber, Max, Min } from 'class-validator';

// DTO de validação para realocação espacial de um talhão por clique no mapa Leaflet.
export class MoverRegiaoDto {
  @IsNumber({}, { message: 'A latitude deve ser um número válido.' })
  @Min(-90, { message: 'A latitude deve estar entre -90 e 90 graus.' })
  @Max(90, { message: 'A latitude deve estar entre -90 e 90 graus.' })
  public latitude!: number;

  @IsNumber({}, { message: 'A longitude deve ser um número válido.' })
  @Min(-180, { message: 'A longitude deve estar entre -180 e 180 graus.' })
  @Max(180, { message: 'A longitude deve estar entre -180 e 180 graus.' })
  public longitude!: number;
}

