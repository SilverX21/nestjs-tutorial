# 06 · Controllers

## Table of contents

- [What a controller is](#what-a-controller-is)
- [Class-level decorators](#class-level-decorators)
- [Method-level (route) decorators](#method-level-route-decorators)
- [How decorators work under the hood](#how-decorators-work-under-the-hood)
- [Keeping controllers thin](#keeping-controllers-thin)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Best practices](#best-practices)
- [Common pitfalls](#common-pitfalls)

## What a controller is

A controller is the class that receives an HTTP request after it has passed through middleware, guards, interceptors (pre), and pipes. Its job is to translate an HTTP concept (a route, a set of params/query/body) into a call on a service, and translate the service's return value back into an HTTP response.

## Class-level decorators

| Decorator             | Usage                                                                       |
| --------------------- | ---------------------------------------------------------------------------- |
| `@Module()`           | Declares a module and its `imports`, `controllers`, `providers`, `exports`  |
| `@Controller('path')` | Declares a controller and its base route prefix                             |
| `@Injectable()`       | Marks a class as a provider that can be dependency-injected                  |

**(this project)** — [`src/user/user.controller.ts`](../src/user/user.controller.ts):

```ts
@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}
  // ...
}
```

Every route defined in this class is prefixed with `/user`.

## Method-level (route) decorators

| Decorator                                                                              | Usage                                               |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `@Get()` / `@Post()` / `@Put()` / `@Patch()` / `@Delete()` / `@Options()` / `@Head()`   | Bind a handler to an HTTP method (+ optional path)  |
| `@All()`                                                                                | Bind a handler to every HTTP method                  |
| `@HttpCode()`                                                                           | Override the default response status code            |
| `@Header()`                                                                             | Set a custom response header                          |
| `@Redirect()`                                                                           | Redirect the response to a given URL                  |

**(this project)**:

```ts
@Get()
getUsers(@Query('name') name: string): unknown { /* GET /user */ }

@Get(':id')
getUserById(@Param('id', ParseIntPipe) id: number): unknown { /* GET /user/:id */ }

@Post()
createUser(@Body() createUserDto: CreateUserDto): unknown { /* POST /user */ }

@Put(':id')
updateUser(/* ... */): unknown { /* PUT /user/:id */ }

@Delete(':id')
@UseGuards(RoleGuard)
deleteUser(@Param('id', ParseIntPipe) id: number): unknown { /* DELETE /user/:id */ }
```

## How decorators work under the hood

Decorators are functions that attach metadata to a class, method, or parameter at design time. Nest's DI container and request pipeline read that metadata at runtime to know how to instantiate providers, route requests, and extract data from the incoming request. You can build your own with `createParamDecorator()` (parameter-level, see [01 · Custom parameter decorators](./01_http_request.md#custom-parameter-decorators)) or `SetMetadata()` (class/method-level, read back via `Reflector` — see [03 · Guards](./03_guards.md#a-more-reusable-pattern-reflector--setmetadata)).

## Keeping controllers thin

A controller should parse the request and delegate; the service owns the logic. **(this project)** — `UserController.createUser` doesn't touch business rules itself:

```ts
@Post()
createUser(@Body() createUserDto: CreateUserDto): unknown {
  return this.userService.createUser(createUserDto);
}
```

Everything about *how* a user gets created — logging, ID assignment, storage — lives in [`UserService`](../src/user/user.service.ts), not here. See [07 · Providers & dependency injection](./07_providers_and_dependency_injection.md).

## When to use / when to avoid

**Use a controller for:** routing, reading request data via parameter decorators, choosing a status code/header, calling exactly one (or a small, related set of) service method(s).

**Avoid putting in a controller:** business rules, direct database/ORM calls, calls to external APIs, manual validation that a DTO + pipe could do instead (see [05 · Pipes](./05_pipes.md)). If a handler body is more than a few lines that aren't about HTTP concerns, that logic likely belongs in the service.

## Best practices

- One controller per resource/domain concept (`UserController`, `ProductsController`), matching the module it belongs to.
- Order static routes before dynamic ones on the same base path (see pitfall below) — this is a routing constraint, not a style preference.
- Let the return value's type communicate the contract; avoid `unknown` return types in real code (this project uses `unknown` in a few places, which is worth tightening once the DTOs stabilize).

## Common pitfalls

**Static routes must be declared before dynamic routes with the same prefix.** This project's own source comment in [`user.controller.ts`](../src/user/user.controller.ts) captures it:

> `@Get('all')` should be placed before `@Get(':id')` — if you place it after, the dynamic route will take precedence and `/user/all` will never be reached, because `:id` matches the literal string `"all"` first.

```ts
// pitfall — 'all' never runs, ':id' always matches first
@Get(':id')
getUserById(@Param('id') id: string) { /* ... */ }

@Get('all')
getAllUsers() { /* unreachable */ }
```

```ts
// correct — static route registered first
@Get('all')
getAllUsers() { /* ... */ }

@Get(':id')
getUserById(@Param('id') id: string) { /* ... */ }
```

**Returning `unknown` and relying on the caller to know the shape.** It compiles, but it defeats the purpose of typed DTOs/responses — prefer a concrete return type (an entity, a DTO, or a `Promise<X>`).

**Reaching into `@Req()` for something a decorator already extracts.** Costs you the type safety and testability of `@Param()`/`@Query()`/`@Body()` for no benefit — see [01 · When to use / when to avoid](./01_http_request.md#when-to-use--when-to-avoid).
