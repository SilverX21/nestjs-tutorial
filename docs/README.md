# NestJS Concepts — Documentation

Conceptual documentation for this project, split into one file per topic instead of one long `README.md`. Files are numbered in the order a request actually travels through a NestJS app, so reading `00` → `09` in order doubles as a guided tour of the framework.

Each file has its own table of contents at the top. Code examples marked **"(this project)"** come straight from this repo's source; examples marked **"(illustrative)"** show a NestJS pattern this project doesn't use yet, so you can see where to reach for it later.

## Table of contents

| # | File | Covers |
| - | --- | --- |
| 00 | [Request lifecycle](./00_request_lifecycle.md) | The big picture — how a request flows through middleware, guards, interceptors, pipes, controllers, services, and back |
| 01 | [The HTTP request](./01_http_request.md) | Route params vs. query string vs. body, parameter decorators, custom parameter decorators |
| 02 | [Middleware](./02_middleware.md) | `NestMiddleware`, registering it per-route, functional middleware, excluding routes |
| 03 | [Guards](./03_guards.md) | `CanActivate`, authorization, `Reflector` + custom metadata, global guards |
| 04 | [Interceptors](./04_interceptors.md) | `NestInterceptor`, transforming responses, logging/timing, global interceptors |
| 05 | [Pipes](./05_pipes.md) | Built-in pipes, custom pipes, DTO validation with `class-validator`/`class-transformer` |
| 06 | [Controllers](./06_controllers.md) | `@Controller`, route decorators, route ordering, keeping controllers thin |
| 07 | [Providers & dependency injection](./07_providers_and_dependency_injection.md) | `@Injectable`, constructor injection, provider scopes |
| 08 | [Database & external services](./08_database_and_external_services.md) | Where persistence/API calls fit in — and the honest state of this project (none yet) |
| 09 | [Exceptions & filters](./09_exceptions_and_filters.md) | Built-in HTTP exceptions, custom exception filters, error resolution order |

For project tooling (install, `nest generate`, running/building, tests), see the root [`README.md`](../README.md).
