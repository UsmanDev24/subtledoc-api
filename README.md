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

## ⚖️ License

This project is licensed under the **[PolyForm Free Trial 1.0.0 License](https://polyformproject.org/licenses/free-trial/1.0.0)**.

### What this means:

* **🟢 Evaluation Use**: You (or your company) may download, run, and modify this software to evaluate whether it suits your needs — for up to **32 consecutive calendar days**.
* **🔴 No Redistribution**: You may not distribute copies of this software or your modifications to anyone else. This includes public forks — forking counts as distribution under this license.
* **🔴 No Contribution Pipeline (for now)**: Public pull requests aren't currently supported, since submitting one typically requires a public fork, which isn't permitted. Found a bug or have an idea? Please open an Issue describing it instead.
* **🔴 After 32 Days**: Continued use beyond the 32-day evaluation window is not covered by this license. If the software works for you, please get in touch before continuing to use it.
* **⚠️ Immediate Termination**: Unlike some open licenses, this one has no grace period — any violation of these terms ends your license immediately.
* **✉️ Beyond Evaluation**: For production use, commercial use, extended use, or anything beyond the 32-day trial, contact [usman@usman-ghani.dev](mailto:usman@usman-ghani.dev) to discuss terms.

This license may change in future releases — check back here for the current terms before relying on this project long-term.