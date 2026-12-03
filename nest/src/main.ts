import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Express } from 'express';
import helmet from 'helmet';
import { AppModule } from './app/app.module';
import { excecaoDeValidacao } from './commons/validacao/erro-de-validacao';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Necessário pro front (Vite, outra origem) conseguir chamar a API.
  app.enableCors();
  // Atrás do proxy do Render, sem isto todo mundo teria o IP do proxy: o limite por IP do Throttler viraria global
  // e o IP do login seria inútil. 1 = confia só no proxy imediato.
  (app.getHttpAdapter().getInstance() as Express).set('trust proxy', 1);
  // helmet: acrescenta os cabeçalhos HTTP de segurança que o Express não manda (HSTS, X-Frame-Options, CSP básico...).
  // Os padrões bastam para uma API sem HTML (DOCUMENTACAO_BACKEND.md §11).
  app.use(helmet());
  // Sem ValidationPipe, e-mail vazio, senha de 1 caractere, tudo passaria direto para o Postgres. `whitelist`
  // descarta campo que não está no DTO; `forbidNonWhitelisted` rejeita a requisição inteira se vier campo a
  // mais (em vez de só ignorar, o que esconderia erro de digitação no corpo da requisição); `transform`
  // converte o corpo para instância real da classe do DTO (decorator só valida em cima disso).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      // Erros separados por campo (`campos`), além da lista em `message`: commons/validacao/erro-de-validacao.ts.
      exceptionFactory: excecaoDeValidacao,
    }),
  );
  // Swagger em /api, gerado pelo plugin do nest-cli (DOCUMENTACAO_BACKEND.md §18). Só fora de produção.
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('CrowdAcadêmico - API')
      .setDescription(
        'Documentação interativa da API do CrowdAcadêmico. Gerada automaticamente a partir dos DTOs e controllers - não é escrita à mão, então reflete sempre o código atual.',
      )
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Cole aqui só o token (sem a palavra "Bearer" na frente) - o valor de accessToken devolvido por POST /auth/login.',
        },
        'accessToken',
      )
      .build();
    const document = SwaggerModule.createDocument(app, config);
    // Token exigido por padrão em toda rota (security do documento OpenAPI); sem isso, o "Try it out" não mandaria
    // o token.
    document.security = [{ accessToken: [] }];
    SwaggerModule.setup('api', app, document);
  }
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap().catch((erro: unknown) => {
  // `console.error`, não o `Logger` do Nest, de propósito: se `bootstrap()`
  // falhar, pode ser ANTES de existir qualquer Logger configurado; é aqui que o
  // health-check de DatabaseModule.onModuleInit (conectar como app_nestjs, não
  // postgres) aparece se falhar.
  console.error('Falha ao iniciar a aplicação:', erro);
  process.exit(1);
});
