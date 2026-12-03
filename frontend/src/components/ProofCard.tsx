"use client";

import React from "react";
import Link from "next/link";
import { explorerUrl } from "@/lib/constants";
import { QRGenerator } from "./QRGenerator";
import { getWalrusViewUrl } from "@/lib/walrus";

interface ProofCardProps {
  timestamp: number;
  txDigest: string;
  proofObjectId?: string;
  contentHash: string;
  blobId: string;
  fileName: string;
  ownerAddress: string;
}

export function ProofCard({
  timestamp,
  txDigest,
  proofObjectId,
  contentHash,
  blobId,
  fileName,
  ownerAddress,
}: ProofCardProps) {
  const truncatedHash = `${contentHash.slice(0, 10)}...${contentHash.slice(-10)}`;
  const truncatedOwner = ownerAddress
    ? `${ownerAddress.slice(0, 8)}...${ownerAddress.slice(-6)}`
    : "Anonymous";

  return (
    <div className="proof-certificate w-full max-w-2xl mx-auto border-2 border-amber-500/40 rounded-2xl p-6 bg-gradient-to-br from-amber-50/50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 shadow-xl my-6">
      <div className="border border-amber-500/20 rounded-xl p-6 relative">
        {/* Header Certificate */}
        <div className="text-center mb-6 border-b pb-4 border-amber-500/20">
          <p className="text-xs uppercase tracking-widest text-amber-600 dark:text-amber-400 font-bold">
            Sui Blockchain On-Chain Record
          </p>
          <h2 className="text-2xl font-serif font-bold text-slate-800 dark:text-slate-100 mt-1">
            Certificate of Existence
          </h2>
        </div>

        {/* Thông tin Chi tiết & Mã QR */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase">
                Document Name
              </p>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {fileName}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 font-medium uppercase">
                SHA-256 Content Hash
              </p>
              <p className="font-mono text-xs text-blue-600 dark:text-blue-400 break-all">
                <span title={contentHash}>{truncatedHash}</span>
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 font-medium uppercase">
                Registrant Address
              </p>
              <p className="font-mono text-xs">
                <span title={ownerAddress}>{truncatedOwner}</span>
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 font-medium uppercase">
                Issued Timestamp
              </p>
              <p className="text-xs">{new Date(timestamp).toLocaleString()}</p>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center">
            <QRGenerator
              contentHash={contentHash}
              proofObjectId={proofObjectId}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mt-5 text-sm print:hidden">
          <Link
            href={`/verify?hash=${contentHash}&proof=${proofObjectId || ""}`}
            className="underline"
          >
            Verify this proof
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="underline"
          >
            Download certificate / Print PDF
          </button>
        </div>
        <p className="text-xs mt-4 text-slate-500">
          This records a hash and its registrant at a point in time. It does not
          establish authorship or legal ownership.
        </p>
        {/* Links Tra Cứu */}
        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-4 text-xs font-medium justify-between">
          <a
            href={explorerUrl("tx", txDigest)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline flex items-center gap-1"
          >
            🔍 View Transaction on Suiscan ↗
          </a>

          {blobId && (
            <a
              href={getWalrusViewUrl(blobId)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-600 hover:underline flex items-center gap-1"
            >
              📦 View Blob on Walrus ↗
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
