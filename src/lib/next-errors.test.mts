import assert from "node:assert/strict";
import test from "node:test";
import { notFound } from "next/navigation.js";
import { isNextNotFound } from "./next-errors.ts";

test("isNextNotFound matches the error notFound() throws", () => {
  assert.throws(
    () => {
      notFound();
    },
    (error: unknown) => {
      assert.equal(isNextNotFound(error), true);
      return true;
    },
  );
});

test("isNextNotFound accepts current and legacy not-found digests", () => {
  assert.equal(
    isNextNotFound({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" }),
    true,
  );
  assert.equal(isNextNotFound({ digest: "NEXT_NOT_FOUND" }), true);
});

test("isNextNotFound follows a wrapped cause", () => {
  const cause = Object.assign(new Error("wrapped"), {
    digest: "NEXT_HTTP_ERROR_FALLBACK;404",
  });
  const error = new Error("outer", { cause });
  assert.equal(isNextNotFound(error), true);
});

test("isNextNotFound ignores other failures", () => {
  assert.equal(isNextNotFound(new Error("contentful down")), false);
  assert.equal(isNextNotFound({ digest: "NEXT_REDIRECT;replace;/;307;" }), false);
  assert.equal(
    isNextNotFound({ digest: "NEXT_HTTP_ERROR_FALLBACK;403" }),
    false,
  );
  assert.equal(isNextNotFound(null), false);
  assert.equal(isNextNotFound("NEXT_HTTP_ERROR_FALLBACK;404"), false);
});
