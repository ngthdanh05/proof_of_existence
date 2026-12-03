import { useCurrentClient } from "@mysten/dapp-kit-react";
import { useQuery } from "@tanstack/react-query";
import { readRegistry } from "@/lib/proofs";
import { NETWORK, REGISTRY_ID } from "@/lib/constants";

export function useRegistryStats() {
  const client = useCurrentClient();
  const { data, isPending, error } = useQuery({
    queryKey: ["registry-stats", NETWORK, REGISTRY_ID],
    queryFn: async () => (await readRegistry(client)).total,
    refetchInterval: 30_000,
    retry: 1,
  });
  return { totalProofs: data ?? null, loading: isPending, error };
}
