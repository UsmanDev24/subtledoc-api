import { honoApp, appType}  from "../../src/app";

import { genSession } from "../helpers/signup";
import { Hono } from "hono";
import { decryptDocBody, encryptDocUpdateInput, encryptedDocBody } from "../helpers/crypto";

const COOKIES = await genSession()

class AppWrapper {
  constructor(private app: appType) {}

  async request(...args: Parameters<Hono['request']>): Promise<Response> {
    const res = await this.app.request(...args)
    const originalJson = res.json.bind(res)

    return Object.assign(res, {
      json: async () => {
        const data = await originalJson()
        if (Array.isArray(data)) {
            return Promise.all(data.map((item) => decryptDocBody(item)));
        }
        return decryptDocBody(data)
      },
    })
  }
}

const app = new AppWrapper(honoApp)
// ---------------------------------------------------------------------------
// Request helpers — keep test bodies focused on intent, not fetch boilerplate.
// ---------------------------------------------------------------------------

function authHeaders(extra: Record<string, string> = {}) {
  return { Cookie: COOKIES, ...extra };
}

function jsonHeaders() {
  return authHeaders({ "Content-Type": "application/json" });
}

export async function createDoc(body: Record<string, unknown>) {
  const docInput = await encryptedDocBody(body)
  return app.request("/api/v1/docs", {
    method: "POST",
    body: JSON.stringify(docInput),
    headers: jsonHeaders(),
  });
}

export async function getDoc(id: string) {
  return app.request(`/api/v1/docs/${id}`, {
    method: "GET",
    headers: authHeaders(),
  });
}

export function getAllDocs() {
  return app.request("/api/v1/docs", {
    method: "GET",
    headers: authHeaders(),
  });
}

export async function patchDoc(id: string, body: Record<string, unknown>, backup = false) {
  const query = backup ? "?backup=true" : "";
  const docUpdateInput = await encryptDocUpdateInput({...body, id: id,})
  return app.request(`/api/v1/docs/${id}${query}`, {
    method: "PATCH",
    body: JSON.stringify(docUpdateInput),
    headers: jsonHeaders(),
  });
}

export function deleteDoc(id: string) {
  return app.request(`/api/v1/docs/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

export function getSnaps(docId: string) {
  return app.request(`/api/v1/docs/${docId}/snaps`, {
    method: "GET",
    headers: authHeaders(),
  });
}

export function restoreSnap(docId: string, snapId: string, backup = false) {
  const query = backup ? "?backup=true" : "";
  return app.request(`/api/v1/docs/${docId}/snaps/${snapId}/restore${query}`, {
    method: "POST",
    headers: authHeaders(),
  });
}
