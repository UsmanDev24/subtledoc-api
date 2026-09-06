import app from "../../src/app";

import { test, describe, expect, beforeAll } from "bun:test";
import { type DocWithTags } from "../../src/modules/docs/doc.schema";
import { genSession } from "../helpers/signup";

let COOKIES: string;

beforeAll(async () => {
  COOKIES = await genSession();
});

let doc1: DocWithTags;
let doc2: DocWithTags;
let tags1: {
  name: string;
  id?: string | undefined | null;
  authorId?: string | undefined | null;
}[] = [];

test("should create a doc doc1 with new tags", async () => {
  const res = await app.request("/api/v1/docs", {
    method: "POST",
    body: JSON.stringify({
      content: "Hello This is my fisrt doc",
      title: "My Doc 1",
      authorId: "",
      remark: "v1",
      tags: [
        {
          name: "good-first-tags",
          authorId: "",
        },
        {
          name: "test-tag",
          authorId: "",
        },
      ],
    }),
    headers: {
      Cookie: COOKIES,
      "Content-Type": "application/json",
    },
  });
  doc1 = JSON.parse(await res.text());
  tags1 = doc1.tags ? doc1.tags : [];

  expect(res.status).toBe(200);
});

test("should update doc1 ", async () => {
  const res = await app.request(`/api/v1/docs/${doc1.id}?backup=true`, {
    method: "PATCH",
    body: JSON.stringify({
      content: "I updated it for first time",
      authorId: " ",
      id: " ",
      remark: "v2",
      tags: undefined, // This will keep previous tags
    }),
    headers: {
      "Content-Type": "application/json",
      Cookie: COOKIES,
    },
  });
  const resJson = await res.json();
  expect(resJson.remark).toBe("v2");
  expect(res.status).toBe(200);
});

test("should restore doc1 to snap1", async () => {
  const getSanps = await app.request(`/api/v1/docs/${doc1.id}/snaps`, {
    method: "GET",
    headers: {
      Cookie: COOKIES,
    },
  });

  const snaps = await getSanps.json();
  // As now only one snap is taken
  const res = await app.request(
    `/api/v1/docs/${doc1.id}/snaps/${snaps[0].id}/restore?backup=true`,
    {
      method: "POST",
      headers: {
        Cookie: COOKIES,
      },
    },
  );
  expect(res.status).toBe(200);
});

test("should get orignal doc1 v1", async () => {
  const res = await app.request("/api/v1/docs/" + doc1.id, {
    method: "GET",
    headers: {
      Cookie: COOKIES,
    },
  });
  const doc = await res.json();
  //console.log(doc)
  expect(doc.remark).toBe("v1");
  expect(res.status).toBe(200);
});

test("should get doc1 all snaps", async () => {
  const res = await app.request(`/api/v1/docs/${doc1.id}/snaps?limit=4`, {
    method: "GET",
    headers: {
      Cookie: COOKIES,
    },
  });
  const snaps = await res.json();
  expect(snaps).toHaveLength(2);
  expect(res.status).toBe(200);
});

test("should not get Doc with any UUID", async () => {
  const res = await app.request(
    "/api/v1/docs/b4e9ad8d-ac5e-4ff7-9f2a-bd1399d5c623",
    {
      method: "GET",
      headers: {
        Cookie: COOKIES,
      },
    },
  );
  const docs = await res.text();
  console.dir(JSON.parse(docs), { depth: null });
  expect(docs).toBeNull;
});

test("shoud create a doc with existing tags", async () => {
  const res = await app.request("/api/v1/docs", {
    method: "POST",
    body: JSON.stringify({
      content: "2nd doc",
      title: "My Doc 2",
      authorId: "",
      remark: "2nd",
      tags: [...tags1, { name: "tag2-for-doc-2", authorId: " " }],
    }),
    headers: {
      Cookie: COOKIES,
      "Content-Type": "application/json",
    },
  });

  doc2 = JSON.parse(await res.text());
  //console.dir(doc2, { depth: null });
  expect(res.status).toBe(200);
});

test("Should Update doc with Existing Tags and double tags Input", async () => {
  const res = await app.request("/api/v1/docs/" + doc2.id, {
    method: "PATCH",
    body: JSON.stringify({
      content: "2nd doc updated",
      title: "My Doc 2 updated",
      authorId: "",
      id: doc2.id,
      remark: "2nd udpated",
      tags: [
        ...tags1,
        ...tags1,
        { name: "tag2-for-doc-2", authorId: " " },
        { name: "tag2-for-doc-2", authorId: " " },
      ],
    }),
    headers: {
      Cookie: COOKIES,
      "Content-Type": "application/json",
    },
  });

  expect(res.status).toBe(200);
});

