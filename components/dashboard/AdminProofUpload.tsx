"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface AdminProofUploadProps {
  orderId: string;
  onUploaded?: () => void;
}

export default function AdminProofUpload({
  orderId,
  onUploaded,
}: AdminProofUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleUpload() {
    if (!file) {
      setError("Please select a proof file.");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError("Maximum file size is 20 MB.");
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Upload a PDF, PNG, JPG, or WEBP file.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    const supabase = createClient();
    const filePath = `${orderId}/${crypto.randomUUID()}-${file.name}`;

    try {
      // Upload the file to a PRIVATE Supabase Storage bucket.
      const { error: uploadError } = await supabase.storage
        .from("proofs")
        .upload(filePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      // Database function creates the next proof version.
      const { data, error: rpcError } = await supabase.rpc(
        "create_order_proof_version",
        {
          p_order_id: orderId,
          p_file_path: filePath,
          p_notes: notes.trim() || null,
        },
      );

      if (rpcError) {
        // Remove the uploaded file if database creation fails.
        await supabase.storage.from("proofs").remove([filePath]);
        throw new Error(rpcError.message);
      }

      setMessage(`Proof uploaded successfully. Proof ID: ${data}`);
      setFile(null);
      setNotes("");
      onUploaded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload proof.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">
        Upload Order Proof
      </h2>

      <p className="mt-1 text-sm text-gray-500">
        Upload a new proof version for this order.
      </p>

      <div className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="proof-file"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Proof file
          </label>

          <input
            id="proof-file"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            disabled={uploading}
            className="block w-full rounded-lg border border-gray-300 p-3 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="proof-notes"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Notes (optional)
          </label>

          <textarea
            id="proof-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Add instructions or revision details..."
            rows={3}
            maxLength={2000}
            disabled={uploading}
            className="w-full rounded-lg border border-gray-300 p-3 text-sm outline-none focus:border-blue-500"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        {message && (
          <p role="status" className="break-words text-sm text-green-700">
            {message}
          </p>
        )}

        <button
          type="button"
          onClick={handleUpload}
          disabled={uploading || !file}
          className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading ? "Uploading..." : "Upload New Proof"}
        </button>
      </div>
    </section>
  );
}
