# 01 · The HTTP request

## Table of contents

- [Route params vs. query string vs. request body](#route-params-vs-query-string-vs-request-body)
- [Parameter decorators](#parameter-decorators)
- [Custom parameter decorators](#custom-parameter-decorators)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Common pitfalls](#common-pitfalls)

## Route params vs. query string vs. request body

|                  | Route params                                 | Query string                                                 | Request body                        |
| ---------------- | --------------------------------------------- | ------------------------------------------------------------ | ------------------------------------ |
| Example          | `/users/:id` → `/users/42`                    | `/users?sort=asc`                                             | `POST /users` with JSON payload      |
| NestJS decorator | `@Param('id')`                                | `@Query('sort')`                                              | `@Body()`                            |
| Use for          | Identifying a specific resource               | Filtering, sorting, pagination, optional/toggleable options  | Creating/updating a resource's data  |
| Recommended on   | `GET/PUT/DELETE/PATCH` for a single resource  | `GET` (lists, search, filters)                                | `POST/PUT/PATCH`                     |

Rule of thumb: params identify _which_ resource, query strings adjust _how_ you fetch it, and the body carries the _data_ being sent.

**(this project)** — [`src/user/user.controller.ts`](../src/user/user.controller.ts) uses all three:

```ts
@Get()
getUsers(@Query('name') name: string): unknown {
  return this.userService.findAllUsers(name);
}

@Get(':id')
getUserById(@Param('id', ParseIntPipe) id: number): unknown {
  return this.userService.findOneUser(id);
}

@Post()
createUser(@Body() createUserDto: CreateUserDto): unknown {
  return this.userService.createUser(createUserDto);
}
```

## Parameter decorators

| Decorator                | Extracts                                                                     |
| ------------------------ | ----------------------------------------------------------------------------- |
| `@Param(key?)`           | Route params (`req.params`)                                                   |
| `@Query(key?)`           | Query string (`req.query`)                                                    |
| `@Body(key?)`            | Request body (`req.body`)                                                     |
| `@Headers(key?)`         | Request headers                                                               |
| `@Req()` / `@Request()`  | The raw request object                                                        |
| `@Res()` / `@Response()` | The raw response object (opts you out of Nest's automatic response handling)  |
| `@Session()`             | `req.session`                                                                 |
| `@Ip()`                  | Requester's IP address                                                        |
| `@HostParam(key?)`       | Dynamic sub-domain tokens from `@Controller({ host: ... })`                   |

## Custom parameter decorators

**(illustrative — not used in this project yet)**. When you find yourself repeating the same extraction logic (e.g. `req.user` after an auth guard has attached it), wrap it in `createParamDecorator`:

```ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const User = createParamDecorator(
  (data: string, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    return data ? user?.[data] : user;
  },
);
```

```ts
@Get('me')
getProfile(@User('email') email: string) {
  return { email };
}
```

Source: [NestJS — Custom decorators](https://docs.nestjs.com/custom-decorators).

## When to use / when to avoid

- Prefer `@Param()` / `@Query()` / `@Body()` over `@Req()` — they're easier to unit test (no need to mock a request object) and self-document what the handler actually reads.
- Reach for `@Req()` only when you need something Nest doesn't expose a decorator for (e.g. a library-specific property some middleware attached to the request).
- Avoid `@Res()` unless you specifically need to control the raw response (e.g. streaming a file, setting a cookie library that needs the native response object). Using it disables Nest's automatic handling of return values, **and** it silently breaks any global interceptor that expects to transform the response (see pitfall below).

## Common pitfalls

**Mixing `@Res()` with a global response-transforming interceptor.** This project registers `TransformInterceptor` globally in [`src/main.ts`](../src/main.ts), which wraps every returned value in `{ statusCode, message, data }` (see [04 · Interceptors](./04_interceptors.md)). If a handler uses `@Res() res: Response` and calls `res.json(...)` directly, Nest no longer manages the response — the interceptor's `next.handle()` observable never resolves the way Nest expects, and the wrapping does not happen. If you must use `@Res()` for one handler, pass `{ passthrough: true }` (`@Res({ passthrough: true }) res: Response`) so Nest still applies the normal response pipeline to your return value.

**Trusting `@Query()`/`@Param()` values without a pipe.** Everything arriving through params/query/headers is a string by default. `getUserById(@Param('id') id)` without `ParseIntPipe` gives you `id === "42"`, not `42` — see [05 · Pipes](./05_pipes.md).
