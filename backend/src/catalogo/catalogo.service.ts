// Cobre: RF001, RF002, RF007, RN001, RN011, RN022, RN023
import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/exceptions/api.exception';
import {
  AreaExperimentalModel,
  CulturaModel,
  PragaModel,
  UsuarioModel,
} from '../models/domain-models';
import { CatalogoRepository } from './catalogo.repository';

// Serviço de negócio do catálogo agronômico (culturas, pragas, áreas da UniRV e pesquisadores).
@Injectable()
export class CatalogoService {
  constructor(private readonly catalogoRepository: CatalogoRepository) {}

  public async listarCulturas(): Promise<CulturaModel[]> {
    return this.catalogoRepository.listarCulturasComPragas();
  }

  public async buscarCulturaPorId(id: string): Promise<CulturaModel> {
    const cultura = await this.catalogoRepository.buscarCulturaPorId(id);
    if (!cultura) {
      throw new ApiException(404, `Cultura '${id}' não encontrada no catálogo.`);
    }
    return cultura;
  }

  public async buscarPragaPorId(id: string): Promise<PragaModel> {
    const praga = await this.catalogoRepository.buscarPragaPorId(id);
    if (!praga) {
      throw new ApiException(404, `Praga '${id}' não encontrada no catálogo.`);
    }
    return praga;
  }

  public async listarAreasUnirv(): Promise<AreaExperimentalModel[]> {
    return this.catalogoRepository.listarAreasExperimentais();
  }

  public async listarUsuarios(): Promise<UsuarioModel[]> {
    return this.catalogoRepository.listarUsuarios();
  }
}

