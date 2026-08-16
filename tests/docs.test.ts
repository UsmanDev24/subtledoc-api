import app from "../src/app";

import { test, describe, expect, beforeAll } from "bun:test";
import { db } from "../src/db/drizzle";
import { usersTable } from "../src/db/schema";
import {
  docWithTagsInsertSchema,
  type DocWithTags,
} from "../src/modules/docs/doc.schema";
import { type Tag } from "../src/modules/tags/tags.schema";
import { listObjects } from "../src/lib/s3";

beforeAll(async () => {
  await db.delete(usersTable);
});
let cookies: string;
let USER: {
  username: string;
  email: string;
  id: string;
};
let doc1: DocWithTags;
let doc2: DocWithTags;
let tags1: {
  name: string;
  id?: string | undefined | null;
  authorId?: string | undefined | null;
}[] = [];
test("Create new user", async () => {
  const res = await app.request("/api/v1/auth/sign-up/email", {
    method: "POST",
    body: JSON.stringify({
      name: "John Doe", // required
      email: "john.doe@example.com", // required
      password: "password1234", // required
      image: "https://example.com/image.png",
      firstName: "John",
      lastName: "Doe",
      username: "John-Doe",
    }),
    headers: {
      "Content-Type": "application/json",
    },
  });

  cookies = res.headers.getSetCookie().join(";");
  expect(res.headers.getSetCookie()).toHaveLength(2);
});

test("Get user data", async () => {
  const res = await app.request("/", {
    headers: {
      Cookie: cookies,
    },
  });
  const sessiondata: {
    user: {
      username: string;
      email: string;
      id: string;
    };
  } = JSON.parse(await res.text());
  USER = sessiondata.user;
  expect(USER.username).toBeString();
});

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
      Cookie: cookies,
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
        Cookie: cookies,
      },
    },
  );
  const resJson =await res.json()
  expect(resJson.remark).toBe("v2")
  expect(res.status).toBe(200);
});

test("should create doc1 2nd snap", async () => {
  const res = await app.request(
    `/api/v1/docs/${doc1.id}/snaps`,
    {
      method: "POST",
      headers: {
        Cookie: cookies,
      },
    },
  );
  expect(res.status).toBe(200);
});


test("should restore doc1 to snap1", async () => {
  const getSanps = await app.request(`/api/v1/docs/${doc1.id}/snaps`, {
    method: "GET",
      headers: {
        Cookie: cookies,
      },
  })
  
  const snaps = await getSanps.json();
  // After adding authorId in composite index of docs_snap table and 
  // applying the refactored migrations the order of snaps list changed
  // I do not know what is reason behind this, even I do not alter the doc-repo.
  console.log(snaps)
  const res = await app.request(
    `/api/v1/docs/${doc1.id}/snaps/${snaps[1].id}/restore`,
    {
      method: "POST",
      headers: {
        Cookie: cookies,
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
        Cookie: cookies,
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
    `/api/v1/docs/${doc1.id}/snaps`,
    {
      method: "GET",
      headers: {
        Cookie: cookies,
      },
    },
  );
  console.log(await res.json())
  expect(res.status).toBe(200);
});

test("should not get Doc with any UUID", async () => {
  const res = await app.request(
    "/api/v1/docs/b4e9ad8d-ac5e-4ff7-9f2a-bd1399d5c623",
    {
      method: "GET",
      headers: {
        Cookie: cookies,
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
      Cookie: cookies,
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
      Cookie: cookies,
      "Content-Type": "application/json",
    },
  });

  expect(res.status).toBe(200);
});

test("should attach file to doc", async () => {
  const formData = new FormData();
  const imageBlob = await (
    await fetch(
      "https://hips.hearstapps.com/hmg-prod/images/white-cat-breeds-kitten-in-grass-67bf648a54a3b.jpg?crop=0.8888888888888888xw:1xh;center,top&resize=1200:*",
    )
  ).blob();
  const image = new File([imageBlob], "cat.png");
  formData.append("file", image);
  const res = await app.request(`/api/v1/docs/${doc2.id}/files/images`, {
    method: "POST",
    body: formData,
    headers: {
      Cookie: cookies,
    },
  });
  const uploadResult = JSON.parse(await res.text());
  const getImageUrl = await app.request(
    `/api/v1/docs/${doc2.id}/files/images/${uploadResult.mediaKey}`,
    {
      headers: {
        Cookie: cookies,
      },
    },
  );
  const redirectURL = getImageUrl.headers.get("Location") ?? "";
  const imageRes = await fetch(redirectURL);
  expect(imageRes.status).toBe(200);
});

test("should delete doc2 with all files and tags", async () => {
  const res = await app.request("/api/v1/docs/"+doc2.id, {
    method: "DELETE",
    headers: {
      Cookie: cookies,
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
      Cookie: cookies,
    },
  });
  const docs = await res.text();
  //console.dir(JSON.parse(docs), {depth: null});
  expect(res.status).toBe(200);
});
