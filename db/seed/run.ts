import { seedCheckout } from "./checkout";
import { seedInventory } from "./inventory";
import { seedOperations } from "./operations";
import { DEV_PASSWORD, seedUsers } from "./users";

// Pure function, no side effects on import — safe for both `db/seed/index.ts`
// (unconditional CLI entry) and `db/seed/ensure.ts` (conditional CLI entry)
// to import without triggering a seed just by loading this module.
export function seedAll() {
  const inventoryResult = seedInventory();
  console.log("Inventory seeded:", inventoryResult);

  const userResult = seedUsers();
  console.log("Users seeded:", userResult);
  if (process.env.NODE_ENV !== "production") {
    console.log(`Dev login password for every seeded account: "${DEV_PASSWORD}"`);
  } else {
    console.log("Users seeded with per-role passwords from SEED_*_PASSWORD environment variables.");
  }

  const operationsResult = seedOperations();
  console.log("Operations seeded:", operationsResult);

  const checkoutResult = seedCheckout();
  console.log("Checkout seeded:", checkoutResult);

  return { inventoryResult, userResult, operationsResult, checkoutResult };
}
