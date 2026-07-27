# 03 · Guards

## Table of contents

- [What a guard is](#what-a-guard-is)
- [Example (this project)](#example-this-project)
- [Applying guards](#applying-guards)
- [Global guards](#global-guards)
- [A more reusable pattern: `Reflector` + `@SetMetadata`](#a-more-reusable-pattern-reflector--setmetadata)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Best practices](#best-practices)
- [Common pitfalls](#common-pitfalls)

## What a guard is

A guard runs after middleware and before interceptors/pipes, and decides whether a given request is allowed to reach the route handler at all. Use it for authorization: checking a role, a permission, or an ownership rule tied to the specific handler being called. A guard implements `CanActivate` and returns (or resolves to) `true` to allow the request, `false` to reject it with `403 Forbidden`, or throws an exception for a custom response.

Unlike middleware, a guard receives an `ExecutionContext`, so it knows exactly which controller and handler matched — which is what lets it read metadata attached with `@SetMetadata()`.

## Example (this project)

[`src/guards/role.guard.ts`](../src/guards/role.guard.ts):

```ts
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

@Injectable()
export class RoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request: Request = context.switchToHttp().getRequest();
    const role = request.headers['role'];

    if (role !== 'admin') {
      throw new UnauthorizedException(
        'You do not have permission to access this resource',
      );
    }

    return true;
  }
}
```

## Applying guards

A guard is applied with the `@UseGuards()` decorator, directly on a handler or a whole controller. In [`src/user/user.controller.ts`](../src/user/user.controller.ts):

```ts
@Delete(':id')
@UseGuards(RoleGuard)
deleteUser(@Param('id', ParseIntPipe) id: number): unknown {
  return this.userService.deleteUser(id);
}
```

`DELETE /user/1` without a `role: admin` header is rejected with `401 Unauthorized` before `deleteUser` runs.

## Global guards

`app.useGlobalGuards(new RoleGuard())` in `main.ts` applies a guard to every route — but a guard instantiated this way (outside the DI container) **cannot inject dependencies**. For a global guard that needs DI (e.g. it injects a `ConfigService` or a `UsersService`), register it as a provider using the `APP_GUARD` token instead:

```ts
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { RoleGuard } from './guards/role.guard';

@Module({
  providers: [
    {
      provide: APP_GUARD,
      useClass: RoleGuard,
    },
  ],
})
export class AppModule {}
```

Source: [NestJS — Guards, binding guards](https://docs.nestjs.com/guards#binding-guards).

## A more reusable pattern: `Reflector` + `@SetMetadata`

**(illustrative — this project's `RoleGuard` hardcodes `'admin'`)**. The official, reusable way to parameterize a guard per-handler is a custom decorator backed by `SetMetadata`, read back with `Reflector`:

```ts
// roles.decorator.ts
import { SetMetadata } from '@nestjs/common';

export const Roles = (...roles: string[]) => SetMetadata('roles', roles);
```

```ts
// roles.guard.ts
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.get<string[]>('roles', context.getHandler());
    if (!requiredRoles) return true; // no @Roles() decorator on this handler — allow it

    const { user } = context.switchToHttp().getRequest();
    return requiredRoles.includes(user?.role);
  }
}
```

```ts
@Delete(':id')
@Roles('admin')
@UseGuards(RolesGuard)
deleteUser(@Param('id', ParseIntPipe) id: number) { /* ... */ }
```

This lets one guard serve every role check in the app instead of writing a new `Injectable` per role. Source: [NestJS — Execution context, reflection and metadata](https://docs.nestjs.com/fundamentals/execution-context#reflection-and-metadata).

## When to use / when to avoid

**Use it for:** authorization decisions — role checks, permission checks, ownership checks — anything answerable with a yes/no before the handler runs.

**Avoid it for:** validating/transforming request data (that's a [pipe](./05_pipes.md)'s job) or anything that needs to run both before *and* after the handler (that's an [interceptor](./04_interceptors.md)'s job). A guard that returns transformed data or wraps the response is a sign the logic belongs elsewhere.

## Best practices

- Keep a guard's `canActivate` fast and side-effect-free — it runs on every matching request, including the vast majority that will be allowed through.
- Prefer the `Reflector` + `@SetMetadata` pattern over hardcoding a single role/value in the guard, once you have more than one variant of the same check.
- Throw a specific exception (`UnauthorizedException`, `ForbiddenException`) rather than just returning `false`, so the client gets a meaningful status/message instead of a generic `403`.

## Common pitfalls

**Typing the request as the wrong `Request`.** In this project's `RoleGuard`, `const request: Request = ...` has no corresponding `import { Request } from 'express'` (compare with [`api-key.middleware.ts`](../src/middleware/api-key.middleware.ts), which does import it). Without that import, TypeScript resolves `Request` to the ambient global Fetch API type instead of Express's — and because this project's `tsconfig.json` has `"noImplicitAny": false`, indexing `request.headers['role']` on the wrong type silently compiles instead of raising an error. It happens to work at runtime because Nest's HTTP adapter (Express) really does pass an Express request object — but the static type is misleading. Fix: `import { Request } from 'express';`.

**Forgetting a guard only returns `boolean`/`Promise<boolean>`/`Observable<boolean>`.** Guards aren't meant to modify the request or response — if you catch yourself mutating `req` inside a guard "for later," that state is better attached via a custom decorator (see [01 · Custom parameter decorators](./01_http_request.md#custom-parameter-decorators)) or produced by an interceptor.

**Registering a DI-dependent guard with `app.useGlobalGuards()` in `main.ts`.** It compiles, but any constructor dependency silently comes back `undefined` because Nest's DI container isn't involved. Use the `APP_GUARD` provider pattern above instead.
