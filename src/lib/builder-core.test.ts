import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { composeBuiltSheet, validateBuiltRows, dpiTone, ratioDistorted, validateWizardCheckout, effectiveDpi, effectiveDpiAllowingRotation, RATIO_TOLERANCE } from "./builder-core";
import { countLabel } from "./utils";
import { computeSheet, priceBreakdown, breakdownsEqual } from "./pricing-core";
const id = "11111111-1111-4111-8111-111111111111";
const row = { upload_id: id, qty: 1, width_in: 4, height_in: 20 };
describe("built sheet", () => {
  test("sums lengths before splitting: two designs share one 4ft sheet", () => {
    const b = composeBuiltSheet([row, { ...row, upload_id: "22222222-2222-4222-8222-222222222222" }]);
    assert.equal(b.total_length_in, 40.5);
    assert.deepEqual(b.breakdown, [{ size_ft: 4, count: 1 }]);
    assert.equal(priceBreakdown(b.breakdown, [{ size_ft: 3, price: 15, per_sqft: 0 }, { size_ft: 5, price: 25, per_sqft: 0 }]).subtotal, 20);
  });
  test("rejects over-width rows", () => assert.throws(() => composeBuiltSheet([{ ...row, width_in: 22 }])));
  test("rejects zero width and height", () => { assert.throws(() => composeBuiltSheet([{ ...row, width_in: 0 }])); assert.throws(() => composeBuiltSheet([{ ...row, height_in: 0 }])); });
  test("rejects height above 360, including stored numeric strings", () => assert.throws(() => validateBuiltRows([{ ...row, height_in: "360.01" }])));
  test("rejects fractional qty", () => assert.throws(() => composeBuiltSheet([{ ...row, qty: 1.5 }])));
  test("shows only the largest-qty row advisor; ties keep first", () => {
    const b = composeBuiltSheet([{ ...row, qty: 4, height_in: 1 }, { ...row, qty: 4, height_in: 2 }]);
    assert.equal(b.advisor?.height_in, 1);
    assert.equal(b.advisor?.extra_rows, 28);
    assert.equal(b.advisor?.extra_pieces, 140);
  });
  test("no advisor when slack cannot fit a whole row", () => assert.equal(composeBuiltSheet([row]).advisor, null));
  test("multi-sheet total derived from the row, not payload prices", () => {
    const b = composeBuiltSheet([{ ...row, qty: 100 }]);
    assert.equal(b.total_length_in, computeSheet({ design_w: 4, design_h: 20, qty: 100 }).length_in);
    assert.deepEqual(b.breakdown, [{ size_ft: 30, count: 1 }, { size_ft: 4, count: 1 }]);
    assert.deepEqual(validateBuiltRows([{ ...row, price: 0, length_in: 1, breakdown: [] }]), [row]);
  });
  test("DPI thresholds", () => { assert.equal(dpiTone(300), "good"); assert.equal(dpiTone(299), "warning"); assert.equal(dpiTone(150), "warning"); assert.equal(dpiTone(149), "poor"); });
  test("ratio warning beyond 2 percent only", () => { assert.equal(RATIO_TOLERANCE, 0.02); assert.equal(ratioDistorted(4.04, 4, 1), false); assert.equal(ratioDistorted(4.12, 4, 1), true); });
  test("badge DPI: aspect-locked size with a rounded height never drops a tier", () => {
    assert.equal(effectiveDpi(900, 600, 2.5, 1.667), 360); assert.equal(dpiTone(effectiveDpi(900, 600, 2.5, 1.667)), "good");
    assert.equal(effectiveDpi(900, 600, 3, 2), 300); assert.equal(dpiTone(effectiveDpi(900, 600, 3, 2)), "good");
  });
  test("badge DPI: stretched size reports the weaker axis", () => {
    assert.equal(effectiveDpi(900, 600, 3, 400), 1.5); assert.equal(dpiTone(effectiveDpi(900, 600, 3, 400)), "poor");
  });
  test("badge DPI: just inside the tolerance uses horizontal, just outside uses the minimum", () => {
    assert.equal(ratioDistorted(3, 2.03, 1.5), false); assert.equal(effectiveDpi(900, 600, 3, 2.03), 300);
    assert.equal(ratioDistorted(3, 2.05, 1.5), true); assert.equal(effectiveDpi(900, 600, 3, 2.05), 600 / 2.05);
  });
  test("badge DPI: unknown pixel height falls back to horizontal", () => { assert.equal(effectiveDpi(900, null, 3, 400), 300); });
  test("badge DPI on /upload: a size matching the art turned 90° is measured turned, a real stretch is not", () => {
    assert.equal(effectiveDpiAllowingRotation(6000, 1500, 6, 24), 250);
    assert.equal(effectiveDpiAllowingRotation(900, 600, 2, 3), 300);
    assert.equal(effectiveDpiAllowingRotation(900, 600, 3, 2), 300);
    assert.equal(effectiveDpiAllowingRotation(900, 600, 3, 6), 100);
    assert.equal(effectiveDpi(900, 600, 2, 3), 200);
  });
  test("count labels", () => { assert.equal(countLabel(1, "design"), "1 design"); assert.equal(countLabel(2, "design"), "2 designs"); assert.equal(countLabel(1, "piece"), "1 piece"); assert.equal(countLabel(35, "piece"), "35 pieces"); assert.equal(countLabel(0, "piece"), "0 pieces"); });
});

describe("wizard checkout guard", () => {
  const valid = { built_sheet_id: id, claimed_breakdown: [{ size_ft: 4, count: 1 }] };
  test("requires claim and valid reference", () => {
    assert.throws(() => validateWizardCheckout({ built_sheet_id: id }));
    assert.throws(() => validateWizardCheckout({ ...valid, built_sheet_id: "" }));
  });
  test("rejects every mixed legacy field even when null or zero", () => {
    for (const key of ["upload_id", "design_w", "design_h", "job_qty"]) assert.throws(() => validateWizardCheckout({ ...valid, [key]: null }));
  });
  test("does not truncate malformed claims", () => {
    assert.throws(() => validateWizardCheckout({ ...valid, claimed_breakdown: [{ size_ft: 4, count: 1.5 }] }));
    assert.throws(() => validateWizardCheckout({ ...valid, claimed_breakdown: [...valid.claimed_breakdown, { size_ft: 0, count: 1 }] }));
  });
  test("existing shared guard rejects wrong geometry, accepts equal geometry", () => {
    const computed = composeBuiltSheet([row, row]).breakdown;
    assert.equal(breakdownsEqual(validateWizardCheckout({ ...valid, claimed_breakdown: [{ size_ft: 3, count: 1 }] }).claimed_breakdown, computed), false);
    assert.equal(breakdownsEqual(validateWizardCheckout(valid).claimed_breakdown, computed), true);
  });
});
