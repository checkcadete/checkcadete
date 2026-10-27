import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global() // Define o módulo como global, permitindo que seus provedores sejam acessíveis em toda a aplicação sem a necessidade de importá-lo explicitamente em cada módulo.
@Module({
  providers: [PrismaService], // Registra o serviço, para permite que seja injetado em outros componentes da aplicação.
  exports: [PrismaService], // Exporta o serviço para que possa ser injetado em outros módulos, como AppModule.
})
export class PrismaModule {}
