// Cobre: RF003, RF004, RF005, RN022
import { Module } from '@nestjs/common';
import { CatalogoModule } from '../catalogo/catalogo.module';
import { CenarioController } from './cenario.controller';
import { CenarioRepository } from './cenario.repository';
import { CenarioService } from './cenario.service';
import { LifeTableMathEngine } from '../analise/life-table-math.engine';

// Módulo de cenários analíticos que depende do CatalogoModule para validar culturas, pragas e áreas.
@Module({
  imports: [CatalogoModule],
  controllers: [CenarioController],
  providers: [CenarioRepository, CenarioService, LifeTableMathEngine],
  exports: [CenarioRepository, CenarioService],
})
export class CenariosModule {}

