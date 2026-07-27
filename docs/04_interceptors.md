# 04 · Interceptors

## Table of contents

- [What an interceptor is](#what-an-interceptor-is)
- [Example (this project)](#example-this-project)
- [Applying interceptors](#applying-interceptors)
- [Where interceptors sit in the request/response cycle](#where-interceptors-sit-in-the-requestresponse-cycle)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Best practices](#best-practices)
- [Common pitfalls](#common-pitfalls)

## What an interceptor is

An interceptor wraps a route handler call — it can run code **before** the handler executes and, because it returns an RxJS `Observable`, run code again on the way back **after** the handler resolves. Use one to log, transform a response, cache, measure request time, or retry.

## Example (this project)

[`src/utils/transform.interceptor.ts`](../src/utils/transform.interceptor.ts) wraps every response in a standard `{ statusCode, message, data }` envelope:

```ts
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { Response } from 'express';

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const response = context.switchToHttp().getResponse<Response>();
    const statusCode = response.statusCode ?? 200;

    return next.handle().pipe(
      map((data: T) => ({
        statusCode,
        message: 'Request successful',
        data,
      })),
    );
  }
}
```

`next.handle()` is the observable representing "run the route handler." Piping `map()` onto it runs *after* the handler returns, transforming whatever it returned.

## Applying interceptors

This project registers it globally in [`src/main.ts`](../src/main.ts):

```ts
app.useGlobalInterceptors(new TransformInterceptor());
```

Every response from every controller now comes back shaped as `{ statusCode, message, data }`. It could instead be scoped to one handler or controller with `@UseInterceptors(TransformInterceptor)`.

Like guards and pipes, an interceptor registered this way in `main.ts` can't use dependency injection. For a global interceptor that needs DI, use the `APP_INTERCEPTOR` provider token:

```ts
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TransformInterceptor } from './utils/transform.interceptor';

@Module({
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformInterceptor,
    },
  ],
})
export class AppModule {}
```

Source: [NestJS — Interceptors, binding interceptors](https://docs.nestjs.com/interceptors#binding-interceptors).

## Where interceptors sit in the request/response cycle

```text
middleware → guards → interceptor (before next.handle()) → pipes → route handler
          ← interceptor (RxJS operators after next.handle()) ← response
```

If the handler or a later step throws, Nest routes the error to an exception filter instead of continuing the normal response path — though an interceptor can still observe that error with RxJS's `catchError` if it wants to log or transform it. See [00 · Request lifecycle](./00_request_lifecycle.md) for the full diagram and [09 · Exceptions & filters](./09_exceptions_and_filters.md) for how filters resolve.

## When to use / when to avoid

**Use it for:** response shaping/enveloping (like `TransformInterceptor` above), request/response logging, measuring handler duration, caching a response, retrying a failed call.

**Avoid it for:** deciding whether a request is allowed to proceed at all — that's strictly a [guard](./03_guards.md)'s job, and guards run earlier, so rejecting there is cheaper (no wasted work building an `Observable` chain for a request that was never going to succeed).

## Best practices

- Keep the `map()`/`tap()` pipeline pure — no side effects that depend on the interceptor running more than once per request.
- If you need per-route behavior tied to metadata (e.g. "only wrap the response for handlers marked `@Public()`"), read it with `Reflector` the same way a guard would (see [03 · Guards](./03_guards.md#a-more-reusable-pattern-reflector--setmetadata)).
- Prefer one focused interceptor per concern (logging, transforming, caching) over one interceptor doing all three — they compose via `@UseInterceptors(A, B)` cleanly.

## Common pitfalls

**Forgetting to call/return `next.handle()`.** If `intercept()` doesn't call `next.handle()` at all, the route handler never runs and the request hangs (no response is ever emitted).

**Authorization logic living in an interceptor instead of a guard:**

```ts
// pitfall
intercept(context: ExecutionContext, next: CallHandler) {
  const req = context.switchToHttp().getRequest();
  if (!req.user) throw new UnauthorizedException(); // runs after guards already let the request through
  return next.handle();
}
```

By the time an interceptor runs, guards have already approved the request — rejecting here is strictly later (and more wasteful) than rejecting in a guard.

**Combining a response-wrapping interceptor (like `TransformInterceptor`) with `@Res()`.** A handler that grabs the raw `Response` and calls `res.json(...)` bypasses the value `next.handle()` would otherwise emit, so the global interceptor never gets a chance to wrap it. See [01 · Common pitfalls](./01_http_request.md#common-pitfalls).
