"use client";

import {
  useCurrentAccount,
  useDAppKit,
  useWallets,
} from "@mysten/dapp-kit-react";
import { useEffect, useState } from "react";
import { NETWORK } from "@/lib/constants";

export function WalletConnect() {
  const account = useCurrentAccount();
  const kit = useDAppKit();
  const wallets = useWallets();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setReady(true), []);
  return (
    <div className="relative text-sm print:hidden">
      {ready && account ? (
        <button
          title={account.address}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await kit.disconnectWallet();
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Disconnect failed.",
              );
            } finally {
              setBusy(false);
            }
          }}
          className="rounded-lg border px-3 py-2"
        >
          {account.address.slice(0, 6)}…{account.address.slice(-4)} · Disconnect
        </button>
      ) : (
        <button
          disabled={!ready || busy}
          onClick={() => setOpen(!open)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-white"
        >
          Connect wallet
        </button>
      )}
      {open && !account && (
        <div
          role="dialog"
          aria-label="Choose Sui wallet"
          className="absolute right-0 top-full mt-2 z-50 w-64 rounded-lg border bg-white dark:bg-slate-900 p-3 shadow-xl space-y-2"
        >
          <p className="font-semibold">Sui {NETWORK} wallet</p>
          {wallets.length ? (
            wallets.map((wallet) => (
              <button
                key={wallet.name}
                disabled={busy}
                className="block w-full text-left border rounded px-3 py-2"
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await kit.connectWallet({ wallet });
                    setOpen(false);
                  } catch (err) {
                    setError(
                      err instanceof Error
                        ? err.message
                        : "Wallet connection failed.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {wallet.name}
              </button>
            ))
          ) : (
            <p>Install a Sui-compatible wallet, then reload this page.</p>
          )}
          <button className="underline" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="max-w-64 text-red-600 break-words">
          {error}
        </p>
      )}
    </div>
  );
}
