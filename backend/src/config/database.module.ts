// Cobre: RN022, RNF001
import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';

// Módulo global para disponibilizar o singleton DatabaseService a todos os repositórios.
@Global()
@Module({
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}

