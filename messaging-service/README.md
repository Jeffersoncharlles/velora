# Messaging Service

Infraestrutura de mensageria do projeto Velora, baseada em RabbitMQ com o plugin de gerenciamento habilitado.

## Requisitos

- Docker Engine com Docker Compose v2

## Como executar

Suba o broker em segundo plano:

```bash
docker compose up -d
```

Verifique se o container está saudável:

```bash
docker compose ps
```

Para acompanhar os logs:

```bash
docker compose logs -f rabbitmq
```

Para interromper os serviços, preservando os dados persistidos:

```bash
docker compose down
```

Para interromper e remover também os dados do RabbitMQ:

```bash
docker compose down -v
```

## Acessos locais

| Recurso | Endereço |
| --- | --- |
| AMQP | `amqp://localhost:5672` |
| Painel de gerenciamento | http://localhost:15672 |

Credenciais padrão para desenvolvimento local:

| Campo | Valor |
| --- | --- |
| Usuário | `admin` |
| Senha | `admin` |

O painel de gerenciamento pode ser acessado em http://localhost:15672 usando essas credenciais.

## Persistência e disponibilidade

Os dados do broker são armazenados no volume Docker nomeado `rabbitmq-data`, portanto sobrevivem à recriação do container enquanto o volume não for removido. O serviço possui um health check executado a cada 30 segundos e política de reinicialização `unless-stopped`.

## Segurança

As credenciais configuradas no `docker-compose.yml` destinam-se somente ao desenvolvimento local. Antes de publicar essa infraestrutura em qualquer ambiente compartilhado, defina credenciais seguras e gerencie-as fora do repositório.
