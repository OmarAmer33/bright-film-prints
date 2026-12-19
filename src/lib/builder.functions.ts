import { createServerFn } from "@tanstack/react-start";
import { validateBuiltRows } from "./builder-core";

export type BuiltQuote = Awaited<ReturnType<typeof import("./builder.server").resolveBuiltSheet>>;
export const quoteBuiltSheet = createServerFn({ method: "POST" })
  .inputValidator(validateBuiltRows)
  .handler(async ({ data }): Promise<BuiltQuote> => {
    const { resolveBuiltSheet } = await import("./builder.server");
    return resolveBuiltSheet(data);
  });
export const saveBuiltSheet = createServerFn({ method: "POST" })
  .inputValidator(validateBuiltRows)
  .handler(async ({ data }) => {
    const { saveBuiltSheetRows } = await import("./builder.server");
    return saveBuiltSheetRows(data);
  });
