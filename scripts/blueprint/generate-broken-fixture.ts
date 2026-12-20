import path from "node:path";

import { BROKEN_EXAMPLE_ROWS } from "@/lib/blueprint/fixtures/brokenExample";
import { writeFilledBlueprintWorkbookFile } from "@/lib/blueprint/templateGenerator";

async function main() {
  const outPath = path.resolve(process.cwd(), "blueprint-templates", "Broken_Example_Blueprint.xlsx");
  await writeFilledBlueprintWorkbookFile(outPath, BROKEN_EXAMPLE_ROWS);
  console.log(`Wrote ${outPath}`);
}

main();
