"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import ProductionDownloadButton from "@/components/ProductionDownloadButton";

type ProofStatus = "pending" | "approved" | "changes_requested" | "superseded";

type CustomerOrder = {
  id: string;
  order_number: string;
  status: string;
  created_at: string;
};

type Proof = {
  id: string;
  order_id: string;
  version_number: number;
  file_path: string;
  status: ProofStatus;
  notes: string | null;
  created_at: string;
  approved_at: string | null;
  previewUrl?: string;
  order_number?: string;
};

type ChangeRequest = {
  id: string;
  proof_id: string;
  order_id: string;
  comment: string;
  status: "open" | "in_progress" | "resolved";
  created_at: string;
};

const supabase = createClient();

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusClasses(status: ProofStatus) {
  switch (status) {
    case "approved":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "changes_requested":
      return "bg-amber-50 text-amber-800 ring-amber-200";
    case "superseded":
      return "bg-slate-100 text-slate-600 ring-slate-200";
    default:
      return "bg-blue-50 text-blue-700 ring-blue-200";
  }
}

export default function CustomerProofsPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [requests, setRequests] = useState<ChangeRequest[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [accessState, setAccessState] = useState<
    "checking" | "allowed" | "denied"
  >("checking");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProofs = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();
      if (authError) throw authError;
      const user = authData.user;
      if (!user) {
        setAccessState("denied");
        window.location.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile?.role !== "customer") {
        setAccessState("denied");
        window.location.replace(
          profile?.role === "admin" ? "/admin" : "/login",
        );
        return;
      }

      // Only render customer proof content after the role is verified.
      setAccessState("allowed");

      const { data: orderRows, error: ordersError } = await supabase
        .from("orders")
        .select("id, order_number, status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (ordersError) throw ordersError;

      const customerOrders = (orderRows ?? []) as CustomerOrder[];
      setOrders(customerOrders);

      if (customerOrders.length === 0) {
        setProofs([]);
        setRequests([]);
        return;
      }

      const orderIds = customerOrders.map((order) => order.id);
      const { data: proofRows, error: proofError } = await supabase
        .from("order_proofs")
        .select(
          "id, order_id, version_number, file_path, status, notes, created_at, approved_at",
        )
        .in("order_id", orderIds)
        .order("version_number", { ascending: false });
      if (proofError) throw proofError;

      const orderNumberById = new Map(
        customerOrders.map((order) => [order.id, order.order_number]),
      );
      const proofResults = await Promise.all(
        ((proofRows ?? []) as Proof[]).map(async (proof) => {
          const { data, error: signedUrlError } = await supabase.storage
            .from("artwork-files")
            .createSignedUrl(proof.file_path, 60 * 60);
          if (signedUrlError) {
            console.error("Proof preview URL error:", signedUrlError.message);
          }
          return {
            ...proof,
            order_number: orderNumberById.get(proof.order_id) ?? "Order",
            previewUrl: data?.signedUrl,
          };
        }),
      );
      setProofs(proofResults);

      const { data: requestRows, error: requestError } = await supabase
        .from("proof_change_requests")
        .select("id, proof_id, order_id, comment, status, created_at")
        .in("order_id", orderIds)
        .order("created_at", { ascending: false });
      if (requestError) throw requestError;
      setRequests((requestRows ?? []) as ChangeRequest[]);
    } catch (caught) {
      setAccessState((current) =>
        current === "checking" ? "denied" : current,
      );
      console.error("Loading proofs failed:", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to load proofs. Check the Supabase schema and access policies.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProofs();
  }, [loadProofs]);

  async function approveProof(proof: Proof) {
    const confirmed = window.confirm(
      `Approve ${proof.order_number} proof v${proof.version_number}? Make sure you have checked the proof carefully.`,
    );
    if (!confirmed) return;

    setBusyId(proof.id);
    setError(null);
    setNotice(null);
    try {
      const { error: rpcError } = await supabase.rpc("approve_order_proof", {
        p_proof_id: proof.id,
      });
      if (rpcError) throw rpcError;
      setNotice(`Proof v${proof.version_number} approved successfully.`);
      await loadProofs();
    } catch (caught) {
      console.error("Proof approval failed:", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not approve this proof. Please try again.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function requestChanges(proof: Proof) {
    const comment = (comments[proof.id] ?? "").trim();
    if (comment.length < 5) {
      setError("Please describe the changes you need (at least 5 characters).");
      return;
    }

    setBusyId(proof.id);
    setError(null);
    setNotice(null);
    try {
      const { error: requestError } = await supabase.rpc(
        "request_order_proof_changes",
        {
          p_proof_id: proof.id,
          p_comment: comment,
        },
      );
      if (requestError) throw requestError;

      setComments((previous) => ({ ...previous, [proof.id]: "" }));
      setNotice(
        `Your revision request for proof v${proof.version_number} has been submitted.`,
      );
      await loadProofs();
    } catch (caught) {
      console.error("Revision request failed:", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not submit your revision request. Please try again.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const orderNumberById = new Map(
    orders.map((order) => [order.id, order.order_number]),
  );
  const openProofs = proofs.filter((proof) => proof.status !== "superseded");

  if (accessState !== "allowed") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-4 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          {accessState === "checking" ? (
            <>
              <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
              <h1 className="text-lg font-semibold">Verifying access…</h1>
              <p className="mt-2 text-sm text-slate-500">
                Please wait while we verify your account permissions.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-lg font-semibold">Access not available</h1>
              <p className="mt-2 text-sm text-slate-500">
                We could not verify customer access for this page. You may need
                to sign in again or contact support.
              </p>
              {error && (
                <p
                  role="alert"
                  className="mt-3 break-words text-sm text-red-700"
                >
                  {error}
                </p>
              )}
              <Link
                href="/login"
                className="mt-5 inline-flex rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
              >
                Go to login
              </Link>
            </>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f8fa] px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link
              href="/dashboard"
              className="mb-3 inline-flex text-sm font-medium text-slate-500 hover:text-slate-900"
            >
              ← Back to dashboard
            </Link>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">
              Customer workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Proof center
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Review your artwork proofs, request revisions, and approve the
              exact version you want printed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadProofs()}
            disabled={loading}
            className="inline-flex items-center justify-center cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Refreshing…" : "Refresh proofs"}
          </button>
        </div>

        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Orders</p>
            <p className="mt-1 text-2xl font-bold">{orders.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Current proofs</p>
            <p className="mt-1 text-2xl font-bold">{openProofs.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Open revision requests</p>
            <p className="mt-1 text-2xl font-bold">
              {requests.filter((request) => request.status === "open").length}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {notice}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading your proofs…
          </div>
        ) : proofs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-xl">
              ▤
            </div>
            <h2 className="mt-4 text-lg font-semibold">No proofs yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              When a proof is prepared for one of your orders, it will appear
              here with its version number and review actions.
            </p>
            <Link
              href="/dashboard"
              className="mt-5 inline-flex rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
            >
              View my orders
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {proofs.map((proof) => {
              const isCurrent = proof.status !== "superseded";
              const isBusy = busyId === proof.id;
              const isPdf = proof.file_path.toLowerCase().endsWith(".pdf");
              const proofRequests = requests.filter(
                (request) => request.proof_id === proof.id,
              );

              return (
                <article
                  key={proof.id}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${isCurrent ? "border-slate-200" : "border-slate-100 opacity-75"}`}
                >
                  <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                        {proof.order_number ??
                          orderNumberById.get(proof.order_id) ??
                          "Order"}
                      </p>
                      <h2 className="mt-1 text-lg font-bold">
                        Proof version v{proof.version_number}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Uploaded {formatDate(proof.created_at)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${statusClasses(proof.status)}`}
                    >
                      {proof.status.replaceAll("_", " ")}
                    </span>
                  </div>

                  <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
                    <div>
                      <div className="flex min-h-56 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
                        {proof.previewUrl && !isPdf ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={proof.previewUrl}
                            alt={`Proof v${proof.version_number}`}
                            className="max-h-[420px] w-full object-contain"
                          />
                        ) : (
                          <div className="px-4 py-8 text-center">
                            <div className="text-4xl">
                              {isPdf ? "PDF" : "FILE"}
                            </div>
                            <p className="mt-3 text-sm text-slate-500">
                              {isPdf
                                ? "PDF proof ready to review"
                                : "Open the file to review this proof"}
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-3">
                        {proof.previewUrl && (
                          <a
                            href={proof.previewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
                          >
                            Open full proof ↗
                          </a>
                        )}
                        {proof.notes && (
                          <p className="self-center text-sm text-slate-600">
                            Designer note: {proof.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-4">
                      {proof.status === "approved" ? (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                          <p className="font-semibold text-emerald-900">
                            This version is approved
                          </p>

                          <p className="mt-1 text-sm leading-5 text-emerald-800">
                            Approval recorded
                            {proof.approved_at
                              ? ` on ${formatDate(proof.approved_at)}`
                              : ""}
                            . Production access should be controlled by the
                            server-side approval check.
                          </p>

                          {/* Add the production download button here */}
                          <div className="mt-4">
                            <ProductionDownloadButton
                              orderId={proof.order_id}
                            />
                          </div>
                        </div>
                      ) : proof.status === "superseded" ? (
                        <div className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
                          An older version. Review the latest proof before
                          approving.
                        </div>
                      ) : (
                        <>
                          <div className="rounded-xl border border-slate-200 p-4">
                            <h3 className="font-semibold">
                              Approve this version
                            </h3>
                            <p className="mt-1 text-sm leading-5 text-slate-500">
                              Confirm the layout, text, dimensions and artwork
                              before approval.
                            </p>
                            <button
                              type="button"
                              onClick={() => void approveProof(proof)}
                              disabled={isBusy || proof.status !== "pending"}
                              className="mt-4 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold cursor-pointer text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 "
                            >
                              {isBusy
                                ? "Saving…"
                                : "Approve proof v" + proof.version_number}
                            </button>
                          </div>
                          <div className="rounded-xl border border-slate-200 p-4">
                            <h3 className="font-semibold">Request changes</h3>
                            <p className="mt-1 text-sm leading-5 text-slate-500">
                              Describe exactly what should be corrected. The
                              team can upload a new version afterwards.
                            </p>
                            <label
                              htmlFor={`comment-${proof.id}`}
                              className="mt-3 block text-sm font-medium text-slate-700"
                            >
                              Revision notes
                            </label>
                            <textarea
                              id={`comment-${proof.id}`}
                              value={comments[proof.id] ?? ""}
                              onChange={(event) =>
                                setComments((previous) => ({
                                  ...previous,
                                  [proof.id]: event.target.value,
                                }))
                              }
                              rows={4}
                              maxLength={2000}
                              placeholder="For example: update the phone number and move the logo to the top-right…"
                              className="mt-1 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            />
                            <button
                              type="button"
                              onClick={() => void requestChanges(proof)}
                              disabled={
                                isBusy || proof.status === "changes_requested"
                              }
                              className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy
                                ? "Submitting…"
                                : proof.status === "changes_requested"
                                  ? "Changes already requested"
                                  : "Submit revision request"}
                            </button>
                          </div>
                        </>
                      )}

                      {proofRequests.length > 0 && (
                        <div className="rounded-xl bg-slate-50 p-4">
                          <h3 className="text-sm font-semibold">
                            Revision request history
                          </h3>
                          <ul className="mt-3 space-y-3">
                            {proofRequests.map((request) => (
                              <li
                                key={request.id}
                                className="border-l-2 border-slate-300 pl-3"
                              >
                                <p className="text-sm leading-5 text-slate-700">
                                  {request.comment}
                                </p>
                                <p className="mt-1 text-xs capitalize text-slate-500">
                                  {request.status.replaceAll("_", " ")} ·{" "}
                                  {formatDate(request.created_at)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-8 text-center text-xs leading-5 text-slate-500">
          Only review proofs linked to your account. Approval and
          production-file permissions must also be enforced by Supabase policies
          or server-side APIs.
        </p>
      </div>
    </main>
  );
}
