// Cobre: RF001, RF002, RF007, RN022
import { Module } from '@nestjs/common';
import { CatalogoController } from './catalogo.controller';
import { CatalogoRepository } from './catalogo.repository';
import { CatalogoService } from './catalogo.service';

// Módulo de catálogo que encapsula e exporta acesso às culturas, pragas, áreas e usuários.
@Module({
  controllers: [CatalogoController],
  providers: [CatalogoRepository, CatalogoService],
  exports: [CatalogoRepository, CatalogoService],
})
export class CatalogoModule {}

