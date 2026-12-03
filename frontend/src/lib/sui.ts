import { SuiGrpcClient } from "@mysten/sui/grpc";
import { NETWORK, GRPC_URL } from "./constants";

export const suiClient = new SuiGrpcClient({
  network: NETWORK,
  baseUrl: GRPC_URL || `https://fullnode.${NETWORK}.sui.io:443`,
});
