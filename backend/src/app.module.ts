// Cobre: RN022, RNF001
import { Module } from '@nestjs/common';
import { AnaliseModule } from './analise/analise.module';
import { CatalogoModule } from './catalogo/catalogo.module';
import { CenariosModule } from './cenarios/cenarios.module';
import { DatabaseModule } from './config/database.module';
import { HealthController } from './health/health.controller';

// Módulo raiz da aplicação NestJS agregando infraestrutura, catálogo, cenários e análise ecológica.
@Module({
  imports: [DatabaseModule, CatalogoModule, CenariosModule, AnaliseModule],
  controllers: [HealthController],
})
export class AppModule {}