test("should attach file to doc", async () => {
  const formData = new FormData();
  const image1 = Bun.file("tests/test-assets/unsplash-test-4.jpg");
  console.log("Image 1 size: ", image1.size);
  formData.append("file", image1, "unsplash-test-4.jpg");
  const res = await app.request(`/api/v1/docs/${doc2.id}/files/images`, {
    method: "POST",
    body: formData,
    headers: {
      Cookie: COOKIES,
    },
  });
  const uploadResult = JSON.parse(await res.text());
  const getImageUrl = await app.request(
    `/api/v1/docs/${doc2.id}/files/images/${uploadResult.mediaKey}`,
    {
      headers: {
        Cookie: COOKIES,
      },
    },
  );
  const redirectURL = getImageUrl.headers.get("Location") ?? "";
  const imageRes = await fetch(redirectURL);
  expect(imageRes.status).toBe(200);
});

test("should get 'User Quota Exceeded Error' while attaching 2nd Image", async () => {
  const formData = new FormData();
  const image1 = Bun.file("tests/test-assets/unsplash-test-5.jpg");
  console.log("Image 2 size: ", image1.size);
  formData.append("file", image1, "unsplash-test-1.jpg");
  const res = await app.request(`/api/v1/docs/${doc2.id}/files/images`, {
    method: "POST",
    body: formData,
    headers: {
      Cookie: COOKIES,
    },
  });

  expect(res.status).toBe(507);
});
test("should delete doc2 with all files and tags", async () => {
  const res = await app.request("/api/v1/docs/" + doc2.id, {
    method: "DELETE",
    headers: {
      Cookie: COOKIES,
    },
  });
  const docs = await res.text();
  //console.dir(JSON.parse(docs), {depth: null});
  expect(res.status).toBe(200);
});

test("Get All Docs", async () => {
  const res = await app.request("/api/v1/docs", {
    method: "GET",
    headers: {
      Cookie: COOKIES,
    },
  });
  const docs = await res.text();
  //console.dir(JSON.parse(docs), {depth: null});
  expect(res.status).toBe(200);
});



