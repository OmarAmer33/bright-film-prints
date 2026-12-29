import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES, UPLOAD_CHUNK_BYTES, checkTypeAndSize, sniffMime, uploadPath } from "./uploads-core";

const id = "11111111-1111-4111-8111-111111111111";
describe("upload rules", () => {
  test("image cap is 44 MB/ft x 30 ft plus 25% (1,650 MB); PDF cap is 50 MB", () => {
    assert.equal(MAX_IMAGE_BYTES, 44 * 30 * 1.25 * 1024 * 1024);
    assert.equal(MAX_PDF_BYTES, 50 * 1024 * 1024);
  });
  test("a piece stays under the edge's 500 MiB single-request limit", () => assert.ok(UPLOAD_CHUNK_BYTES < 524288000));
  test("only PNG, JPG and PDF are accepted", () => {
    for (const m of ["image/png", "image/jpeg", "application/pdf"]) assert.equal(checkTypeAndSize(m, 1000).ok, true);
    for (const m of ["image/gif", "image/svg+xml", "text/plain", "", null, undefined]) {
      const r = checkTypeAndSize(m, 1000);
      assert.equal(r.ok, false);
      assert.equal(!r.ok && r.status, 415);
    }
  });
  test("an image at the cap passes and one byte over is refused", () => {
    assert.equal(checkTypeAndSize("image/png", MAX_IMAGE_BYTES).ok, true);
    const over = checkTypeAndSize("image/png", MAX_IMAGE_BYTES + 1);
    assert.equal(!over.ok && over.status, 413);
  });
  test("a PDF over 50 MB is refused even though an image that size passes", () => {
    assert.equal(checkTypeAndSize("image/png", MAX_PDF_BYTES + 1).ok, true);
    const over = checkTypeAndSize("application/pdf", MAX_PDF_BYTES + 1);
    assert.equal(!over.ok && over.status, 413);
  });
  test("empty, fractional and non-numeric sizes are refused", () => {
    for (const s of [0, -1, 1.5, NaN, Infinity, "100", null]) assert.equal(checkTypeAndSize("image/png", s).ok, false);
  });
  test("an upload id maps to exactly one path; anything else maps to none", () => {
    assert.equal(uploadPath(id, "image/png"), `${id}.png`);
    assert.equal(uploadPath(id, "image/jpeg"), `${id}.jpg`);
    assert.equal(uploadPath(id, "application/pdf"), `${id}.pdf`);
    for (const bad of [`../${id}`, `${id}.png`, `other/${id}`, "ABCDEF12-1111-4111-8111-111111111111", "", null, 7]) assert.equal(uploadPath(bad, "image/png"), null);
    assert.equal(uploadPath(id, "image/gif"), null);
  });
  test("file type is read from the bytes, not the label", () => {
    assert.equal(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), "image/png");
    assert.equal(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
    assert.equal(sniffMime(new TextEncoder().encode("%PDF-1.7")), "application/pdf");
    assert.equal(sniffMime(new TextEncoder().encode("hello, I am a PNG")), null);
    assert.equal(sniffMime(new Uint8Array([])), null);
  });
});
