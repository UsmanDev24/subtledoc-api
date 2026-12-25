# SubtleDoc API

SubtleDoc API is the backend powering [SubtleDoc Web](https://github.com/UsmanDev24/subtledoc-web)—a privacy-focused, end-to-end encrypted document workspace. It handles document CRUD, user management, authentication, cryptographic key operations, tagging, and access-control policies, all designed around a zero-knowledge architecture where the server handles data it cannot read.

> **Project Status:** SubtleDoc API is still a work in progress and isn't ready for production use just yet. I'm building this project as part of my learning journey, which means features, endpoints, and database schemas will change frequently. Once it's ready for production, I'll update this status—Insha'Allah (by the will of God).

## Tech Stack

* **Runtime:** [Bun](https://bun.sh/)
* **Framework:** [Hono](https://hono.dev/)
* **Language:** TypeScript
* **Authentication:** [Better Auth](https://www.better-auth.com/)
* **Database:** PostgreSQL
* **ORM:** [Drizzle ORM](https://orm.drizzle.team/)
* **Cache:** Redis
* **Object Storage:** AWS S3 or a MinIO-compatible service
* **Transactional Email:** [Brevo](https://www.brevo.com/)
* **Secrets Management:** [dotenvx](https://dotenvx.com/)
* **Identifiers:** UUIDv7
* **Containers:** Docker & Docker Compose

## Key Features & Roadmap

* [x] Secure user signup, login, and session handling through Better Auth
* [x] Core encrypted document CRUD endpoints
* [ ] Group management and shared workspaces
* [ ] Granular access control list (ACL) engine
* [ ] Collaborative document editing

## Project Structure

```text
src/
  app.ts             Hono setup, middleware, error handling, and route registration
  index.ts           Bun HTTP server entry point (PORT, default 3000)
  modules/
    docs/            Document CRUD, tags, and snapshot history
    files/           File uploads, document links, and file retrieval
    tags/            Tag CRUD and documents-by-tag
    users/           User settings, password operations, and avatars
    keys/            User cryptographic keys and pre-auth KDF lookup
    usage/           Per-user and global storage usage tracking
    common/          Shared Drizzle transaction manager
  lib/
    auth.ts          Better Auth configuration
    brevo-client.ts  Transactional email delivery
    s3.ts            Object-storage operations
    redis.ts         Redis connection and cache support
  db/
    schema/          User, key, document, file, and usage schemas
    relations.ts     Database relationships
    drizzle.ts       PostgreSQL/Drizzle database client
  utils/
    bucket-limits.ts Storage limits and quota helpers
    custom-errors.ts Application error types
    init-bucket.ts   S3-compatible bucket initialization

drizzle/             Drizzle database migrations
tests/
  auth.test.ts       Authentication tests
  routes/            Document, file, tag, and user route tests
  helpers/           Test setup, signup, crypto, and document helpers
  test-assets/       File-upload fixtures
```

## API Overview

The Bun server listens on `PORT`, defaulting to `3000`. Routes are mounted under `/api/v1`:

```text
/auth/*       Better Auth sign-up, sign-in, session, and related endpoints
/pre-auth     Pre-login KDF-version lookup
/docs         Document CRUD and snapshot create/list/get/restore
/tags         Tag CRUD and documents associated with a tag
/files        File upload, listing/retrieval, and document linking
/users        Avatar and password operations
/keys         Current user's cryptographic-key operations
```

Requests pass through the body-size limit and CORS middleware. Better Auth session data is attached to the request context when a session exists; document, tag, file, user, and key routes require an authenticated user. Authentication and pre-auth routes support requests without an existing session. Request logging can be enabled with `HONO_LOGGER=true`.

## Getting Started

### Prerequisites

Make sure you have the following installed locally:

* [Bun](https://bun.sh/)
* [Docker](https://www.docker.com/) & Docker Compose
* [dotenvx](https://dotenvx.com/) (for decrypting/managing environment secrets)

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/UsmanDev24/subtledoc-api.git
cd subtledoc-api
bun install
```

### Environment & Secrets Configuration

This project uses **[dotenvx](https://dotenvx.com/)** for secrets management, allowing encrypted `.env*` files to be safely committed directly into Git.

The scripts and Docker Compose files rely on separate environment files for local development and testing:

* `.env.dev` — Local development configuration
* `.env.test` — Test environment configuration
* `.env.example` — Basic working configuration and explanations
* `.env.keys` — Decryption keys used locally (keep this file private and **never** commit it to Git)
* `.env.compose` — Environment values used by Compose services

These environment files configure database credentials, Redis passwords, CORS origins, S3/MinIO settings, Brevo credentials, authentication secrets, and application URLs. While encrypted `.env*` files are tracked in version control via `dotenvx`, always make sure any unencrypted files and `.env.keys` remain ignored.

### Running Locally

Start the development Docker Compose stack (this wraps `docker compose -f compose.dev.yaml` and forwards any extra arguments):

```bash
bun run compose-dev up
```

Or run the API directly with Bun (assuming your backing services are already up):

```bash
bun run dev
```

Once running, the API will be available at `http://localhost:3000`.

## Database & Storage Setup

Use the Drizzle Kit wrapper scripts with any subcommand (such as `generate` or `migrate`):

```bash
# Development environment
bun run dkit-dev generate
bun run dkit-dev migrate

# Test environment
bun run dkit-test generate
bun run dkit-test migrate
```

Initialize your local or test S3/MinIO object-storage buckets:

```bash
bun run init-dev-bucket
bun run init-test-bucket
```

## Testing & Building

| Command | Description |
| :--- | :--- |
| `bun run test` | Run the full test suite |
| `bun run email-test` | Run the Brevo transactional email test |
| `bun run compose-test up` | Start the test Compose stack (`docker compose -f compose.test.yaml`) |
| `bun run build` | Compile the TypeScript project |

## Docker

The `Dockerfile` provides separate `development`, `build`, and `pre-prod` stages.

Build the development image:

```bash
docker build --target development -t subtledoc-api:dev .
```

Build and run the pre-production image:

```bash
docker build --target pre-prod -t subtledoc-api:latest .
docker run --rm -p 3000:3000 subtledoc-api:latest
```

## Contributing

Since I'm building this as a personal learning project, feedback, bug reports, and contributions are always welcome! If you'd like to propose a major feature or architectural change, please open an issue first so we can discuss it.

Contributions are accepted under the **GNU Affero General Public License v3.0 (AGPL-3.0)**. By submitting a contribution, you agree that your work may be distributed under the same AGPL-3.0

## License

This project is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**.

See [LICENSE.md](LICENSE.md) for the complete license terms.
