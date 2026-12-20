import path from "node:path";

import { writeBlueprintTemplateFile } from "@/lib/blueprint/templateGenerator";

async function main() {
  const outPath = path.resolve(process.cwd(), "blueprint-templates", "HousingOps_Blueprint_Template.xlsx");
  await writeBlueprintTemplateFile(outPath);
  console.log(`Wrote ${outPath}`);
}

main();
