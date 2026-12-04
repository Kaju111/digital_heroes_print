"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

const supabase = createClient();

type Order = {
  id: string;
  order_number: string;
  status: string;
  created_at: string;
};

type OrderItem = {
  id: string;
  order_id: string;
  product_name: string;
  artwork_url: string | null;
  configuration: Record<string, unknown> | null;
};

type Proof = {
  id: string;
  order_id: string;
  version_number: number;
  file_path: string;
  status: string;
  notes: string | null;
  created_at: string;
};

type RevisionRequest = {
  id: string;
  order_id: string;
  proof_id: string;
  comment: string;
  status: string;
  created_at: string;
};

export default function AdminProofManagementPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [requests, setRequests] = useState<RevisionRequest[]>([]);
  const [selectedOrder, setSelectedOrder] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const router = useRouter();

  useEffect(() => {
    const checkAdminAccess = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (error || !profile || profile.role !== "admin") {
        router.replace("/dashboard");
      }
    };

    checkAdminAccess();
  }, [router, supabase]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: orderData, error: orderError } = await supabase
        .from("orders")
        .select("id, order_number, status, created_at")
        .order("created_at", { ascending: false });

      if (orderError) throw orderError;

      const orderRows = (orderData ?? []) as Order[];
      setOrders(orderRows);

      if (!orderRows.length) {
        setItems([]);
        setProofs([]);
        setRequests([]);
        return;
      }

      const ids = orderRows.map((order) => order.id);

      const [
        { data: itemData, error: itemError },
        { data: proofData, error: proofError },
        { data: requestData, error: requestError },
      ] = await Promise.all([
        supabase
          .from("order_items")
          .select("id, order_id, product_name, artwork_url, configuration")
          .in("order_id", ids),
        supabase
          .from("order_proofs")
          .select(
            "id, order_id, version_number, file_path, status, notes, created_at",
          )
          .in("order_id", ids)
          .order("version_number", { ascending: false }),
        supabase
          .from("proof_change_requests")
          .select("id, order_id, proof_id, comment, status, created_at")
          .in("order_id", ids)
          .order("created_at", { ascending: false }),
      ]);

      if (itemError) throw itemError;
      if (proofError) throw proofError;
      if (requestError) throw requestError;

      setItems((itemData ?? []) as OrderItem[]);
      setProofs((proofData ?? []) as Proof[]);
      setRequests((requestData ?? []) as RevisionRequest[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load admin proof data.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredOrders = orders.filter((order) => {
    const query = search.toLowerCase();
    const orderItems = items.filter((item) => item.order_id === order.id);

    return (
      order.order_number?.toLowerCase().includes(query) ||
      order.id.toLowerCase().includes(query) ||
      orderItems.some((item) => item.product_name.toLowerCase().includes(query))
    );
  });

  async function uploadProof() {
    if (!selectedOrder) {
      setError("Please select an order first.");
      return;
    }

    if (!selectedFile) {
      setError("Please choose a proof file to upload.");
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setError("Only PDF, PNG, JPG and WEBP files are allowed.");
      return;
    }

    if (selectedFile.size > 25 * 1024 * 1024) {
      setError("File size must be 25 MB or less.");
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");

    let uploadedPath: string | null = null;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please log in first.");

      const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      const filePath = `proofs/${selectedOrder}/${crypto.randomUUID()}-${safeName}`;

      // 1. Upload the file to the existing Storage bucket.
      const { error: storageError } = await supabase.storage
        .from("artwork-files")
        .upload(filePath, selectedFile, {
          upsert: false,
          contentType: selectedFile.type,
        });

      if (storageError) throw storageError;

      uploadedPath = filePath;

      // 2. Let PostgreSQL assign the next version number.
      const { data: proofId, error: rpcError } = await supabase.rpc(
        "create_order_proof_version",
        {
          p_order_id: selectedOrder,
          p_file_path: filePath,
          p_notes: notes.trim() || null,
        },
      );

      if (rpcError) throw rpcError;

      // 3. Reset the form and refresh proof history.
      setNotice(`Proof uploaded successfully. Proof ID: ${proofId}`);
      setSelectedFile(null);
      setNotes("");

      const fileInput = document.getElementById(
        "proof-file",
      ) as HTMLInputElement | null;

      if (fileInput) fileInput.value = "";

      uploadedPath = null;

      await loadData();
    } catch (err) {
      console.error("Proof upload failed:", err);

      // Best-effort cleanup if the database operation fails.
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from("artwork-files")
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error("Storage cleanup failed:", cleanupError);
        }
      }

      setError(
        err instanceof Error
          ? err.message
          : "Proof upload failed. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function updateRequestStatus(
    requestId: string,
    status: "in_progress" | "resolved",
  ) {
    setError("");
    setNotice("");

    const { error: updateError } = await supabase
      .from("proof_change_requests")
      .update({
        status,
        ...(status === "resolved"
          ? { resolved_at: new Date().toISOString() }
          : {}),
      })
      .eq("id", requestId);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setNotice(`Revision request marked ${status.replace("_", " ")}.`);
    await loadData();
  }

  const activeProofs = proofs.filter((proof) => proof.status !== "superseded");

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin"
          className="text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          ← Back to dashboard
        </Link>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
              Admin workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
              Proof management
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Upload proof versions and manage customer revision requests.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50"
          >
            {loading ? "Refreshing…" : "Refresh data"}
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total orders", value: orders.length },
            { label: "Current proofs", value: activeProofs.length },
            {
              label: "Open revisions",
              value: requests.filter((request) => request.status === "open")
                .length,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <p className="text-sm text-slate-500">{stat.label}</p>
              <p className="mt-2 text-2xl font-bold">{stat.value}</p>
            </div>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            {notice}
          </div>
        )}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-xl font-bold">Upload a proof</h2>
          <p className="mt-1 text-sm text-slate-500">
            Select an order and upload its next proof version.
          </p>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div>
              <label
                htmlFor="proof-order"
                className="mb-2 block text-sm font-semibold"
              >
                Select order
              </label>
              <select
                id="proof-order"
                value={selectedOrder}
                onChange={(event) => setSelectedOrder(event.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"
              >
                <option value="">Choose an order…</option>
                {orders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.order_number || order.id} — {order.status}
                  </option>
                ))}
              </select>

              {selectedOrder && (
                <div className="mt-3 rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Order artwork
                  </p>
                  {items
                    .filter((item) => item.order_id === selectedOrder)
                    .map((item) => (
                      <div key={item.id} className="mt-2 text-sm">
                        <p className="font-medium">{item.product_name}</p>
                        {item.artwork_url ? (
                          <a
                            href="#order-artwork"
                            onClick={async (event) => {
                              event.preventDefault();
                              const { data, error: urlError } =
                                await supabase.storage
                                  .from("artwork-files")
                                  .createSignedUrl(item.artwork_url!, 3600);

                              if (urlError || !data?.signedUrl) {
                                setError(
                                  urlError?.message ||
                                    "Could not open the artwork.",
                                );
                                return;
                              }

                              window.open(
                                data.signedUrl,
                                "_blank",
                                "noopener,noreferrer",
                              );
                            }}
                            className="mt-1 inline-block text-blue-700 underline"
                          >
                            Open customer artwork ↗
                          </a>
                        ) : (
                          <p className="mt-1 text-xs text-slate-500">
                            No artwork file linked to this item.
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="proof-file"
                className="mb-2 block text-sm font-semibold"
              >
                Proof file
              </label>
              <input
                id="proof-file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] ?? null)
                }
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2"
              />
              <p className="mt-2 text-xs text-slate-500">
                PDF or image, maximum 25 MB.
              </p>

              <label
                htmlFor="proof-notes"
                className="mb-2 mt-4 block text-sm font-semibold"
              >
                Designer notes (optional)
              </label>
              <textarea
                id="proof-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Describe the design or changes in this version…"
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm"
              />

              <button
                type="button"
                onClick={() => void uploadProof()}
                disabled={uploading || loading}
                className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {uploading ? "Uploading proof…" : "Upload next proof version"}
              </button>
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-bold">Orders and proof history</h2>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search order or product…"
              className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm sm:max-w-xs"
            />
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Loading orders…
            </p>
          ) : filteredOrders.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No matching orders found.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {filteredOrders.map((order) => {
                const orderItems = items.filter(
                  (item) => item.order_id === order.id,
                );
                const orderProofs = proofs.filter(
                  (proof) => proof.order_id === order.id,
                );
                const orderRequests = requests.filter(
                  (request) => request.order_id === order.id,
                );

                return (
                  <article
                    key={order.id}
                    className="rounded-xl border border-slate-200 p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="font-bold">
                          Order {order.order_number || order.id}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {new Date(order.created_at).toLocaleString("en-IN")}
                        </p>
                      </div>
                      <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize">
                        {order.status.replaceAll("_", " ")}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2">
                      {orderItems.map((item) => (
                        <p key={item.id} className="text-sm text-slate-700">
                          {item.product_name}
                          {item.artwork_url
                            ? " · Artwork attached"
                            : " · No artwork"}
                        </p>
                      ))}
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <p className="text-sm font-semibold">
                        Proof versions ({orderProofs.length})
                      </p>
                      {orderProofs.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-500">
                          No proofs uploaded yet.
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {orderProofs.map((proof) => (
                            <span
                              key={proof.id}
                              className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium"
                            >
                              v{proof.version_number} ·{" "}
                              {proof.status.replaceAll("_", " ")}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {orderRequests.length > 0 && (
                      <div className="mt-4 border-t border-slate-100 pt-4">
                        <p className="text-sm font-semibold">
                          Customer revision requests
                        </p>
                        <div className="mt-3 space-y-3">
                          {orderRequests.map((request) => (
                            <div
                              key={request.id}
                              className="rounded-xl bg-amber-50 p-3"
                            >
                              <p className="text-sm">{request.comment}</p>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs capitalize text-slate-600">
                                  {request.status.replaceAll("_", " ")}
                                </span>
                                {request.status !== "resolved" && (
                                  <div className="flex gap-2">
                                    {request.status === "open" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void updateRequestStatus(
                                            request.id,
                                            "in_progress",
                                          )
                                        }
                                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                                      >
                                        Mark in progress
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void updateRequestStatus(
                                          request.id,
                                          "resolved",
                                        )
                                      }
                                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                                    >
                                      Mark resolved
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOrder(order.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="mt-4 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
                    >
                      Upload proof for this order
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          Admin access and production-file permissions must be enforced by
          Supabase RLS and server-side policies, not only by this interface.
        </p>
      </div>
    </main>
  );
}
