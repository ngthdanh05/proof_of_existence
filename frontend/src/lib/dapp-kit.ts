import { createDAppKit } from "@mysten/dapp-kit-react";
import { NETWORK } from "./constants";
import { suiClient } from "./sui";

export const dAppKit = createDAppKit({
  networks: [NETWORK],
  defaultNetwork: NETWORK,
  slushWalletConfig: null,
  createClient: () => suiClient,
});
declare module "@mysten/dapp-kit-react" {
  interface Register {
    dAppKit: typeof dAppKit;
  }
}
