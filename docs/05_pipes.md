# 05 · Pipes

## Table of contents

- [What a pipe is](#what-a-pipe-is)
- [Built-in pipes (this project)](#built-in-pipes-this-project)
- [Custom pipes](#custom-pipes)
- [Validation and transformation with DTOs](#validation-and-transformation-with-dtos)
- [`ValidationPipe` options](#validationpipe-options)
- [When to use / when to avoid](#when-to-use--when-to-avoid)
- [Best practices](#best-practices)
- [Common pitfalls](#common-pitfalls)

## What a pipe is

A pipe runs after guards and interceptors' pre-handler code, just before the route handler, on a per-parameter basis. It either transforms an incoming value into the type the handler expects, or rejects an invalid value with an HTTP error (`400 Bad Request` by default). A pipe can be applied to one parameter, a handler, a controller, or the whole application.

## Built-in pipes (this project)

Nest includes pipes for common conversions and checks: `ParseIntPipe`, `ParseBoolPipe`, `ParseUUIDPipe`, `ParseEnumPipe`, `ParseArrayPipe`, `DefaultValuePipe`. [`src/user/user.controller.ts`](../src/user/user.controller.ts) uses `ParseIntPipe` on every route with an `:id` param:

```ts
@Get(':id')
getUserById(@Param('id', ParseIntPipe) id: number): unknown {
  return this.userService.findOneUser(id);
}

@Delete(':id')
@UseGuards(RoleGuard)
deleteUser(@Param('id', ParseIntPipe) id: number): unknown {
  return this.userService.deleteUser(id);
}
```

`GET /user/42` passes the number `42` to `getUserById`. `GET /user/not-a-number` is rejected with `400 Bad Request` before the handler runs — route params arrive as strings, so without `ParseIntPipe` you'd get `id === "42"` instead of `id === 42`.

## Custom pipes

**(illustrative — no custom pipe exists in this project yet)**. Implement `PipeTransform` when the built-in pipes don't cover the required transformation:

```ts
import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class TrimPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (typeof value !== 'string') {
      throw new BadRequestException('A text value is required');
    }

    return value.trim();
  }
}
```

```ts
@Get('search')
search(@Query('term', TrimPipe) term: string) {
  return { term };
}
```

## Validation and transformation with DTOs

`class-validator` supplies decorators that describe validation rules; `class-transformer` converts plain request data into class instances. Nest's `ValidationPipe` connects both to the request pipeline. Both packages are already installed in this project (see `package.json`).

A DTO must be a **class**, not an interface, because its decorators and type metadata need to exist at runtime. **(this project)** — [`src/user/dto/create-user.dto.ts`](../src/user/dto/create-user.dto.ts):

```ts
import { IsEmail, IsString, MinLength } from 'class-validator';

export class CreateUserDto {
  @IsString()
  @MinLength(3)
  name!: string;

  @IsEmail()
  email!: string;
}
```

[`src/user/dto/update-user.dto.ts`](../src/user/dto/update-user.dto.ts) reuses it instead of duplicating fields:

```ts
import { PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(CreateUserDto) {}
```

`PartialType` makes every field of `CreateUserDto` optional — appropriate for a `PATCH`/`PUT` where the caller may only send some fields.

`ValidationPipe` is registered globally in [`src/main.ts`](../src/main.ts):

```ts
import { ValidationPipe } from '@nestjs/common';

app.useGlobalPipes(new ValidationPipe());
```

Then the handler just types the body with the DTO:

```ts
@Post()
createUser(@Body() createUserDto: CreateUserDto): unknown {
  return this.userService.createUser(createUserDto);
}
```

For `POST /user` with `{ "name": "Al", "email": "not-an-email" }`, `@MinLength(3)` and `@IsEmail()` both fail and the request is rejected with `400 Bad Request` before `createUser` runs.

## `ValidationPipe` options

The `ValidationPipe()` call in this project's `main.ts` takes **no options** — it validates using whatever decorators exist on the DTO, but does not auto-convert primitive types and does not strip/reject unexpected extra properties. `ValidationPipe` accepts an options object to opt into stricter behavior:

```ts
new ValidationPipe({
  transform: true,           // auto-convert payloads to the DTO's declared types
  whitelist: true,           // strip properties not declared on the DTO
  forbidNonWhitelisted: true, // reject the request instead of silently stripping
})
```

This is a suggestion for hardening the pipeline, not a description of what this project currently does — check `main.ts` directly if you need to confirm current behavior. (Verified against the running app: `POST /user` with an extra `extraField` in the body currently comes back with `extraField` intact in the response — confirming this project's `ValidationPipe()` does not whitelist/strip today.)

Source: [NestJS — Pipes, class validator](https://docs.nestjs.com/pipes#class-validator).

Like guards, interceptors, and filters, a pipe registered with `app.useGlobalPipes(new ValidationPipe())` in `main.ts` is instantiated outside the DI container and can't inject dependencies. For a global pipe that needs DI, use the `APP_PIPE` provider token instead:

```ts
import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useClass: ValidationPipe,
    },
  ],
})
export class AppModule {}
```

Source: [NestJS — Pipes, binding pipes](https://docs.nestjs.com/pipes#binding-pipes).

## When to use / when to avoid

**Use it for:** type coercion and validation of individual handler arguments — the shape of `@Param`/`@Query`/`@Body`.

**Avoid it for:** business rules that need to check against other data (e.g. "is this email already taken?" needs a database lookup) — that belongs in the service layer, not a pipe. A pipe should validate the *shape* of the input, not query external state to validate its *meaning*.

## Best practices

- Model request bodies as DTO classes with `class-validator` decorators rather than validating fields by hand in the controller (see [00 · Common pitfalls](./00_request_lifecycle.md#common-pitfalls)).
- Reuse a `CreateXDto` for updates via `PartialType()` instead of writing a near-duplicate class, as this project does for `UpdateUserDto`.
- Register `ValidationPipe` once, globally, rather than repeating `@UsePipes(ValidationPipe)` on every controller.

## Common pitfalls

**Assuming `ValidationPipe()` without options also transforms and whitelists.** Those are opt-in flags (`transform`, `whitelist`, `forbidNonWhitelisted`) — a bare `new ValidationPipe()` only runs the validators; it won't coerce a numeric string to a number or drop properties the DTO doesn't declare.

**Forgetting `ParseIntPipe`/`ParseUUIDPipe` on route params.** Every value from `@Param()`/`@Query()` arrives as a string; comparing it to a number (`user.id === id`) without parsing first will always be `false`.

**Putting a database check inside a pipe.** A pipe runs before the handler and has no natural place to inject a repository/service the way a controller or guard does — data-dependent validation (uniqueness, existence) belongs in the service.