describe("Document API - Aggressive Cache & Snapshot Testing", () => {
  let doc1: { id: string; remark: string; title: string; content: string; preview: string };
  let initialSnapId: string;

  // 1. SEED DOCUMENT & WARM CACHE
  test("1. Seed doc1 and warm primary cache key", async () => {
    const createRes = await app.request("/api/v1/docs", {
      method: "POST",
      body: JSON.stringify({
        title: "Caching Strategies for High-Throughput APIs",
        preview: "Overview of in-memory caching vs. Redis for Node.js and Bun backends.",
        content: "Caching reduces database load significantly. In-memory solutions like LRU caches suit single-node setups.",
        authorId: "",
        remark: "v1",
      }),
      headers: {
        Cookie: COOKIES,
        "Content-Type": "application/json",
      },
    });

    expect(createRes.status).toBe(200);
    doc1 = await createRes.json();
    expect(doc1.id).toBeDefined();

    // Warm up the cache with an immediate GET
    const cacheWarmRes = await app.request(`/api/v1/docs/${doc1.id}`, {
      method: "GET",
      headers: { Cookie: COOKIES },
    });
    const warmedDoc = await cacheWarmRes.json();
    expect(cacheWarmRes.status).toBe(200);
    expect(warmedDoc.remark).toBe("v1");
  });

  // 2. MUTATION & CACHE INVALIDATION (v1 -> v2)
  test("2. Update doc1 (creates snap 1 and should invalidate primary cache)", async () => {
    const res = await app.request(`/api/v1/docs/${doc1.id}?backup=true`, {
      method: "PATCH",
      body: JSON.stringify({
        title: "Caching Strategies for High-Throughput APIs (Updated)",
        preview: "Updated preview testing cache re-validation.",
        content: "I updated it for first time",
        authorId: "",
        id: "",
        remark: "v2",
        tags: undefined, // Test undefined fields don't corrupt cache payload
      }),
      headers: {
        "Content-Type": "application/json",
        Cookie: COOKIES,
      },
    });

    const resJson = await res.json();
    expect(res.status).toBe(200);
    expect(resJson.remark).toBe("v2");
  });

  // 3. STALE READ VERIFICATION (STRESS TEST CACHE READ AFTER PATCH)
  test("3. Ensure GET /docs/:id returns v2 immediately (no stale v1 in cache)", async () => {
    const res = await app.request(`/api/v1/docs/${doc1.id}`, {
      method: "GET",
      headers: { Cookie: COOKIES },
    });

    const doc = await res.json();
    expect(res.status).toBe(200);
    expect(doc.remark).toBe("v2");
    expect(doc.content).toBe("I updated it for first time");
  });

  // 4. SECOND MUTATION TO GENERATE MULTIPLE SNAPSHOTS (v2 -> v3)
  test("4. Update doc1 again to v3 with backup=true", async () => {
    const res = await app.request(`/api/v1/docs/${doc1.id}?backup=true`, {
      method: "PATCH",
      body: JSON.stringify({
        content: "Second update payload for snapshot 2",
        authorId: "",
        id: "",
        remark: "v3",
      }),
      headers: {
        "Content-Type": "application/json",
        Cookie: COOKIES,
      },
    });

    expect(res.status).toBe(200);
    const resJson = await res.json();
    expect(resJson.remark).toBe("v3");
  });

  // 5. SNAPSHOT LISTING & CACHE CONSISTENCY
  test("5. Fetch doc1 snapshot history (should return 2 snapshots)", async () => {
    const res = await app.request(`/api/v1/docs/${doc1.id}/snaps?limit=4`, {
      method: "GET",
      headers: { Cookie: COOKIES },
    });

    const snaps = await res.json();
    expect(res.status).toBe(200);
    expect(snaps).toHaveLength(2);
    console.log(snaps)
    // Capture initial snapshot ID (v1 state) for restore test
    // snaps are returned in desending order with latest first
    initialSnapId = snaps[1].id;
  });

  // 6. RESTORE SNAPSHOT & TEST CACHE OVERWRITE
  test("6. Restore doc1 to snap1 (v1)", async () => {
    const res = await app.request(
      `/api/v1/docs/${doc1.id}/snaps/${initialSnapId}/restore?backup=true`,
      {
        method: "POST",
        headers: { Cookie: COOKIES },
      }
    );

    expect(res.status).toBe(200);
  });

  // 7. VERIFY RESTORED CACHE STATE
  test("7. Ensure GET /docs/:id reflects restored state (v1) and not stale v3", async () => {
    const res = await app.request(`/api/v1/docs/${doc1.id}`, {
      method: "GET",
      headers: { Cookie: COOKIES },
    });

    const doc = await res.json();
    expect(res.status).toBe(200);
    expect(doc.remark).toBe("v1");
  });

  // 8. VERIFY SNAPSHOT COUNT AFTER RESTORE WITH BACKUP
  test("8. Check all snaps after restore with backup=true", async () => {
    const res = await app.request(`/api/v1/docs/${doc1.id}/snaps?limit=4`, {
      method: "GET",
      headers: { Cookie: COOKIES },
    });

    const snaps = await res.json();
    console.log(snaps)
    expect(res.status).toBe(200);
    // Since backup=true was passed during restore, a snapshot of v3 was created before restoring v1
    expect(snaps).toHaveLength(3);
  });

  // 9. RAPID MULTI-MUTATION STRESS TEST (RACE CONDITION CHECK)
  test("9. Rapid sequential PATCH mutations maintain cache integrity", async () => {
    const remarks = ["v4-rapid1", "v4-rapid2", "v4-final"];

    for (const remark of remarks) {
      await app.request(`/api/v1/docs/${doc1.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          content: `Content for ${remark}`,
          authorId: "",
          id: "",
          preview: "ok",
          remark: remark,
        }),
        headers: {
          "Content-Type": "application/json",
          Cookie: COOKIES,
        },
      });
    }

    // Immediately fetch to confirm the cache holds the final write
    const res = await app.request(`/api/v1/docs/${doc1.id}`, {
      method: "GET",
      headers: { Cookie: COOKIES },
    });
    
    const previews = await app.request(`/api/v1/docs`, {
      method: "GET",
      headers: { Cookie: COOKIES },
    });
    console.log(await previews.json())
    const doc = await res.json();
    console.log(doc)
    expect(res.status).toBe(200);
    expect(doc.remark).toBe("v4-final");
  });

  // 10. DELETION & CACHE PURGE VERIFICATION
  test("10. Delete doc1 and verify cache purge (expect 404)", async () => {
    const deleteRes = await app.request(`/api/v1/docs/${doc1.id}`, {
      method: "DELETE",
      headers: { Cookie: COOKIES },
    });
    expect(deleteRes.status).toBe(200);

    // Ensure cache was purged and GET returns 404 rather than cached data
    const getRes = await app.request(`/api/v1/docs/${doc1.id}`, {
      method: "GET",
      headers: { Cookie: COOKIES },
    });
    expect(getRes.status).toBe(404);
  });
});