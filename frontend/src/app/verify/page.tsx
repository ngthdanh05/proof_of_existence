"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { WalletConnect } from "@/components/WalletConnect";
import { VerifyForm } from "@/components/VerifyForm";

function VerifyContent() {
  const params = useSearchParams();
  return (
    <VerifyForm
      initialHash={params.get("hash")}
      initialId={params.get("proof")}
      initialNetwork={params.get("network")}
    />
  );
}

export default function VerifyPage() {
  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header Navigation */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-white/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 min-h-16 flex flex-wrap gap-3 items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-lg text-blue-600 dark:text-blue-400"
          >
            <ShieldCheck className="w-6 h-6" />
            <span>SuiProof</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-3 sm:gap-6">
            <Link
              href="/create"
              className="text-sm font-medium hover:text-blue-600 transition"
            >
              Create Proof
            </Link>
            <Link
              href="/verify"
              className="text-sm font-medium text-blue-600 transition"
            >
              Verify
            </Link>
            <WalletConnect />
          </nav>
        </div>
      </header>

      <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
        <h1 className="text-3xl font-bold">Verify Proof of Existence</h1>
        <Suspense
          fallback={<p role="status">Loading verification parameters…</p>}
        >
          <VerifyContent />
        </Suspense>
      </div>
    </main>
  );
}
