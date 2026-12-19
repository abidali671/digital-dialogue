import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const {
  GONE_PATHS,
  HELD_MONEY_ONLINE_PATHS,
  PERMANENT_REDIRECTS,
} = require("./removed-urls.js") as {
  GONE_PATHS: readonly string[];
  HELD_MONEY_ONLINE_PATHS: readonly string[];
  PERMANENT_REDIRECTS: Readonly<Record<string, string>>;
};

test("/tags/pakistan is live and is not gone, held, or redirected", () => {
  assert.equal(GONE_PATHS.includes("/tags/pakistan"), false);
  assert.equal(HELD_MONEY_ONLINE_PATHS.includes("/tags/pakistan"), false);
  assert.equal(
    Object.prototype.hasOwnProperty.call(PERMANENT_REDIRECTS, "/tags/pakistan"),
    false,
  );
});

test("other removed and held URLs stay blocked", () => {
  assert.equal(GONE_PATHS.length, 569);
  assert.equal(
    GONE_PATHS.filter((path) => path.startsWith("/tags/")).length,
    523,
  );
  assert.equal(GONE_PATHS.includes("/tags/seo"), true);
  assert.equal(GONE_PATHS.includes("/tags/accessibility"), true);
  assert.equal(
    GONE_PATHS.includes(
      "/blogs/freelancing/uwerx-werx-a-lower-fee-freelance-marketplace",
    ),
    true,
  );
  assert.equal(HELD_MONEY_ONLINE_PATHS.length, 5);
  assert.equal(
    HELD_MONEY_ONLINE_PATHS.includes(
      "/blogs/digital-marketing/how-to-earn-money-online-without-investment",
    ),
    true,
  );
  assert.equal(
    PERMANENT_REDIRECTS["/blogs/freelancing/what-is-fiverr-and-how-does-it-work"],
    "/blogs/freelancing/what-is-fiverr-and-how-does-fiverr-work",
  );
});
