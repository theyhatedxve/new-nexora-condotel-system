# NEXORA Backend

## Current backend checkpoint — 2026-11-19

**Status:** Cleanup and regression follow-up completed, owner-confirmed.

The backend uses NestJS, TypeScript, Prisma, and SQLite for the local prototype.

- Development database: backend/dev.db.
- Optional synthetic demonstration database: backend/nexora.demo.db.
- Reservation DTOs: src/reservations/dto/.
- Reservation policies and matching tests: src/reservations/policies/.
- PayMongo integration and matching tests: src/payments/paymongo/.
- Shared isolated test-database helper: test/helpers/isolated-database.ts.

Both database environment settings must identify the intended database.
Development seed validation checks them before creating a Prisma connection.
Seeding remains an explicit operation and is not required for startup.

All 14 migrations remain required for schema setup and isolated tests.
Old Phase 4 database files are no longer prerequisites for the corrected suites.

The five room-related suites now use fresh temporary databases.
Their existing assertions were preserved, cleanup was corrected, and two
room-block tests were moved out of beforeAll.

The owner reported completion after the reservation-journey timeout follow-up.
Exact successful rerun results were not provided.

npm.cmd run test:e2e selects a separate legacy fixture that still expects
Hello World! and uses AppModule without an isolated Prisma override.
That fixture is not finalized and is separate from the accepted HTTP suites.

Use [Local Prototype Setup](../docs/md/LOCAL_PROTOTYPE_SETUP.md) for startup.
See [the current checkpoint](../docs/MD_Files/AGENTS.md).

Older verification records and template material below are historical.

## Historical checkpoint — 2026-11-15

NestJS/TypeScript provides shared guest and staff APIs. Website bookings use
verified GUEST accounts and account ownership. Guest account Step 5 cleanup,
authenticated test migration, and regression corrections are applied.
The latest owner run reported 33 failed tests, 583 passed, and 53 skipped.
Backend build passed. The final role-test lint correction and isolated test
database recovery await rechecks. See [AGENTS.md](../docs/MD_Files/AGENTS.md).

## Local development

Run from D:\Web-JSX\NEXORA\backend in its own PowerShell terminal.

```powershell
$env:NODE_ENV = 'development'
$env:DATABASE_URL = 'file:D:/Web-JSX/NEXORA/backend/dev.db'
$env:NEXORA_RUNTIME_DATABASE_URL = 'file:D:/Web-JSX/NEXORA/backend/dev.db'
$env:NEXORA_BOOKING_DEADLINE_WORKER_ENABLED = 'false'
$env:AUTH_ALLOWED_ORIGINS = 'http://localhost:5175,http://localhost:5176'
$env:AUTH_VERIFY_URL = 'http://localhost:5175/verify-email'
npm.cmd run start:dev
```

Prisma CLI migrations use DATABASE_URL through prisma7.config.ts. Runtime Prisma
uses NEXORA_RUNTIME_DATABASE_URL.

Current test suites use their isolated database setup.
Do not recreate archived database files merely to run the corrected suites.
Never point test fixtures at backend/dev.db.

```powershell
npm.cmd run test
npm.cmd run lint
npm.cmd run build
```

## Framework template background

> NEXORA backend: NestJS/Express, TypeScript, Prisma, and Vitest. This retained
> framework-template README is background, not the project acceptance record.
> Use the [master architecture](../docs/md/NEXORA_ARCHITECTURE_V2.1.md),
> [current commands and test limitations](../docs/md/IMPLEMENTATION_GUIDE.md#15-command-guidance),
> and [dependency inventory](../docs/MD_Files/AGENTS.md). Installations and deployment
> require their approved phase; the legacy end-to-end fixture is not a release pass.

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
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

## Deployment and monitoring

NEXORA hosting, production configuration, and monitoring tools remain TBD.
The original template recommendations to install Mau and NestJS Observe were
not approved NEXORA requirements and have been removed. Follow the
[CI/CD roadmap](../docs/MD_Files/CI_CD_ROADMAP.MD) during the approved deployment phase.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
