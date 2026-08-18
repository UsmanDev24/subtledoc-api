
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