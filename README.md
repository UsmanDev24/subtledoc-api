# ✍️ ACL-Scribe Backend (Work In Progress)

> A high-performance, security-first document management API built with Bun, Hono, and `better-auth`. Engineered with granular Access Control Lists (ACL) and group-based permission logic.

---

## 📌 Project Overview

**ACL-Scribe Backend** serves as the core API engine for the ACL-Scribe ecosystem. It handles document creation, user management, and fine-grained authorization policies.

### 🏷️ Why "ACL-Scribe"?
* **ACL (Access Control List):** Represents the core authorization engine—granting explicit read, write, and administrative permissions across individual documents and group hierarchies.
* **Scribe:** Represents the domain entity—a modern digital space for structured document creation and collaborative record-keeping.

---

## 🛠️ Tech Stack

* **Runtime:** [Bun](https://bun.sh/) — High-performance JavaScript/TypeScript runtime & package manager.
* **Framework:** [Hono](https://hono.dev/) — Ultrafast web framework built on standard Web APIs.
* **Authentication:** [`better-auth`](https://www.better-auth.com/) — Modern session and identity management.
* **Database & ORM:** PostgreSQL + [Drizzle ORM](https://orm.drizzle.team/) — Type-safe database queries and migrations.
* **ID Strategy:** CUID2 — Collision-resistant, URL-friendly sequential primary keys.

---

## ⚡ Key Features (In Development)

- [ ] **Authentication & Identity:** Secure user signup, login, and session handling via `better-auth`.
- [ ] **Document Management (`docs`):** Core CRUD endpoints for managing user documents.
- [ ] **Group Management (`groupDocs`):** Shared workspaces and group-based document access.
- [ ] **Granular ACL Engine:** Policy checks verifying user/group permissions prior to database mutations.

---

## 🚀 Getting Started

### Prerequisites

Ensure you have [Bun](https://bun.sh/) installed locally:
