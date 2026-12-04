"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Clock3,
  FileText,
  Layers3,
  LogOut,
  Package,
  Palette,
  Plus,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type CustomerProfile = {
  id: string;
  full_name: string;
  role: string;
  created_at: string;
};

type OrderConfiguration = {
  product_slug?: string;
  width_cm?: number;
  height_cm?: number;
  material?: string;
  artwork_id?: string | null;
  artwork_name?: string | null;
  artwork_file_path?: string | null;
};

type OrderItem = {
  id: string;
  order_id: string;
  product_name: string;
  quantity: number;
  configuration: OrderConfiguration | null;
  artwork_url?: string | null;
  artworkPreviewUrl?: string;
};

type CustomerOrder = {
  id: string;
  order_number: string;
  status: string;
  total: number | string;
  currency: string;
  payment_status: string;
  created_at: string;
  items: OrderItem[];
};

type SavedDesign = {
  id: string;
  name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
  previewUrl?: string;
};

function buildReorderUrl(item?: OrderItem) {
  const config = item?.configuration;

  if (!item || !config?.product_slug) {
    return "/#calculator";
  }

  const params = new URLSearchParams({
    product: config.product_slug,
    width: String(config.width_cm ?? 10),
    height: String(config.height_cm ?? 10),
    quantity: String(item.quantity),
    material: config.material ?? "standard",
  });

  return `/?${params.toString()}#calculator`;
}

const quickLinks = [
  {
    title: "Configure a product",
    description: "Choose a product, material and quantity.",
    href: "/#calculator",
    icon: Box,
  },
  {
    title: "Start designing",
    description: "Prepare artwork for your next print job.",
    href: "/designer",
    icon: Palette,
  },
  {
    title: "Explore products",
    description: "Explore products and printing options.",
    href: "/#divisions",
    icon: Layers3,
  },
  {
    title: "Review proofs",
    description: "Review artwork, approve proofs or request changes.",
    href: "/dashboard/proofs",
    icon: FileText,
  },
];

export default function CustomerDashboard() {
  const router = useRouter();

  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [designError, setDesignError] = useState("");
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      const supabase = createClient();

      try {
        const {
          data: { user: currentUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!currentUser) {
          router.replace("/login");
          return;
        }

        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("id, full_name, role, created_at")
          .eq("id", currentUser.id)
          .maybeSingle();

        if (profileError) throw profileError;

        if (!profileData) {
          router.replace("/login");
          return;
        }

        // Admin ko customer dashboard access nahi karne dena.
        if (profileData.role === "admin") {
          router.replace("/admin");
          return;
        }

        // Sirf customer role ko customer dashboard use karne dena.
        if (profileData.role !== "customer") {
          router.replace("/login");
          return;
        }

        // Load this customer's orders.
        const { data: orderRows, error: ordersError } = await supabase
          .from("orders")
          .select(
            "id, order_number, status, total, currency, payment_status, created_at",
          )
          .eq("user_id", currentUser.id)
          .order("created_at", { ascending: false });

        if (ordersError) throw ordersError;

        const fetchedOrders = (orderRows ?? []) as Omit<
          CustomerOrder,
          "items"
        >[];

        let fetchedItems: OrderItem[] = [];

        if (fetchedOrders.length > 0) {
          const { data: itemRows, error: itemsError } = await supabase
            .from("order_items")
            .select(
              "id, order_id, product_name, quantity, configuration, artwork_url",
            )
            .in(
              "order_id",
              fetchedOrders.map((order) => order.id),
            );

          if (itemsError) throw itemsError;

          const rawItems = (itemRows ?? []) as OrderItem[];

          // Generate temporary preview URLs for artwork in the private bucket.
          fetchedItems = await Promise.all(
            rawItems.map(async (item) => {
              const artworkPath =
                item.configuration?.artwork_file_path || item.artwork_url;

              if (!artworkPath) return item;

              const { data: signedUrlData, error: signedUrlError } =
                await supabase.storage
                  .from("artwork-files")
                  .createSignedUrl(artworkPath, 60 * 60);

              if (signedUrlError) {
                console.error("Order artwork preview error:", signedUrlError);
                return item;
              }

              return { ...item, artworkPreviewUrl: signedUrlData?.signedUrl };
            }),
          );
        }

        const ordersWithItems: CustomerOrder[] = fetchedOrders.map((order) => ({
          ...order,
          items: fetchedItems.filter((item) => item.order_id === order.id),
        }));

        // Load saved designs for the signed-in customer.
        // A design-loading failure should not hide orders or profile.
        let designsWithPreviews: SavedDesign[] = [];

        const { data: designRows, error: designsQueryError } = await supabase
          .from("saved_designs")
          .select("id, name, file_path, file_type, file_size, created_at")
          .eq("user_id", currentUser.id)
          .order("created_at", { ascending: false });

        if (designsQueryError) {
          console.error("Saved designs loading error:", designsQueryError);

          if (active) {
            setDesignError(
              "Unable to load saved designs. Check the saved_designs table and its access policies.",
            );
          }
        } else {
          const designResults = await Promise.all(
            (designRows ?? []).map(async (design) => {
              const savedDesign = design as SavedDesign;

              const { data: signedUrlData, error: signedUrlError } =
                await supabase.storage
                  .from("artwork-files")
                  .createSignedUrl(savedDesign.file_path, 60 * 60);

              if (signedUrlError) {
                console.error("Artwork preview URL error:", signedUrlError);
              }

              return {
                ...savedDesign,
                previewUrl: signedUrlData?.signedUrl,
              };
            }),
          );

          designsWithPreviews = designResults;
        }

        if (!active) return;

        setUser(currentUser);
        setProfile(profileData as CustomerProfile | null);
        setOrders(ordersWithItems);
        setSavedDesigns(designsWithPreviews);
      } catch (err) {
        console.error("Dashboard loading error:", err);

        if (active) {
          setError("Unable to load your account. Please refresh the page.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    setLoggingOut(true);
    setError("");

    try {
      const supabase = createClient();
      const { error: logoutError } = await supabase.auth.signOut();

      if (logoutError) throw logoutError;

      router.replace("/login");
      router.refresh();
    } catch (err) {
      console.error("Logout error:", err);
      setError("Unable to sign out. Please try again.");
      setLoggingOut(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] p-6">
        <div className="mx-auto max-w-7xl animate-pulse space-y-6">
          <div className="h-10 w-64 rounded-lg bg-gray-200" />
          <div className="h-48 rounded-2xl bg-gray-200" />
          <div className="grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-36 rounded-2xl bg-gray-200" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (!user) return null;

  const fullName =
    profile?.full_name ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Customer";

  const joinedDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      })
    : "—";

  const stats = [
    {
      label: "Total orders",
      value: String(orders.length),
      note: "Your order history",
      icon: Package,
    },
    {
      label: "Active proofs",
      value: String(orders.filter((order) => order.status === "proof").length),
      note: "Awaiting your review",
      icon: FileText,
    },
    {
      label: "Saved designs",
      value: String(savedDesigns.length),
      note: "Artwork ready to reuse",
      icon: Palette,
    },
  ];

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#20211f]">
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 md:px-8">
          <a href="/" className="text-xl font-black tracking-tight">
            DIGITAL
            <span className="text-orange-600">HEROES.</span>
          </a>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-gray-500 sm:inline">
              Customer workspace
            </span>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium transition hover:bg-gray-100 disabled:opacity-50"
            >
              <LogOut size={16} />
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 md:py-12">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Welcome section */}
        <section className="relative overflow-hidden rounded-3xl bg-[#20211f] p-7 text-white md:p-10">
          <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-2 -top-10 h-44 w-44 rounded-full border border-white/10" />

          <div className="relative z-10 max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-gray-200">
              <CheckCircle2 size={14} className="text-orange-400" />
              Your customer workspace
            </div>

            <p className="text-sm text-gray-400">WELCOME BACK</p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-5xl">
              Hello, {fullName}.
            </h1>

            <p className="mt-4 max-w-lg leading-7 text-gray-300">
              Your next great print starts here. Configure products, organise
              your artwork and manage your print jobs in one place.
            </p>

            <a
              href="/#calculator"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white transition hover:bg-orange-600"
            >
              Start a new order
              <ArrowRight size={18} />
            </a>
          </div>
        </section>

        {/* Dashboard statistics */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                key={stat.label}
                className="rounded-2xl border border-gray-200 bg-white p-5 transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500">{stat.label}</p>
                    <p className="mt-3 text-3xl font-bold">{stat.value}</p>
                  </div>

                  <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
                    <Icon size={22} />
                  </div>
                </div>

                <p className="mt-4 text-sm text-gray-500">{stat.note}</p>
              </article>
            );
          })}
        </section>

        {/* Quick actions */}
        <section>
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
              Your workspace
            </p>
            <h2 className="mt-2 text-2xl font-bold">
              What would you like to do?
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {quickLinks.map((item) => {
              const Icon = item.icon;

              return (
                <a
                  key={item.title}
                  href={item.href}
                  className="group rounded-2xl border border-gray-200 bg-white p-6 transition hover:border-orange-300 hover:shadow-lg"
                >
                  <div className="flex items-center justify-between">
                    <div className="rounded-xl bg-gray-100 p-3 transition group-hover:bg-orange-50 group-hover:text-orange-600">
                      <Icon size={23} />
                    </div>

                    <ArrowRight
                      size={19}
                      className="text-gray-400 transition group-hover:translate-x-1 group-hover:text-orange-600"
                    />
                  </div>

                  <h3 className="mt-6 font-bold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-gray-500">
                    {item.description}
                  </p>
                </a>
              );
            })}
          </div>
        </section>

        {/* Saved designs */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
                Your artwork
              </p>
              <h2 className="mt-2 text-2xl font-bold">Saved designs</h2>
              <p className="mt-2 text-sm text-gray-500">
                Your artwork, ready to reuse for future print jobs.
              </p>
            </div>

            <a
              href="/designer"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              <Plus size={17} />
              New design
            </a>
          </div>

          {designError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
            >
              {designError}
            </div>
          )}

          {savedDesigns.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
                <Palette size={28} />
              </div>

              <h3 className="mt-4 font-semibold">No saved designs yet</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                Save artwork in Design Studio and it will appear here.
              </p>

              <a
                href="/designer"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Open Design Studio
                <ArrowRight size={16} />
              </a>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedDesigns.map((design) => (
                <article
                  key={design.id}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="flex h-52 items-center justify-center bg-gray-100 p-4">
                    {design.previewUrl &&
                    design.file_type?.startsWith("image/") ? (
                      <img
                        src={design.previewUrl}
                        alt={design.name}
                        className="max-h-full max-w-full rounded-lg object-contain"
                      />
                    ) : (
                      <FileText size={42} className="text-gray-400" />
                    )}
                  </div>

                  <div className="p-4">
                    <h3 className="truncate font-semibold">{design.name}</h3>

                    <p className="mt-1 text-xs text-gray-500">
                      Saved{" "}
                      {new Date(design.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>

                    {design.file_size != null && (
                      <p className="mt-1 text-xs text-gray-500">
                        {(design.file_size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    )}

                    <div className="mt-4">
                      {design.previewUrl ? (
                        <a
                          href={design.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold transition hover:bg-gray-50"
                        >
                          Open artwork
                          <ArrowRight size={16} />
                        </a>
                      ) : (
                        <p className="text-xs text-amber-700">
                          Preview unavailable. Check private storage access.
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Profile and recent activity */}
        <section className="grid gap-5 lg:grid-cols-2">
          <article className="rounded-2xl border border-gray-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-gray-100 p-3">
                <UserRound size={22} />
              </div>

              <div>
                <h2 className="font-bold">Account & profile</h2>
                <p className="text-sm text-gray-500">Your account details</p>
              </div>
            </div>

            <div className="mt-6 space-y-4 text-sm">
              <div className="flex justify-between gap-4 border-b border-gray-100 pb-3">
                <span className="text-gray-500">Full name</span>
                <span className="font-medium">{fullName}</span>
              </div>

              <div className="flex justify-between gap-4 border-b border-gray-100 pb-3">
                <span className="text-gray-500">Email</span>
                <span className="break-all text-right font-medium">
                  {user.email}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Member since</span>
                <span className="font-medium">{joinedDate}</span>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2 rounded-xl bg-gray-50 p-3 text-sm">
              <ShieldCheck size={18} className="shrink-0 text-orange-600" />
              <span>
                Account role: <strong>{profile?.role || "customer"}</strong>
              </span>
            </div>
          </article>

          <article className="flex flex-col rounded-2xl border border-gray-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-gray-100 p-3">
                <Clock3 size={22} />
              </div>

              <div>
                <h2 className="font-bold">Recent activity</h2>
                <p className="text-sm text-gray-500">
                  Your latest order updates
                </p>
              </div>
            </div>

            <div className="mt-6 flex-1 space-y-3">
              {orders.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="rounded-full bg-gray-100 p-4">
                    <Package size={27} className="text-gray-500" />
                  </div>

                  <h3 className="mt-4 font-semibold">No orders yet</h3>
                  <p className="mt-2 max-w-xs text-sm leading-6 text-gray-500">
                    Your orders will appear here after you place an order.
                  </p>

                  <a
                    href="/#calculator"
                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-orange-600 hover:text-orange-700"
                  >
                    <Plus size={17} />
                    Place your first order
                  </a>
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-xl border border-gray-200 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{order.order_number}</p>
                        <p className="mt-1 text-xs text-gray-500">
                          {new Date(order.created_at).toLocaleDateString(
                            "en-IN",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            },
                          )}
                        </p>
                      </div>

                      <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-medium capitalize text-orange-700">
                        {order.status}
                      </span>
                    </div>

                    <div className="mt-3 space-y-3">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl bg-gray-50 p-3"
                        >
                          <p className="text-sm text-gray-700">
                            {item.product_name} × {item.quantity}
                          </p>

                          {item.artworkPreviewUrl ? (
                            <div className="mt-3 flex items-center gap-3">
                              <a
                                href={item.artworkPreviewUrl}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Open artwork for ${item.product_name}`}
                                className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-white"
                              >
                                {item.configuration?.artwork_file_path
                                  ?.toLowerCase()
                                  .endsWith(".pdf") ? (
                                  <FileText
                                    size={28}
                                    className="text-gray-500"
                                  />
                                ) : (
                                  <img
                                    src={item.artworkPreviewUrl}
                                    alt={
                                      item.configuration?.artwork_name ||
                                      "Order artwork"
                                    }
                                    className="h-full w-full object-contain"
                                  />
                                )}
                              </a>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-gray-700">
                                  Attached artwork
                                </p>
                                <p className="mt-1 truncate text-xs text-gray-500">
                                  {item.configuration?.artwork_name ||
                                    "Saved design"}
                                </p>
                                <a
                                  href={item.artworkPreviewUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
                                >
                                  Open full artwork <ArrowRight size={12} />
                                </a>
                              </div>
                            </div>
                          ) : item.configuration?.artwork_file_path ||
                            item.artwork_url ? (
                            <p className="mt-2 text-xs text-amber-700">
                              Artwork is attached, but its preview is
                              unavailable.
                            </p>
                          ) : (
                            <p className="mt-2 text-xs text-gray-400">
                              No artwork attached
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
                      <span className="text-sm capitalize text-gray-500">
                        Payment: {order.payment_status}
                      </span>

                      <span className="font-semibold">
                        {new Intl.NumberFormat("en-IN", {
                          style: "currency",
                          currency: order.currency || "INR",
                        }).format(Number(order.total))}
                      </span>
                    </div>

                    <a
                      href={buildReorderUrl(order.items[0])}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-600"
                    >
                      <Package size={16} />
                      Reorder
                      <ArrowRight size={15} />
                    </a>
                  </div>
                ))
              )}
            </div>
          </article>
        </section>

        <footer className="border-t border-gray-200 py-5 text-center text-xs text-gray-500">
          Digital Heroes · Customer workspace
        </footer>
      </div>
    </main>
  );
}
