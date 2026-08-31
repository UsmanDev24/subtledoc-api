import app from "../../src/app";

import { test, describe, expect, beforeAll } from "bun:test";
import {
  type DocWithTags,
} from "../../src/modules/docs/doc.schema";
import { genSession } from "../helpers/signup";

let COOKIES: string;

beforeAll( async () => {
  COOKIES = await genSession()
})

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
  const res = await app.request(
    `/api/v1/docs/${doc1.id}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        content: "I updated it for first time",
        authorId: " ",
        id: " ",
        remark: "v2",
        takeSnap: true,
        tags: undefined, // This will keep previous tags
      }),
      headers: {
        "Content-Type": "application/json",
        Cookie: COOKIES,
      },
    },
  );
  const resJson =await res.json()
  expect(resJson.remark).toBe("v2")
  expect(res.status).toBe(200);
});


test("should restore doc1 to snap1", async () => {
  const getSanps = await app.request(`/api/v1/docs/${doc1.id}/snaps`, {
    method: "GET",
      headers: {
        Cookie: COOKIES,
      },
  })
  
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
  const res = await app.request(
    "/api/v1/docs/"+doc1.id,
    {
      method: "GET",
      headers: {
        Cookie: COOKIES,
      },
    },
  );
  const doc = await res.json();
  //console.log(doc)
  expect(doc.remark).toBe("v1")
  expect(res.status).toBe(200)
});

test("should get doc1 all snaps", async () => {
  const res = await app.request(
    `/api/v1/docs/${doc1.id}/snaps?limit=4`,
    {
      method: "GET",
      headers: {
        Cookie: COOKIES,
      },
    },
  );
  const snaps = await res.json()
  expect(snaps).toHaveLength(2)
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
  const image1 = Bun.file("tests/test-assets/unsplash-test-4.jpg")
  console.log("Image 1 size: ",image1.size)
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
  const image1 = Bun.file("tests/test-assets/unsplash-test-5.jpg")
  console.log("Image 2 size: ",image1.size)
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
  const res = await app.request("/api/v1/docs/"+doc2.id, {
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
