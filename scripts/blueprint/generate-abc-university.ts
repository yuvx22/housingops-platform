import path from "node:path";

import { writeFilledBlueprintWorkbookFile } from "@/lib/blueprint/templateGenerator";
import { ABC_UNIVERSITY_ROWS } from "@/lib/blueprint/fixtures/abcUniversity";

async function main() {
  const outPath = path.resolve(process.cwd(), "blueprint-templates", "ABC_University_Blueprint.xlsx");
  await writeFilledBlueprintWorkbookFile(outPath, ABC_UNIVERSITY_ROWS);
  console.log(`Wrote ${outPath}`);
}

main();
