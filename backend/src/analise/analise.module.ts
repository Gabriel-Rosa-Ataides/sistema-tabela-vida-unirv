// Cobre: RF010, RF011, RN022
import { Module } from '@nestjs/common';
import { CenariosModule } from '../cenarios/cenarios.module';
import { AnaliseEcologicaController } from './analise-ecologica.controller';
import { LifeTableMathEngine } from './life-table-math.engine';

// Módulo analítico que expõe o motor matemático LifeTableMathEngine e o endpoint de cálculo.
@Module({
  imports: [CenariosModule],
  controllers: [AnaliseEcologicaController],
  providers: [LifeTableMathEngine],
  exports: [LifeTableMathEngine],
})
export class AnaliseModule {}

