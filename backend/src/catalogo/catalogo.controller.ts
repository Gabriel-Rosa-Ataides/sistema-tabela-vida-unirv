// Cobre: RF001, RF002, RF007, RN022, RNF005, RNF015
import { Controller, Get, Param } from '@nestjs/common';
import {
  AreaExperimentalModel,
  CulturaModel,
  PragaModel,
  UsuarioModel,
} from '../models/domain-models';
import { CatalogoService } from './catalogo.service';

// Controlador REST responsável por expor os catálogos agronômicos sob /api/catalogo.
@Controller('catalogo')
export class CatalogoController {
  constructor(private readonly catalogoService: CatalogoService) {}

  @Get('culturas')
  public async listarCulturas(): Promise<CulturaModel[]> {
    return this.catalogoService.listarCulturas();
  }

  @Get('culturas/:id')
  public async buscarCulturaPorId(@Param('id') id: string): Promise<CulturaModel> {
    return this.catalogoService.buscarCulturaPorId(id);
  }

  @Get('pragas/:id')
  public async buscarPragaPorId(@Param('id') id: string): Promise<PragaModel> {
    return this.catalogoService.buscarPragaPorId(id);
  }

  @Get('areas-unirv')
  public async listarAreasUnirv(): Promise<AreaExperimentalModel[]> {
    return this.catalogoService.listarAreasUnirv();
  }

  @Get('usuarios')
  public async listarUsuarios(): Promise<UsuarioModel[]> {
    return this.catalogoService.listarUsuarios();
  }
}

