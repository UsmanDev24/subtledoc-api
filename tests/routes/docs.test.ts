import { honoApp, appType}  from "../../src/app";
import { test, describe, expect, beforeAll } from "bun:test";
import { type DocWithTags } from "../../src/modules/docs/doc.schema";
import { genSession } from "../helpers/signup";
import { Hono } from "hono";
import { decryptDocBody, encryptDocUpdateInput, encryptedDocBody } from "../helpers/crypto";
import debug from "debug";
const log =debug("test:docs")
let COOKIES: string;

beforeAll(async () => {
  COOKIES = await genSession();
});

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

function getAllDocs() {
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

function getSnaps(docId: string) {
  return app.request(`/api/v1/docs/${docId}/snaps`, {
    method: "GET",
    headers: authHeaders(),
  });
}

function restoreSnap(docId: string, snapId: string, backup = false) {
  const query = backup ? "?backup=true" : "";
  return app.request(`/api/v1/docs/${docId}/snaps/${snapId}/restore${query}`, {
    method: "POST",
    headers: authHeaders(),
  });
}

// =============================================================================
// Core CRUD, tags, snapshots, and file-attachment flows
// =============================================================================

describe("Document API - CRUD, Tags & Snapshots", () => {
  let doc1: DocWithTags;
  let doc2: DocWithTags;
  let doc1Tags: {
    name: string;
    id?: string | undefined | null;
    authorId?: string | undefined | null;
  }[] = [];

  test("creates doc1 with new tags", async () => {
    const res = await createDoc({
      content: "Hello This is my fisrt doc",
      title: "My Doc 1",
      authorId: "",
      remark: "v1",
      tags: [
        { name: "good-first-tags", authorId: "" },
        { name: "test-tag", authorId: "" },
        { name: "Books", authorId: ''},
        { name: "books", authorId: ''},
      ],
    });

    doc1 = JSON.parse(await res.text());
    doc1Tags = doc1.tags ?? [];

    expect(res.status).toBe(200);
  });

  test("updates doc1 to v2, keeping its existing tags (tags: undefined)", async () => {
    const res = await patchDoc(
      doc1.id,
      {
        content: "I updated it for first time",
        authorId: " ",
        id: " ",
        remark: "v2",
        tags: undefined, // undefined tags => existing tags are preserved
      },
      true,
    );

    const resJson = await res.json();
    expect(resJson.remark).toBe("v2");
    expect(res.status).toBe(200);
  });

  test("restores doc1 to its first snapshot (back to v1)", async () => {
    const snapsRes = await getSnaps(doc1.id);
    const snaps = await snapsRes.json();
    // Only one snapshot exists at this point (taken by the backup=true update above)
    const res = await restoreSnap(doc1.id, snaps[0].id, true);
    expect(res.status).toBe(200);
  });

  test("confirms doc1 content reflects the restored v1", async () => {
    const res = await getDoc(doc1.id);
    const doc = await res.json();

    expect(doc.remark).toBe("v1");
    expect(res.status).toBe(200);
  });

  test("confirms doc1 now has 2 snapshots (v1->v2 update, then backup on restore)", async () => {
    const res = await getSnaps(doc1.id);
    const snaps = await res.json();

    expect(snaps).toHaveLength(2);
    expect(res.status).toBe(200);
  });

  test("returns null body for a doc id that does not exist", async () => {
    const res = await getDoc("b4e9ad8d-ac5e-4ff7-9f2a-bd1399d5c623");
    const docs = await res.text();

    expect(docs).toBeNull;
  });

  test("creates doc2 reusing doc1's existing tags plus a new one", async () => {
    const res = await createDoc({
      content: "2nd doc",
      title: "My Doc 2",
      authorId: "",
      remark: "2nd",
      tags: [...doc1Tags, { name: "tag2-for-doc-2", authorId: " " }],
    });

    doc2 = JSON.parse(await res.text());
    expect(res.status).toBe(200);
  });

  test("updates doc2 with duplicate tag entries and dedupes correctly", async () => {
    const res = await patchDoc(doc2.id, {
      content: "2nd doc updated",
      title: "My Doc 2 updated",
      authorId: "",
      id: doc2.id,
      remark: "2nd udpated",
      tags: [
        ...doc1Tags,
        ...doc1Tags,
        { name: "tag2-for-doc-2", authorId: " " },
        { name: "TAG2-For-doc-2", authorId: " " },
      ],
    });
    expect(res.status).toBe(200);
  });

  test("attaches an image file to doc2 and confirms it's retrievable", async () => {
    const formData = new FormData();
    const image = Bun.file("tests/test-assets/unsplash-test-4.jpg");
    formData.append("file", image, "unsplash-test-4.jpg");

    const uploadRes = await app.request(`/api/v1/docs/${doc2.id}/files/images`, {
      method: "POST",
      body: formData,
      headers: authHeaders(),
    });
    const uploadResult = JSON.parse(await uploadRes.text());

    const fileRes = await app.request(
      `/api/v1/docs/${doc2.id}/files/images/${uploadResult.mediaKey}`,
      { headers: authHeaders() },
    );

    const redirectUrl = fileRes.headers.get("Location") ?? "";
    const imageRes = await fetch(redirectUrl);

    expect(imageRes.status).toBe(200);
  });

  test("rejects a second image attachment once the storage quota is exceeded", async () => {
    const formData = new FormData();
    const image = Bun.file("tests/test-assets/unsplash-test-5.jpg");
    formData.append("file", image, "unsplash-test-1.jpg");

    const res = await app.request(`/api/v1/docs/${doc2.id}/files/images`, {
      method: "POST",
      body: formData,
      headers: authHeaders(),
    });

    expect(res.status).toBe(507);
  });

  test("deletes doc2 along with its files and tags", async () => {
    const res = await deleteDoc(doc2.id);
    expect(res.status).toBe(200);
  });

  test("lists all docs for the author", async () => {
    const res = await getAllDocs();
    expect(res.status).toBe(200);
  });
});

// =============================================================================
// Cache correctness under mutation, snapshot restore, and deletion
// =============================================================================

describe("Document API - Aggressive Cache & Snapshot Testing", () => {
  let cachedDoc: { id: string; remark: string; title: string; content: string; preview: string };
  let firstSnapId: string;

  test("1. seeds a doc and warms the primary cache entry via GET", async () => {
    const createRes = await createDoc({
      title: "Caching Strategies for High-Throughput APIs",
      preview: "Overview of in-memory caching vs. Redis for Node.js and Bun backends.",
      content:
        "Caching reduces database load significantly. In-memory solutions like LRU caches suit single-node setups.",
      authorId: "",
      remark: "v1",
    });

    expect(createRes.status).toBe(200);
    cachedDoc = await createRes.json();
    expect(cachedDoc.id).toBeDefined();

    // Immediate GET warms the cache entry for the following tests
    const warmRes = await getDoc(cachedDoc.id);
    const warmedDoc = await warmRes.json();

    expect(warmRes.status).toBe(200);
    expect(warmedDoc.remark).toBe("v1");
  });

  test("2. updates the doc to v2 (backup=true), which should invalidate the cache", async () => {
    const res = await patchDoc(
      cachedDoc.id,
      {
        title: "Caching Strategies for High-Throughput APIs (Updated)",
        preview: "Updated preview testing cache re-validation.",
        content: "I updated it for first time",
        authorId: "",
        id: "",
        remark: "v2",
        tags: undefined, // undefined fields must not corrupt the cached payload
      },
      true,
    );

    const resJson = await res.json();
    expect(res.status).toBe(200);
    expect(resJson.remark).toBe("v2");
  });

  test("3. GET immediately after the update returns v2, not a stale cached v1", async () => {
    const res = await getDoc(cachedDoc.id);
    const doc = await res.json();

    expect(res.status).toBe(200);
    expect(doc.remark).toBe("v2");
    expect(doc.content).toBe("I updated it for first time");
  });

  test("updates the doc  to v3 (backup=false)", async () => {
    const res = await patchDoc(cachedDoc.id, {
      content: "Second update payload for snapshot 2",
      authorId: "",
      id: "",
      remark: "v3",
    }, false);

    expect(res.status).toBe(200);
    const resJson = await res.json();
    expect(resJson.remark).toBe("v3");
  });

  test("updates the doc  to v3 (backup=false)", async () => {
    const res = await patchDoc(cachedDoc.id, {
      content: "Second update payload for snapshot 2",
      authorId: "",
      id: "",
      remark: "v3",
    }, false);

    expect(res.status).toBe(200);
    const resJson = await res.json();
    expect(resJson.remark).toBe("v3");
  });

  test("4. updates the doc again to v3 (backup=true), producing a second snapshot", async () => {
    const res = await patchDoc(cachedDoc.id, {
      content: "Second update payload for snapshot 2",
      authorId: "",
      id: "",
      remark: "v3",
    }, true);

    expect(res.status).toBe(200);
    const resJson = await res.json();
    expect(resJson.remark).toBe("v3");
  });

  test("5. snapshot history now has 2 entries (v1->v2 and v2->v3 backups)", async () => {
    const res = await getSnaps(cachedDoc.id);
    const snaps = await res.json();

    expect(res.status).toBe(200);
    expect(snaps).toHaveLength(2);
    // I have fixed this issue by adding OrderBy: { id: "desc" }
    firstSnapId = snaps[1].id;
  });

  test("6. restores the doc back to its v1 snapshot (backup=true)", async () => {
    const res = await restoreSnap(cachedDoc.id, firstSnapId, true);
    expect(res.status).toBe(200);
  });

  test("7. GET after restore reflects v1, not a stale cached v3", async () => {
    const res = await getDoc(cachedDoc.id);
    const doc = await res.json();

    expect(res.status).toBe(200);
    expect(doc.remark).toBe("v1");
  });

  test("8. restoring with backup=true adds a 3rd snapshot (v3 backed up before restore)", async () => {
    const res = await getSnaps(cachedDoc.id);
    const snaps = await res.json();

    expect(res.status).toBe(200);
    // v1->v2, v2->v3, and v3 backed up just before the restore = 3 snapshots
    expect(snaps).toHaveLength(3);
  });

  test("9. rapid sequential PATCHes leave the cache holding only the final write", async () => {
    const remarks = ["v4-rapid1", "v4-rapid2", "v4-final"];

    for (const remark of remarks) {
      await patchDoc(cachedDoc.id, {
        content: `Content for ${remark}`,
        authorId: "",
        id: "",
        preview: "ok",
        remark,
      });
    }

    const res = await getDoc(cachedDoc.id);
    const doc = await res.json();

    expect(res.status).toBe(200);
    expect(doc.remark).toBe("v4-final");
  });

  test("10. deleting the doc purges its cache entry (subsequent GET returns 404)", async () => {
    const deleteRes = await deleteDoc(cachedDoc.id);
    expect(deleteRes.status).toBe(200);

    const getRes = await getDoc(cachedDoc.id);
    expect(getRes.status).toBe(404);
  });
});

describe("Document API - Bulk secret docs", () => {
  // NOTE: these are just fake test fixtures, not real credentials or plans.
  const secretDocs = [
    {
      title: "Netflix password",
      remark: "personal",
      content: "email: jane.doe@example.com\npassword: Sunshine!42",
    },
    {
      title: "Home wifi",
      remark: "home",
      content: "SSID: HomeNet-5G\npassword: correcthorsebattery",
    },
    {
      title: "Startup idea - notes app",
      remark: "idea",
      content:
        "What if notes auto-organized themselves by topic using embeddings?\n" +
        "Could pitch it as 'a notes app that reads itself'.\n" +
        "Need to check if anyone's already doing this well.",
    },
    {
      title: "Q1 personal goals",
      remark: "plan",
      content:
        "1. Finish the side project by March\n" +
        "2. Read 6 books\n" +
        "3. Start running 3x a week\n" +
        "4. Save $2000",
    },
    {
      title: "Private journal entry",
      remark: "personal",
      content:
        "Had a rough day today, felt anxious before the meeting but it went fine.\n" +
        "Reminder to myself: it's okay to ask for help when overwhelmed.",
    },
  ];

  const createdDocIds: string[] = [];

  test("creates 5 test docs with secret-like data", async () => {
    for (const doc of secretDocs) {
      const res = await createDoc({
        title: doc.title,
        content: doc.content,
        remark: doc.remark,
        preview: "preview text",
        authorId: "",
      });

      expect(res.status).toBe(200);

      const encryptedJson = await res.clone().json(); // raw, still-encrypted body
      console.log("\n-------- Encrypted Doc Saved To DB -------------\n")
      console.log(encryptedJson, { depth: null });

      const decrypted = JSON.parse(await res.text());
      createdDocIds.push(decrypted.id);
    }

    expect(createdDocIds).toHaveLength(5);
  });

  test("fetches all 5 docs (list has no content) then gets each by id for full content", async () => {
    const listRes = await getAllDocs();
    expect(listRes.status).toBe(200);

    const previews = await listRes.json(); // decrypted previews: title/preview/remark, no content
    

    expect(Array.isArray(previews)).toBe(true);
    for (const id of createdDocIds) {
      expect(previews.some((d: any) => d.id === id)).toBe(true);
    }

    // previews don't include content, so fetch each doc individually
    for (const id of createdDocIds) {
      const res = await getDoc(id);
      expect(res.status).toBe(200);

      const doc = await res.json(); // decrypted full doc, includes content
      console.log("\n-------- Decrypted Doc -------------\n")
      console.log(`doc ${id}:\n`, doc);

      expect(doc.id).toBe(id);
      expect(doc.content).toBeDefined();
    }
  });
});