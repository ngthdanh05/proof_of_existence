"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { WalletConnect } from "@/components/WalletConnect";
import { FileUploader } from "@/components/FileUploader";

export default function CreatePage() {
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
              className="text-sm font-medium hover:text-blue-600 transition"
            >
              Verify
            </Link>
            <WalletConnect />
          </nav>
        </div>
      </header>

      <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
        <h1 className="text-3xl font-bold">Create Proof of Existence</h1>
        <FileUploader />
      </div>
    </main>
  );
}
