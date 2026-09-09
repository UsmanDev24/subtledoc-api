
import app from "../../src/app";

import { test, describe, expect, beforeAll } from "bun:test";

import { genSession } from "../helpers/signup";

let COOKIES: string;

beforeAll( async () => {
  COOKIES = await genSession()
})

test("should create new Tag", async () => {
  const res = await app.request("/api/v1/tags", {
    method: "POST",
    body: JSON.stringify({
      authorId: "",
      name: "Good First Tag"
    }),
    headers: {
      Cookie: COOKIES,
      "Content-Type": "application/json",
    }
  })

  expect(res.status).toBe(200)

})

test("should get new Tag", async () => {
  const res = await app.request("/api/v1/tags", {
    method: "GET",
    headers: {
      Cookie: COOKIES,
      
    }
  }); 
  const tags = await res.json()
  expect(tags.length).toBe(1)
})

test("should Update new Tag Name", async () => {
  const getTags = await app.request("/api/v1/tags", {
    method: "GET",
    headers: {
      Cookie: COOKIES,
      
    }
  }); 
  const tags = await getTags.json()
  const res = await app.request("/api/v1/tags/"+tags[0].id, {
    method: "PATCH",
    body: JSON.stringify({
      authorId: "",
      name: "@new Good First Tag",
      id: ""
    }),
    headers: {
      Cookie: COOKIES,
      "Content-Type": "application/json",
    }
  })
  
  expect(res.status).toBe(200)
})

test("should get updated Tag", async () => {
  const res = await app.request("/api/v1/tags", {
    method: "GET",
    headers: {
      Cookie: COOKIES,
      
    }
  }); 
  const tags = await res.json()
  console.log(tags)
  expect(tags.length).toBe(1)
})
// =============================================================================
// Tag API - Doc association: create/delete/update docs against a tag and
// verify /api/v1/tags/:tagId/docs stays consistent
// =============================================================================

type TagWithDocs = {
  createdAt: Date;
  updatedAt: Date;
  id: string;
  name: string;
  authorId: string;
  docs: {
    authorId: string;
    createdAt: Date;
    preview: string | null;
    id: string;
    remark: string | null;
    title: string | null;
    updatedAt: Date;
  }[];
};

function authHeaders(extra: Record<string, string> = {}) {
  return { Cookie: COOKIES, ...extra };
}

function jsonHeaders() {
  return authHeaders({ "Content-Type": "application/json" });
}

function createTag(body: Record<string, unknown>) {
  return app.request("/api/v1/tags", {
    method: "POST",
    body: JSON.stringify(body),
    headers: jsonHeaders(),
  });
}

function createDoc(body: Record<string, unknown>) {
  return app.request("/api/v1/docs", {
    method: "POST",
    body: JSON.stringify(body),
    headers: jsonHeaders(),
  });
}

