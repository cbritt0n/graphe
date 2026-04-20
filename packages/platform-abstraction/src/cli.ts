/**
 * Module overview: packages/platform-abstraction/src/cli.ts implements graphe source behavior for this module.
 */
import { createNodePlatformAdapter, describePlatformAdapter } from "./index";

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: Promise<void>.
 */
async function main(): Promise<void> {
  const adapter = createNodePlatformAdapter();
  const connectivity = await adapter.network.canConnect("127.0.0.1", 80, 50);
  console.log(describePlatformAdapter(adapter));
  console.log(`connectivity localhost:80=${connectivity}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
