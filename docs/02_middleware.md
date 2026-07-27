# 02 · Middleware

## Table of contents

- [What middleware is](#what-middleware-is)
- [Example (this project)](#example-this-project)
- [Registering middleware](#registering-middleware)
- [Functional middleware](#functional-middleware)
- [Multiple middleware & excluding routes](#multiple-middleware--excluding-routes)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Best practices](#best-practices)
- [Common pitfalls](#common-pitfalls)

## What middleware is

Middleware runs before guards, on every request that matches its route — before routing has decided which handler applies. It only ever sees the raw `req`/`res`/`next`, with no knowledge of which controller or handler will end up serving the request. Use it for concerns that apply broadly and don't need route-level context: API key checks, request logging, CORS, body parsing.

A middleware class implements `NestMiddleware` and calls `next()` to pass control along, or throws to stop the request.

## Example (this project)

[`src/middleware/api-key.middleware.ts`](../src/middleware/api-key.middleware.ts):

```ts
import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class ApiKeyMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const apiKey = req.headers['x-api-key'];

    if (apiKey !== 'secret-key-123') {
      throw new UnauthorizedException('Invalid API Key');
    }

    next();
  }
}
```

## Registering middleware

Middleware isn't wired up with a decorator on the handler; it's registered in a module's `configure()` method. This project applies it in [`src/app.module.ts`](../src/app.module.ts):

```ts
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ApiKeyMiddleware } from './middleware/api-key.middleware';

@Module({ /* ... */ })
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(ApiKeyMiddleware).forRoutes('user');
  }
}
```

`forRoutes('user')` applies it to every route under the `user` controller's prefix. `forRoutes` also accepts a specific controller class, a `{ path, method }` object, or a wildcard path. Every request to `/user/*` without the header `x-api-key: secret-key-123` is rejected with `401 Unauthorized` before it reaches the controller.

## Functional middleware

**(illustrative — not used in this project)**. A middleware with no dependencies and no injected state can be a plain function instead of a class:

```ts
export function logger(req: Request, res: Response, next: NextFunction) {
  console.log(`Request...`);
  next();
}
```

```ts
consumer.apply(logger).forRoutes(CatsController);
```

Source: [NestJS — Middleware](https://docs.nestjs.com/middleware).

## Multiple middleware & excluding routes

Apply several middleware in sequence with a comma-separated list — they run in the order given:

```ts
consumer.apply(cors(), helmet(), logger).forRoutes(CatsController);
```

Exclude specific routes from a middleware that's otherwise applied broadly:

```ts
consumer
  .apply(LoggerMiddleware)
  .exclude(
    { path: 'cats', method: RequestMethod.GET },
    'cats/{*splat}',
  )
  .forRoutes(CatsController);
```

Source: [NestJS — Middleware](https://docs.nestjs.com/middleware).

## When to use / when to avoid

**Use it for:** API key/header checks that apply module-wide, request logging, CORS, cookie/body parsing, anything you'd otherwise bolt onto every route by hand.

**Avoid it for:** anything that depends on knowing which specific handler was matched (middleware runs before route resolution finishes) or that needs to read metadata set with `@SetMetadata()` on a handler — middleware never receives an `ExecutionContext`, only `req`/`res`/`next`. Reach for a [guard](./03_guards.md) instead.

## Best practices

- Keep middleware fast and side-effect-light — it runs on every matching request, including ones a guard would later reject anyway.
- Scope it with `forRoutes()`/`exclude()` rather than applying it globally and branching on `req.url` inside the middleware (see pitfall below).
- Prefer a class (`NestMiddleware`) over a function when the middleware needs DI (e.g. injecting a config service to read the real API key instead of hardcoding it).

## Common pitfalls

**Hardcoding secrets in middleware**, as this project's `ApiKeyMiddleware` currently does (`'secret-key-123'`). Fine for a tutorial; in a real app, inject a config service and read the key from an environment variable instead.

**String-matching `req.url`/`req.originalUrl` to fake route-scoping.** This duplicates what `forRoutes()`/`exclude()` already do, and it silently breaks the moment a route is renamed or nested differently:

```ts
// pitfall
use(req: Request, res: Response, next: NextFunction) {
  if (req.originalUrl.startsWith('/user')) { /* ... */ } // fragile, and forRoutes() does this correctly already
  next();
}
```

**Forgetting that middleware order in `.apply(A, B, C)` is the execution order.** If `B` depends on something `A` attaches to the request, `A` must be listed first.
