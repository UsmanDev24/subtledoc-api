# ✍️ SubtleDoc Backend (Work In Progress)

> A high-performance, security-first API for SubtleDoc, an end-to-end encrypted collaborative document editor. Built with Bun, Hono, and `better-auth`, and engineered with granular Access Control Lists (ACL) and group-based permission logic.

---

## 📌 Project Overview

**SubtleDoc Backend** is the core API engine for the SubtleDoc web app. It handles document creation, user management, and fine-grained authorization policies.

### 🏷️ Why "SubtleDoc"?
* **Subtle:** Represents the security model. Documents are end-to-end encrypted, so the server handles data it cannot read.
* **Doc:** Represents the domain entity, a modern digital space for structured document creation and real-time collaboration.
* **ACL (Access Control List):** Represents the authorization engine, which grants explicit read, write, and administrative permissions across individual documents and group hierarchies.

---

## 🛠️ Tech Stack

* **Runtime:** [Bun](https://bun.sh/) — High-performance JavaScript/TypeScript runtime & package manager.
* **Framework:** [Hono](https://hono.dev/) — Ultrafast web framework built on standard Web APIs.
* **Authentication:** [`better-auth`](https://www.better-auth.com/) — Modern session and identity management.
* **Database & ORM:** PostgreSQL + [Drizzle ORM](https://orm.drizzle.team/) — Type-safe database queries and migrations.
* **ID Strategy:** UUIDv7 — Time-ordered, globally unique identifiers that are sortable and index-friendly.

---

## ⚡ Key Features (In Development)

- [x] **Authentication & Identity:** Secure user signup, login, and session handling via `better-auth`.
- [x] **Document Management (`docs`):** Core CRUD endpoints for managing user documents.
- [ ] **Group Management (`groupDocs`):** Shared workspaces and group-based document access.
- [ ] **Granular ACL Engine:** Policy checks verifying user/group permissions prior to database mutations.

---

## 🚀 Getting Started

### Prerequisites

Ensure you have [Bun](https://bun.sh/) installed locally:

This license may change in future releases — check back here for the current terms before relying on this project long-term.