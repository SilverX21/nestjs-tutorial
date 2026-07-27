# 07 · Providers & dependency injection

## Table of contents

- [What a provider is](#what-a-provider-is)
- [Example (this project)](#example-this-project)
- [Provider scopes](#provider-scopes)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Best practices](#best-practices)
- [Common pitfalls](#common-pitfalls)

## What a provider is

Dependency injection lets Nest create shared instances of a class (a "provider") and pass them into any other class that asks for them in its constructor. Mark the class with `@Injectable()`, register it in a module's `providers` array, then declare it as a constructor parameter wherever it's needed.

## Example (this project)

This project has a real two-level injection chain: `UserController` depends on `UserService`, which itself depends on `UsersLogger`.

[`src/user/user.logger.ts`](../src/user/user.logger.ts):

```ts
import { Injectable } from '@nestjs/common';

@Injectable()
export class UsersLogger {
  log(message: string) {
    console.log(`[LOG] ${message}`);
  }
}
```

[`src/user/user.service.ts`](../src/user/user.service.ts) injects it:

```ts
@Injectable()
export class UserService {
  constructor(private readonly usersLogger: UsersLogger) {}

  findOneUser(id: number) {
    this.usersLogger.log(`[LOG] Fetching user with id: ${id}`);

    const user = this.users.find((user) => user.id === id);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }
  // ...
}
```

[`src/user/user.controller.ts`](../src/user/user.controller.ts) injects `UserService` the same way:

```ts
@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}
  // ...
}
```

Both providers are registered in [`src/user/user.module.ts`](../src/user/user.module.ts):

```ts
@Module({
  controllers: [UserController],
  providers: [UserService, UsersLogger],
})
export class UserModule {}
```

Nest creates one instance of `UsersLogger` and one instance of `UserService` for this module (the default scope, below), and injects them wherever they're requested. The controller never constructs a `UserService` itself — Nest wires it up, which is what makes each piece independently testable.

## Provider scopes

By default, a provider is a **singleton**: one instance shared across the whole application (`Scope.DEFAULT`). Two other scopes exist for cases that need per-request or per-injection instances:

| Scope | Instance created | Use when |
| --- | --- | --- |
| `Scope.DEFAULT` (default) | Once, shared everywhere | Almost always — stateless services, this project's `UserService`/`UsersLogger` |
| `Scope.REQUEST` | Once per incoming request, garbage-collected after | The provider needs to hold per-request state (e.g. the authenticated user, a request ID for tracing) |
| `Scope.TRANSIENT` | Once per injection point | Each consumer needs its own private instance (rare) |

```ts
import { Injectable, Scope } from '@nestjs/common';

@Injectable({ scope: Scope.REQUEST })
export class RequestScopedService {}
```

**Scope bubbles up the injection chain.** If a service is `REQUEST`-scoped, any controller that injects it becomes request-scoped too — a new controller instance is created per request. This can carry a real performance cost if applied broadly, since Nest can no longer reuse a single instance across requests.

Source: [NestJS — Injection scopes](https://docs.nestjs.com/fundamentals/injection-scopes).

## When to use / when to avoid

**Use dependency injection for:** anything a controller or another service needs that has its own responsibility — data access, logging, external API clients, business rule enforcement.

**Avoid `Scope.REQUEST`/`Scope.TRANSIENT` unless you actually need per-request/per-consumer state.** They opt out of the performance benefit of a shared singleton and — per the bubbling rule above — can silently make unrelated controllers request-scoped too.

## Best practices

- Depend on the narrowest thing that does the job — `UserService` depends on `UsersLogger`, not on the whole app.
- Keep services HTTP-agnostic: they shouldn't read `Request`/`Response` objects directly (see [00 · Stage reference table](./00_request_lifecycle.md#stage-reference-table)), so they stay reusable outside an HTTP context (a queue consumer, a CLI command, a test).
- Let a module's `providers` array be the single place a provider is registered; don't construct providers manually (`new UserService(...)`) — that bypasses DI and defeats the point of injecting it in the first place.

## Common pitfalls

**Forgetting to add a provider to its module's `providers` array.** Nest throws a clear error at startup ("Nest can't resolve dependencies...") rather than failing silently, but it's a common first mistake when adding a new service.

**Reaching for `Scope.REQUEST` to store what a parameter/decorator could carry instead.** If the "per-request state" you need is just the authenticated user or a header value, a [custom parameter decorator](./01_http_request.md#custom-parameter-decorators) is usually simpler and doesn't force request-scoping onto the whole injection chain.

**Giving a service knowledge of Express/HTTP types.** If a service imports `Request`/`Response` from `express`, that's usually a sign some HTTP-specific concern (reading a header, setting a cookie) leaked in from the controller — pass it in as a plain argument instead.
