import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SHEET_LAYOUTS, SHEET_LAYOUT_INPUTS } from "./gang-sheet-layouts";
import { SHEET_WIDTH_IN } from "../../lib/pricing-core";

// A failure here means the homepage illustration drifted from the builder's
// real layout rules, or those rules changed under it.
describe("homepage gang-sheet illustration", () => {
  test("spare counts come out as 4, 15 and 7", () => {
    assert.deepEqual(SHEET_LAYOUTS.map(l => l.extra_pieces), [4, 15, 7]);
  });
  test("every layout is exactly one 3 ft sheet", () => {
    for (const l of SHEET_LAYOUTS) {
      assert.deepEqual(l.breakdown, [{ size_ft: 3, count: 1 }]);
      assert.equal(l.paid_in, 36);
    }
  });
  test("four bands, each a different repeat count of at least two, with full columns and no tie for most-repeated", () => {
    SHEET_LAYOUT_INPUTS.forEach((bands, i) => {
      const layout = SHEET_LAYOUTS[i]!;
      assert.equal(bands.length, 4);
      const qtys = bands.map(b => b.qty);
      assert.equal(new Set(qtys).size, 4);
      assert.ok(Math.min(...qtys) >= 2);
      for (const row of layout.bands) assert.equal(row.qty, row.per_row * row.rows);
      assert.equal(layout.cells.length, qtys.reduce((a, b) => a + b, 0));
    });
  });
  test("every design sits on the film and bands never overlap", () => {
    for (const l of SHEET_LAYOUTS) {
      for (const c of l.cells) {
        assert.ok(c.across_in >= 0 && c.across_in + c.width_in <= SHEET_WIDTH_IN);
        assert.ok(c.along_in >= 0 && c.along_in + c.length_in <= l.used_in);
        const band = l.bands[c.band]!;
        assert.ok(c.along_in >= band.start_in && c.along_in + c.length_in <= band.start_in + band.length_in);
      }
      l.bands.forEach((b, i) => { if (i > 0) assert.equal(b.start_in, l.bands[i - 1]!.start_in + l.bands[i - 1]!.length_in); });
      assert.ok(l.used_in < l.paid_in);
    }
  });
});
