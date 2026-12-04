"use client";

import { useState } from "react";

type ProductionDownloadButtonProps = {
  orderId: string;
};

export default function ProductionDownloadButton({
  orderId,
}: ProductionDownloadButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function downloadProductionFile() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/orders/${orderId}/production-download`,
        { method: "GET" },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Download failed");
      }

      // Open the short-lived signed URL returned by the server.
      window.location.assign(result.downloadUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={downloadProductionFile}
        disabled={loading}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {loading ? "Preparing download..." : "Download production file"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
