# 09 · Exceptions & filters

## Table of contents

- [Built-in HTTP exceptions](#built-in-http-exceptions)
- [Example (this project)](#example-this-project)
- [Custom exception filters](#custom-exception-filters)
- [Binding filters](#binding-filters)
- [How filters resolve (and why it's different from guards/interceptors)](#how-filters-resolve-and-why-its-different-from-guardsinterceptors)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Best practices](#best-practices)
- [Common pitfalls](#common-pitfalls)

## Built-in HTTP exceptions

Throw an HTTP exception when a request cannot be completed. Nest's built-in global exception filter catches it and sends the matching status code and a JSON body, instead of a generic `500 Internal Server Error`.

| Exception | Status |
| --- | --- |
| `BadRequestException` | 400 |
| `UnauthorizedException` | 401 |
| `ForbiddenException` | 403 |
| `NotFoundException` | 404 |

## Example (this project)

[`src/user/user.service.ts`](../src/user/user.service.ts):

```ts
findOneUser(id: number) {
  this.usersLogger.log(`[LOG] Fetching user with id: ${id}`);

  const user = this.users.find((user) => user.id === id);

  if (!user) {
    throw new NotFoundException(`User with id ${id} not found`);
  }

  return user;
}
```

For `GET /user/99`, Nest responds with `404` and a body such as `{ "statusCode": 404, "message": "User with id 99 not found" }`. `RoleGuard` ([`src/guards/role.guard.ts`](../src/guards/role.guard.ts)) and `ApiKeyMiddleware` ([`src/middleware/api-key.middleware.ts`](../src/middleware/api-key.middleware.ts)) both throw `UnauthorizedException` the same way — a thrown exception from a guard or middleware is caught by the exact same global filter as one thrown from a service.

## Custom exception filters

**(illustrative — no custom filter exists in this project; `nest g filter` has not been run yet)**. Nest's default filter produces a generic body for anything that isn't an `HttpException`. To customize the shape of error responses, implement `ExceptionFilter` and bind it with `@Catch()`:

```ts
import { ExceptionFilter, Catch, ArgumentsHost, HttpException } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
```

`@Catch(HttpException)` scopes it to `HttpException` (and subclasses); leaving `@Catch()` empty catches everything, including non-HTTP errors thrown by a bug.

Source: [NestJS — Exception filters](https://docs.nestjs.com/exception-filters).

## Binding filters

```ts
@UseFilters(new HttpExceptionFilter())
@Post()
createUser(@Body() createUserDto: CreateUserDto) { /* ... */ }
```

For a global filter, `app.useGlobalFilters(new HttpExceptionFilter())` in `main.ts` works but — like guards/interceptors registered the same way — **cannot inject dependencies**. A global filter that needs DI is registered as a provider instead:

```ts
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { HttpExceptionFilter } from './http-exception.filter';

@Module({
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule {}
```

## How filters resolve (and why it's different from guards/interceptors)

Guards and interceptors resolve **global-first**: global instances run, then controller-level, then route-level. Exception filters resolve the opposite way — **lowest level first**: a route-bound filter gets the first chance to catch the exception, then controller-level, then global. Once a lower-level filter has handled an exception, a higher-level filter never sees it.

Source: [NestJS — Request lifecycle, Filters](https://docs.nestjs.com/faq/request-lifecycle).

## When to use / when to avoid

**Use a custom filter for:** a consistent error response shape across the whole API (timestamps, request paths, error codes for a frontend to key off of), or translating a third-party library's exceptions (e.g. a database driver error) into an `HttpException`.

**Avoid writing a filter for:** something a subclass of `HttpException` already solves. If you're just choosing a status code and a message, `throw new ForbiddenException('...')` (as this project already does) is simpler than a custom filter — reach for a filter when you need to reshape *every* error response consistently, not to throw one specific error.

## Best practices

- Throw the most specific built-in exception available (`NotFoundException`, `UnauthorizedException`, ...) rather than a bare `HttpException(message, status)` — it documents intent and is easier to search for.
- Keep custom exception filters about *presentation* (response shape, logging, metrics) — not about deciding whether an error occurred; that decision was already made by whatever threw.
- Remember a filter only runs when something throws — it is not a substitute for a guard/pipe that prevents the bad request in the first place.

## Common pitfalls

**Expecting a route-level filter and a global filter to both see the same exception.** Per the resolution order above, the first (lowest-level) filter to match wins — a global filter added "just in case" won't run if a controller-level filter already caught it.

**Registering a DI-dependent filter with `app.useGlobalFilters()` in `main.ts`.** Same trap as guards/interceptors — any constructor dependency comes back `undefined` because the DI container isn't involved. Use the `APP_FILTER` provider pattern above.

**Returning `{ message: 'User not found' }` from a service instead of throwing.** This project's `UserService.updateUser`/`deleteUser` do this today (`return { message: 'User not found' }`) instead of throwing `NotFoundException`, unlike `findOneUser`, which does throw. The inconsistency means a client gets `200 OK` with an error message in the body for one endpoint, and a real `404` for another — worth aligning on one convention.
