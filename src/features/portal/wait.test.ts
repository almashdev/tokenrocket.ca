import test from "node:test"
import assert from "node:assert/strict"
import { waitWords } from "./wait.ts"

test("a wait reads in minutes, hours and days", () => {
  assert.equal(waitWords(5), "5 min")
  assert.equal(waitWords(125), "2 h 5 min")
  assert.equal(waitWords(240), "4 h")
  assert.equal(waitWords(1500), "1 d 1 h")
  assert.equal(waitWords(-4), "0 min")
})
