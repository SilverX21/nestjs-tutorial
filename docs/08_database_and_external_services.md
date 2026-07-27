# 08 · Database & external services

## Table of contents

- [Current state of this project](#current-state-of-this-project)
- [Where this layer fits](#where-this-layer-fits)
- [Adding a real database (TypeORM)](#adding-a-real-database-typeorm)
- [Calling external APIs (`HttpModule`)](#calling-external-apis-httpmodule)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Best practices](#best-practices)
- [Common pitfalls](#common-pitfalls)

## Current state of this project

Being upfront about this: **this project has no database or external API integration yet.** `package.json` has no ORM, driver, or HTTP client dependency (no `@nestjs/typeorm`, `typeorm`, `@nestjs/axios`, `mongoose`, etc.). Both `UserService` ([`src/user/user.service.ts`](../src/user/user.service.ts)) and `ProductsService` ([`src/products/products.service.ts`](../src/products/products.service.ts)) hold their data in a plain in-memory array (`private users: User[] = [...]`). Data does not persist across restarts, and `Product` ([`src/products/entities/product.entity.ts`](../src/products/entities/product.entity.ts)) is currently an empty placeholder class:

```ts
export class Product {}
```

Everything below this point describes how NestJS's official docs recommend wiring up this layer **when** the project grows a real datastore or an external dependency — it is not a description of code that exists here today.

## Where this layer fits

Per the [request lifecycle](./00_request_lifecycle.md), the database/external-services layer sits below the service, never touched directly by a controller or guard:

```text
Controller → Service → Database / external services
```

The service is the only thing that should know whether "storage" means an in-memory array, a Postgres table, or a third-party API.

## Adding a real database (TypeORM)

**(illustrative)**. NestJS's first-party integration is `@nestjs/typeorm`. Register a connection once, in the root module:

```ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './users/user.entity';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'root',
      password: 'root',
      database: 'test',
      entities: [User],
      synchronize: true, // dev only — generates schema from entities automatically
    }),
  ],
})
export class AppModule {}
```

Then inject a `Repository<User>` into the service, replacing the in-memory array this project currently uses:

```ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  findAll(): Promise<User[]> {
    return this.usersRepository.find();
  }

  findOne(id: number): Promise<User | null> {
    return this.usersRepository.findOneBy({ id });
  }
}
```

Source: [NestJS — SQL (TypeORM)](https://docs.nestjs.com/techniques/database).

## Calling external APIs (`HttpModule`)

**(illustrative)**. For calling another HTTP API from a service, Nest wraps Axios in `HttpModule`/`HttpService`:

```ts
@Module({
  imports: [HttpModule],
  providers: [UserService],
})
export class UserModule {}
```

```ts
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class UserService {
  constructor(private readonly httpService: HttpService) {}

  findAll(): Observable<AxiosResponse<User[]>> {
    return this.httpService.get('https://api.example.com/users');
  }
}
```

Source: [NestJS — HTTP module](https://docs.nestjs.com/techniques/http-module).

## When to use / when to avoid

**Use this layer for:** anything that leaves the process — reading/writing a database, calling another service's API, talking to a queue or cache.

**Avoid calling it from anywhere except a service.** A controller, guard, or interceptor that reaches directly into a repository or an HTTP client duplicates whatever validation/transaction logic the service layer is responsible for, and makes that logic untestable without a real database/network call — see [00 · Common pitfalls](./00_request_lifecycle.md#common-pitfalls).

## Best practices

- Keep the repository/HTTP client injected into the **service**, never the controller (this project's `UserController`/`ProductsController` correctly only ever call their respective service).
- Return domain objects/DTOs from the service, not raw ORM entities or raw Axios responses — let the service be the seam that hides *how* data is fetched.
- If you introduce a real database, decide deliberately between `synchronize: true` (fine for local development) and real migrations (required once there's data worth not losing) — `synchronize` can drop/alter columns destructively.

## Common pitfalls

**Skipping the service and injecting a repository/HTTP client straight into a controller.** It works, but it's the same problem as any other controller doing too much (see [06 · Controllers](./06_controllers.md#when-to-use--when-to-avoid)) — the HTTP layer now knows about TypeORM/Axios, and nothing stops business rules from leaking into the controller too.

**Leaving `synchronize: true` on in production.** It's convenient in development (schema auto-generates from entities) but can silently drop columns/data when entities change — production setups use migrations instead.

**Assuming this project already has a database because it has DTOs and "entities."** `Product` is an empty class and both services use in-memory arrays — see [Current state of this project](#current-state-of-this-project) above.
