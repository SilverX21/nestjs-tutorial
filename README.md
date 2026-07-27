## Description

NestJS tutorial by JavaScript MAstery. You can check it out [here](https://www.youtube.com/watch?v=Q6NpiIp-6WM)

## Documentation

Conceptual documentation (request lifecycle, middleware, guards, interceptors, pipes, controllers, providers, database/external services, exceptions & filters) lives in [`docs/`](./docs/README.md), split one topic per file and numbered in the order a request travels through the app. Start there for anything beyond project tooling.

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
