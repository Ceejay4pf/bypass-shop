import test from "node:test";
import assert from "node:assert/strict";
import { parseMpesaText } from "../src/lib/mpesaText.js";

test("takes the code and the paid amount, not the balance", () =>
  assert.deepEqual(
    parseMpesaText("SLK4X7ABC9 Confirmed. Ksh2,500.00 sent to SHOP on 21/12/26. New M-PESA balance is Ksh90.00."),
    { code: "SLK4X7ABC9", amount: 2500 }));
