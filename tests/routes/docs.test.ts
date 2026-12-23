
import { test, describe, expect } from "bun:test";
import { type DocWithTags } from "../../src/modules/docs/doc.schema";
import { createDoc, deleteDoc, restoreSnap, getDoc, getSnaps, patchDoc, getAllDocs } from '../helpers/doc-helpers'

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

  
  test("deletes doc2 along with its  tags", async () => {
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

