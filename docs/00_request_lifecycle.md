# 00 · Request lifecycle

## Table of contents

- [Overview](#overview)
- [The diagram](#the-diagram)
- [Stage reference table](#stage-reference-table)
- [Common pitfalls](#common-pitfalls)
- [Further reading](#further-reading)

## Overview

Every incoming HTTP request moves through a fixed pipeline before a response goes out. Each stage can short-circuit the request — reject it, redirect it, throw — before it ever reaches the next one. This file is the map; each stage gets its own detailed file with examples, best practices, and pitfalls.

Source of truth: [NestJS — Request lifecycle](https://docs.nestjs.com/faq/request-lifecycle).

## The diagram

```text
HTTP Request
   │
   ▼
Middleware            (raw req/res, no route metadata yet)
   │
   ▼
Guards                 (route matched — allow/deny access)
   │
   ▼
Interceptors (pre)     (before the handler runs)
   │
   ▼
Pipes                  (validate/transform handler arguments)
   │
   ▼
Controller             (parses the HTTP concern, delegates to a service)
   │
   ▼
Service                (business logic)
   │
   ▼
Database / external services (repository, ORM, HTTP client, queue, cache)
   │
   ▼
Service → Controller   (result flows back up)
   │
   ▼
Interceptors (post)    (transform/log the outgoing response)
   │
   ▼
HTTP Response
```

An exception thrown at **any** stage skips everything below it and goes straight to an exception filter, which is what actually writes the error response. A guard, pipe, service, etc. that throws does **not** continue down the pipeline — see [09 · Exceptions & filters](./09_exceptions_and_filters.md) for how filters resolve, which is a different (and counter-intuitive) order from guards/interceptors.

## Stage reference table

| Stage | When it runs | Best used for | Avoid using it for |
| --- | --- | --- | --- |
| [Middleware](./02_middleware.md) | Before routing; sees raw `req`/`res` only | Cross-cutting concerns with no need for route context: API key/header checks, request logging, CORS, body parsing | Anything that needs to know which controller/handler matched, or needs DI-scoped request data (use a guard or interceptor instead) |
| [Guards](./03_guards.md) | After routing, before the handler | Authorization: is this caller allowed to hit this handler? (roles, permissions, ownership) | Data validation/transformation (use pipes) or logging/response shaping (use interceptors) — guards should only return true/false or throw |
| [Interceptors](./04_interceptors.md) | Wrap the handler call (before **and** after) | Logging, response transformation, caching, timing, retry logic — anything that needs code both before and after the handler | Rejecting a request outright based on identity/permissions (that's a guard's job, and it runs earlier so it's cheaper) |
| [Pipes](./05_pipes.md) | Just before the handler runs, per-parameter | Validating and transforming individual arguments (`@Param`, `@Query`, `@Body`) — type coercion, DTO validation | Business rules that depend on other services/database state (that belongs in the service layer) |
| [Controllers](./06_controllers.md) | Handler execution | Routing HTTP requests to the right service call, shaping the HTTP response (status code, headers) | Business logic, direct database/ORM calls, external HTTP calls — keep controllers thin |
| [Services (providers)](./07_providers_and_dependency_injection.md) | Called from the controller | Business logic, orchestrating multiple repositories/APIs, enforcing invariants | Reading `Request`/`Response` objects directly — services should stay HTTP-agnostic so they're reusable (e.g. from a queue consumer or CLI) |
| [Database / external services](./08_database_and_external_services.md) | Called from the service | Persistence, calls to other APIs, queues, caches | Calling these directly from a controller or guard — skips the service layer's validation/transaction boundaries |

## Common pitfalls

**Putting authorization in middleware instead of a guard.** Middleware has no `ExecutionContext`, so it can't read `@SetMetadata()` roles or reflect on the handler. This forces string-matching on `req.url`, which breaks the moment a route is renamed.

```ts
// pitfall: middleware guessing at routes
use(req: Request, res: Response, next: NextFunction) {
  if (req.originalUrl.startsWith('/admin') && req.headers['role'] !== 'admin') {
    throw new UnauthorizedException(); // fragile — duplicates guard logic, breaks on route changes
  }
  next();
}
```

Use a [guard](./03_guards.md) instead — it receives `ExecutionContext` and can use `Reflector` to read metadata set on the specific handler, regardless of its path.

**Doing validation in the controller instead of a pipe/DTO.** It works, but it's easy to forget on a new endpoint and it can't be reused across handlers.

```ts
// pitfall: manual, easy-to-forget validation
@Post()
createUser(@Body() body: any) {
  if (!body.email) throw new BadRequestException('email is required'); // repeated on every handler, no type safety
  return this.userService.createUser(body);
}
```

A [DTO + `ValidationPipe`](./05_pipes.md) validates consistently and gives you a typed `body` for free.

**Calling the database or an external API straight from a controller.** It couples the HTTP layer to persistence details and makes the logic untestable without spinning up HTTP.

```ts
// pitfall: controller reaching past the service layer
@Get(':id')
async getUser(@Param('id') id: string) {
  return this.usersRepository.findOneBy({ id: Number(id) }); // controller now knows about the ORM
}
```

Route it through the service (`this.userService.findOne(id)`); the service owns the repository/ORM call, and the controller stays a thin HTTP adapter.

**Throwing inside an interceptor's `next.handle()` pipe and expecting a guard-like rejection.** Since interceptors wrap the handler, an error thrown in the `pipe()` chain still has to unwind through every interceptor above it — more overhead than rejecting early in a guard.

```ts
// pitfall: authorization logic living in an interceptor
intercept(context: ExecutionContext, next: CallHandler) {
  const req = context.switchToHttp().getRequest();
  if (!req.user) throw new UnauthorizedException(); // runs after guards already let the request through
  return next.handle();
}
```

If it's "can this request proceed at all," it belongs in a guard, which runs earlier and is designed for exactly this.

## Further reading

- [01 · The HTTP request](./01_http_request.md)
- [02 · Middleware](./02_middleware.md)
- [03 · Guards](./03_guards.md)
- [04 · Interceptors](./04_interceptors.md)
- [05 · Pipes](./05_pipes.md)
- [06 · Controllers](./06_controllers.md)
- [07 · Providers & dependency injection](./07_providers_and_dependency_injection.md)
- [08 · Database & external services](./08_database_and_external_services.md)
- [09 · Exceptions & filters](./09_exceptions_and_filters.md)