function patchDoc(id: string, body: Record<string, unknown>) {
  return app.request(`/api/v1/docs/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: jsonHeaders(),
  });
}

function deleteDoc(id: string) {
  return app.request(`/api/v1/docs/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

function getTagWithDocs(tagId: string) {
  return app.request(`/api/v1/tags/${tagId}/docs`, {
    method: "GET",
    headers: authHeaders(),
  });
}

describe("Tag API - Tag Creation & Doc Association", () => {
  let sharedTag: { id: string; name: string };
  const createdDocIds: string[] = [];
  const docTitles = [
    "Tagged Doc One",
    "Tagged Doc Two",
    "Tagged Doc Three",
  ];

  test("creates a shared tag via POST /api/v1/tags", async () => {
    const res = await createTag({
      name: "shared-multi-doc-tag",
      authorId: "",
    });

    expect(res.status).toBe(200);
    sharedTag = await res.json();
    expect(sharedTag.id).toBeDefined();
    expect(sharedTag.name).toBe("shared-multi-doc-tag");
  });

  test("creates multiple docs, each referencing the previously created tag", async () => {
    for (const title of docTitles) {
      const res = await createDoc({
        title,
        content: `Content for ${title}`,
        authorId: "",
        remark: "v1",
        tags: [{ id: sharedTag.id, name: sharedTag.name, authorId: "" }],
      });

      expect(res.status).toBe(200);
      const doc = await res.json();
      expect(doc.id).toBeDefined();

      const tagNames = (doc.tags ?? []).map((t: { name: string }) => t.name);
      expect(tagNames).toContain(sharedTag.name);

      createdDocIds.push(doc.id);
    }

    expect(createdDocIds).toHaveLength(docTitles.length);
  });

  test("GET /api/v1/tags/:tagId/docs returns the tag with every doc created under it", async () => {
    const res = await getTagWithDocs(sharedTag.id);
    expect(res.status).toBe(200);

    const tagWithDocs: TagWithDocs = await res.json();

    expect(tagWithDocs.id).toBe(sharedTag.id);
    expect(tagWithDocs.name).toBe(sharedTag.name);
    expect(Array.isArray(tagWithDocs.docs)).toBe(true);

    const returnedIds = tagWithDocs.docs.map((d) => d.id);

    for (const id of createdDocIds) {
      expect(returnedIds).toContain(id);
    }

    expect(returnedIds.length).toBeGreaterThanOrEqual(createdDocIds.length);
  });

  test("deletes one tagged doc, then confirms it no longer appears under the tag", async () => {
    const docToDelete = createdDocIds[0];

    const delRes = await deleteDoc(docToDelete);
    expect(delRes.status).toBe(200);

    const res = await getTagWithDocs(sharedTag.id);
    expect(res.status).toBe(200);

    const tagWithDocs: TagWithDocs = await res.json();
    const returnedIds = tagWithDocs.docs.map((d) => d.id);

    expect(returnedIds).not.toContain(docToDelete);

    // Remaining docs should still be present
    for (const id of createdDocIds.slice(1)) {
      expect(returnedIds).toContain(id);
    }

    // Remove it from tracking so later cleanup doesn't try to delete it twice
    createdDocIds.splice(0, 1);
  });

  test("creates additional docs with the same tag", async () => {
    const moreTitles = ["Tagged Doc Four", "Tagged Doc Five"];

    for (const title of moreTitles) {
      const res = await createDoc({
        title,
        content: `Content for ${title}`,
        authorId: "",
        remark: "v1",
        tags: [{ id: sharedTag.id, name: sharedTag.name, authorId: "" }],
      });

      expect(res.status).toBe(200);
      const doc = await res.json(); 
      expect(doc.id).toBeDefined();

      const tagNames = (doc.tags ?? []).map((t: { name: string }) => t.name);
      expect(tagNames).toContain(sharedTag.name);

      createdDocIds.push(doc.id);
    }
  });

  test("GET /api/v1/tags/:tagId/docs reflects the newly created docs", async () => {
    const res = await getTagWithDocs(sharedTag.id);
    expect(res.status).toBe(200);

    const tagWithDocs: TagWithDocs = await res.json();
    const returnedIds = tagWithDocs.docs.map((d) => d.id);

    for (const id of createdDocIds) {
      expect(returnedIds).toContain(id);
    }
  });

  test("updates one doc's tags to remove the shared tag, then confirms it drops out of the tag's doc list", async () => {
    const docToUntag = createdDocIds[0];

    const res = await patchDoc(docToUntag, {
      content: "Content updated, tag removed",
      authorId: "",
      id: "",
      remark: "v2-untagged",
      tags: [], // explicit empty array => removes all existing tags
    });

    expect(res.status).toBe(200);
    const updatedDoc = await res.json();
    expect(updatedDoc.tags ?? []).toHaveLength(0);

    const tagDocsRes = await getTagWithDocs(sharedTag.id);
    expect(tagDocsRes.status).toBe(200);

    const tagWithDocs: TagWithDocs = await tagDocsRes.json();
    const returnedIds = tagWithDocs.docs.map((d) => d.id);

    expect(returnedIds).not.toContain(docToUntag);

    // Other tagged docs should remain unaffected
    for (const id of createdDocIds.slice(1)) {
      expect(returnedIds).toContain(id);
    }
  });

  test("updates another doc to swap the shared tag for a different tag entirely", async () => {
    const docToRetag = createdDocIds[1];

    const res = await patchDoc(docToRetag, {
      content: "Content updated, tag swapped",
      authorId: "",
      id: "",
      remark: "v2-retagged",
      tags: [{ name: "unrelated-tag", authorId: "" }],
    });

    expect(res.status).toBe(200);
    const updatedDoc = await res.json();
    const tagNames = (updatedDoc.tags ?? []).map((t: { name: string }) => t.name);
    expect(tagNames).toContain("unrelated-tag");
    expect(tagNames).not.toContain(sharedTag.name);

    const tagDocsRes = await getTagWithDocs(sharedTag.id);
    expect(tagDocsRes.status).toBe(200);

    const tagWithDocs: TagWithDocs = await tagDocsRes.json();
    const returnedIds = tagWithDocs.docs.map((d) => d.id);
    console.dir(tagWithDocs, {depth: null})
    expect(returnedIds).not.toContain(docToRetag);
  });

  test("final check: GET /api/v1/tags/:tagId/docs only contains docs that still hold the tag", async () => {
    const res = await getTagWithDocs(sharedTag.id);
    expect(res.status).toBe(200);

    const tagWithDocs: TagWithDocs = await res.json();
    const returnedIds = tagWithDocs.docs.map((d) => d.id);

    // docToUntag and docToRetag (indices 0 and 1) should be gone;
    // the rest (indices 2+) should still be present
    expect(returnedIds).not.toContain(createdDocIds[0]);
    expect(returnedIds).not.toContain(createdDocIds[1]);

    for (const id of createdDocIds.slice(2)) {
      expect(returnedIds).toContain(id);
    }
  });

  test("checks each doc entry under the tag has the expected shape", async () => {
    const res = await getTagWithDocs(sharedTag.id);
    expect(res.status).toBe(200);

    const tagWithDocs: TagWithDocs = await res.json();
    expect(tagWithDocs.docs.length).toBeGreaterThan(0);

    for (const doc of tagWithDocs.docs) {
      expect(doc.id).toBeDefined();
      expect(typeof doc.authorId).toBe("string");
      expect(doc.createdAt).toBeDefined();
      expect(doc.updatedAt).toBeDefined();
      // title, remark, preview are nullable — just check the keys exist
      expect(doc).toHaveProperty("title");
      expect(doc).toHaveProperty("remark");
      expect(doc).toHaveProperty("preview");
    }
  });

  test("cleans up: deletes all remaining docs created for this tag test", async () => {
    for (const id of createdDocIds) {
      const res = await deleteDoc(id);
      expect(res.status).toBe(200);
    }
  });
});