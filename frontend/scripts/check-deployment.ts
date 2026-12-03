import { suiClient } from "../src/lib/sui";
import { readRegistry } from "../src/lib/proofs";
import { NETWORK, PACKAGE_ID, REGISTRY_ID } from "../src/lib/constants";

async function main() {
  const registry = await readRegistry(suiClient);
  await suiClient.getMoveFunction({
    packageId: PACKAGE_ID,
    moduleName: "core",
    name: "create_proof",
  });
  console.log(
    JSON.stringify(
      {
        network: NETWORK,
        packageId: PACKAGE_ID,
        registryId: REGISTRY_ID,
        ...registry,
      },
      null,
      2,
    ),
  );
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
