## Description

NestJS tutorial by JavaScript MAstery. You can check it out [here](https://www.youtube.com/watch?v=Q6NpiIp-6WM)

## Project setup

```bash
$ npm install
```

## Update project packages

Use ncu to help you check the packages that need updates, you can check it out [here](https://www.npmjs.com/package/npm-check-updates)

```bash
$ npx npm-check-updates # checks for updates and prints them to the console
  npx npm-check-updates -u # installs the updates
```

### Generate code on NestJS

Use `nest generate` (alias `nest g`) to scaffold files and wire them into the module system automatically.

```bash
# module, controller, and service (most common)
$ nest g module user
$ nest g controller user
$ nest g service user

# other building blocks
$ nest g guard auth
$ nest g interceptor logging
$ nest g middleware logger
$ nest g pipe validation
$ nest g filter http-exception
$ nest g decorator roles
$ nest g gateway events
$ nest g provider custom
$ nest g class dto/create-user
$ nest g interface user
$ nest g resolver user          # GraphQL
$ nest g library my-lib         # monorepo library

# full CRUD resource (module + controller + service + DTOs + entity)
$ nest g resource products
```

Useful flags:

- `--no-spec` — skip test file generation
- `--flat` — do not create a subfolder for the generated files
- `--dry-run` — preview changes without writing files

### Build and run

```bash
$ nest build                    # compile TypeScript to dist/
$ nest start                    # run the compiled app
$ nest start --watch            # run with hot reload (development)
$ nest start --debug --watch    # run with debugger and hot reload
```

These map to the npm scripts in `package.json` (`npm run build`, `npm run start`, `npm run start:dev`, etc.).

### Other commands

```bash
$ nest info                     # list installed NestJS package versions
$ nest add @nestjs/swagger      # install and configure a schematic/library
$ nest --help                   # show all commands and options
$ nest g --help                 # show all generate schematics and options
```

## Route params vs query string vs request body

|                  | Route params                                 | Query string                                                | Request body                        |
| ---------------- | -------------------------------------------- | ----------------------------------------------------------- | ----------------------------------- |
| Example          | `/users/:id` → `/users/42`                   | `/users?sort=asc`                                           | `POST /users` with JSON payload     |
| NestJS decorator | `@Param('id')`                               | `@Query('sort')`                                            | `@Body()`                           |
| Use for          | Identifying a specific resource              | Filtering, sorting, pagination, optional/toggleable options | Creating/updating a resource's data |
| Recommended on   | `GET/PUT/DELETE/PATCH` for a single resource | `GET` (lists, search, filters)                              | `POST/PUT/PATCH`                    |

Rule of thumb: params identify _which_ resource, query strings adjust _how_ you fetch it, and the body carries the _data_ being sent.

## Pipes

Pipes run after guards and before a route handler. They either transform an incoming value into the type the handler expects or reject an invalid value with an HTTP error. A pipe can be applied to one parameter, a handler, a controller, or the whole application.

### Built-in pipes

Nest includes pipes for common conversions and checks, such as `ParseIntPipe`, `ParseBoolPipe`, `ParseUUIDPipe`, `ParseEnumPipe`, `ParseArrayPipe`, and `DefaultValuePipe`.

```ts
import {
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';

@Controller('users')
export class UserController {
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return { id };
  }

  @Get()
  findAll(@Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number) {
    return { page };
  }
}
```

`GET /users/42` passes the number `42` to `findOne`. `GET /users/not-a-number` is rejected with `400 Bad Request`. If `page` is omitted, `DefaultValuePipe` supplies `1` before `ParseIntPipe` converts it.

### Custom pipe

Implement `PipeTransform` when the built-in pipes do not cover the required transformation:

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

Apply it directly to a parameter:

```ts
@Get('search')
search(@Query('term', TrimPipe) term: string) {
  return { term };
}
```

### Validation and transformation with DTOs

`class-validator` supplies decorators that describe validation rules. `class-transformer` converts plain request data into class instances and can convert or normalize individual properties. Nest's `ValidationPipe` connects both packages to the request pipeline.

The packages are already included in this project. In a new Nest project, install them with:

```bash
$ npm install class-validator class-transformer
```

Create a DTO as a class, not an interface, because its decorators and type metadata must be available at runtime:

```ts
// create-user.dto.ts
import { Transform, Type } from 'class-transformer';
import { IsEmail, IsInt, IsString, Length, Min } from 'class-validator';

export class CreateUserDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 50)
  name: string;

  @IsEmail()
  email: string;

  @Type(() => Number)
  @IsInt()
  @Min(18)
  age: number;
}
```

Enable validation globally in `main.ts`:

```ts
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}
```

Then type the request body with the DTO:

```ts
@Post()
create(@Body() body: CreateUserDto) {
  return body;
}
```

For `{ "name": "  Ada  ", "email": "ada@example.com", "age": "36" }`, `@Transform` trims the name, `@Type(() => Number)` converts the age to `36`, and the validation decorators check every field. Invalid input receives `400 Bad Request`; undeclared properties are rejected because `forbidNonWhitelisted` is enabled.

## How decorators work in NestJS

Decorators are functions that attach metadata to a class, method, or parameter at design time. Nest's DI container and request pipeline read that metadata at runtime to know how to instantiate providers, route requests, and extract data from the incoming request. You can also build your own with `createParamDecorator()` (parameter-level) or `SetMetadata()` (class/method-level, read back via `Reflector` in guards/interceptors).

### Class-level decorators

| Decorator             | Usage                                                                      |
| --------------------- | -------------------------------------------------------------------------- |
| `@Module()`           | Declares a module and its `imports`, `controllers`, `providers`, `exports` |
| `@Controller('path')` | Declares a controller and its base route prefix                            |
| `@Injectable()`       | Marks a class as a provider that can be dependency-injected                |

### Method-level (route) decorators

| Decorator                                                                             | Usage                                              |
| ------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `@Get()` / `@Post()` / `@Put()` / `@Patch()` / `@Delete()` / `@Options()` / `@Head()` | Bind a handler to an HTTP method (+ optional path) |
| `@All()`                                                                              | Bind a handler to every HTTP method                |
| `@HttpCode()`                                                                         | Override the default response status code          |
| `@Header()`                                                                           | Set a custom response header                       |
| `@Redirect()`                                                                         | Redirect the response to a given URL               |

### Parameter decorators

| Decorator                | Extracts                                                                     |
| ------------------------ | ---------------------------------------------------------------------------- |
| `@Param(key?)`           | Route params (`req.params`)                                                  |
| `@Query(key?)`           | Query string (`req.query`)                                                   |
| `@Body(key?)`            | Request body (`req.body`)                                                    |
| `@Headers(key?)`         | Request headers                                                              |
| `@Req()` / `@Request()`  | The raw request object                                                       |
| `@Res()` / `@Response()` | The raw response object (opts you out of Nest's automatic response handling) |
| `@Session()`             | `req.session`                                                                |
| `@Ip()`                  | Requester's IP address                                                       |
| `@HostParam(key?)`       | Dynamic sub-domain tokens from `@Controller({ host: ... })`                  |

## Exceptions, interceptors, and dependency injection

### Exceptions

Throw an HTTP exception when a request cannot be completed. Nest catches it and sends the matching status code and JSON response instead of a generic 500 error.

```ts
import { Controller, Get, NotFoundException, Param } from '@nestjs/common';

@Controller('user')
export class UserController {
  @Get(':id')
  getUser(@Param('id') id: string) {
    const user = users.find((user) => user.id === Number(id));

    if (!user) {
      throw new NotFoundException(`User ${id} was not found`);
    }

    return user;
  }
}
```

For `GET /user/99`, Nest responds with `404` and a body such as `{ "statusCode": 404, "message": "User 99 was not found" }`. Common built-ins include `BadRequestException` (400), `UnauthorizedException` (401), and `ForbiddenException` (403).

### Interceptors

An interceptor runs before and after a route handler. Use one to log, transform a response, cache, or measure request time. This example adds a `requestedAt` field to every response from the controller where it is applied.

For an HTTP request, the relevant order is:

```text
middleware → guards → interceptor (before next.handle()) → pipes → route handler
          ← interceptor (RxJS operators after next.handle()) ← response
```

If the handler or a later step throws, Nest routes the error to an exception filter instead of the normal response path. Interceptors can be global, controller-scoped, or handler-scoped; the ones that apply to the matched route take part in this flow.

```ts
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

@Injectable()
export class ResponseTimestampInterceptor implements NestInterceptor {
  intercept(_: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(map((data) => ({ data, requestedAt: new Date().toISOString() })));
  }
}
```

Apply it to one handler or a whole controller with `@UseInterceptors(ResponseTimestampInterceptor)`. Register it globally with `app.useGlobalInterceptors(new ResponseTimestampInterceptor())` in `main.ts`.

### Dependency injection

Dependency injection lets Nest create shared providers and pass them into classes that need them. Mark the provider with `@Injectable()`, register it in a module, then request it in the controller constructor.

```ts
// user.service.ts
import { Injectable } from '@nestjs/common';

@Injectable()
export class UserService {
  private readonly users = [
    { id: 1, name: 'John Cena' },
    { id: 2, name: 'Jane Smith' },
  ];

  findAll() {
    return this.users;
  }
}

// user.controller.ts
import { Controller, Get } from '@nestjs/common';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  getUsers() {
    return this.userService.findAll();
  }
}

// user.module.ts
import { Module } from '@nestjs/common';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}
```

Nest creates `UserService` and injects the same module-scoped instance into `UserController`; the controller stays focused on HTTP, while the service owns application logic.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```
