import assert from "node:assert/strict";
import test from "node:test";
import { isPrivateAddress } from "./private-address";

test("reconhece endereços internos", () => {
  for (const address of ["127.0.0.1", "::1", "::ffff:172.18.0.4", "10.1.2.3", "192.168.0.9", "fd12::1"]) {
    assert.equal(isPrivateAddress(address), true, address);
  }
  for (const address of ["8.8.8.8", "172.32.0.1", "::ffff:200.1.2.3", "2804:14c::1", ""]) {
    assert.equal(isPrivateAddress(address), false, address);
  }
});
