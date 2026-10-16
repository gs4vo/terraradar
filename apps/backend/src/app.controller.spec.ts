import assert from "node:assert/strict";
import test from "node:test";
import { AppController } from "./app.controller";

test("AppController returns a health payload", () => {
  const result = new AppController().health();
  assert.equal(result.status, "ok");
  assert.equal(result.service, "terra-radar-api");
});
