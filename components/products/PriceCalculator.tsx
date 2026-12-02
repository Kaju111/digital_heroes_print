"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { calculatePrice, type ProductDivision } from "@/lib/pricing";

type DivisionRow = {
  id: string;
  name: string;
  slug: string;
};

type DbProduct = {
  id: string;
  division_id: string;
  name: string;
  slug: string;
  description: string | null;
  base_price: number | string;
  pricing_config: Record<string, unknown>;
  options: Record<string, unknown>;
  image_url: string | null;
  is_active: boolean;
};

type ProductOption = DbProduct & {
  divisionName: string;
  divisionSlug: string;
};

type SavedArtwork = {
  id: string;
  name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
};

const DEFAULT_MATERIALS = [
  "standard",
  "premium",
  "waterproof",
  "acrylic",
  "wood",
];

function toProductDivision(slug: string): ProductDivision {
  const mapping: Record<string, ProductDivision> = {
    "labels-stickers": "labels-stickers",
    "race-event-numbers": "race-event-numbers",
    "mtb-boards": "mtb-boards",
    "custom-stamps": "stamps",
    stamps: "stamps",
    trophies: "trophies",
    "laser-cut-work": "laser-cut-work",
  };

  return mapping[slug] ?? "labels-stickers";
}

function getMaterials(product?: ProductOption): string[] {
  const value = product?.options?.materials;

  if (Array.isArray(value)) {
    const materials = value.filter(
      (item): item is string =>
        typeof item === "string" && item.trim().length > 0,
    );

    if (materials.length > 0) return materials;
  }

  return DEFAULT_MATERIALS;
}

function money(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function PriceCalculator() {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [savedArtworks, setSavedArtworks] = useState<SavedArtwork[]>([]);
  const [selectedArtworkId, setSelectedArtworkId] = useState("");
  const [artworkLoading, setArtworkLoading] = useState(false);
  const [width, setWidth] = useState(10);
  const [height, setHeight] = useState(10);
  const [quantity, setQuantity] = useState(100);
  const [material, setMaterial] = useState("standard");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderMessage, setOrderMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!orderMessage) return;

    const timeoutId = window.setTimeout(() => {
      setOrderMessage(null);
    }, 3000);

    return () => window.clearTimeout(timeoutId);
  }, [orderMessage]);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      setLoading(true);
      setError("");

      try {
        const supabase = createClient();

        const [productsResult, divisionsResult] = await Promise.all([
          supabase
            .from("products")
            .select(
              "id, division_id, name, slug, description, base_price, pricing_config, options, image_url, is_active",
            )
            .eq("is_active", true)
            .order("name"),
          supabase.from("product_divisions").select("id, name, slug"),
        ]);

        if (productsResult.error) throw productsResult.error;
        if (divisionsResult.error) throw divisionsResult.error;

        const divisions = (divisionsResult.data ?? []) as DivisionRow[];
        const productRows = (productsResult.data ?? []) as DbProduct[];

        const divisionMap = new Map(
          divisions.map((division) => [division.id, division]),
        );

        const mappedProducts: ProductOption[] = productRows
          .map((product) => {
            const division = divisionMap.get(product.division_id);

            return {
              ...product,
              divisionName: division?.name ?? "Other",
              divisionSlug: division?.slug ?? "",
            };
          })
          .filter((product) => product.divisionSlug !== "");

        if (cancelled) return;

        setProducts(mappedProducts);

        if (mappedProducts.length > 0) {
          setSelectedProductId(mappedProducts[0].id);
        } else {
          setError(
            "No active products found. Please add active products in Supabase.",
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load products from Supabase.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load the current customer's saved designs from Supabase.
  useEffect(() => {
    let cancelled = false;

    async function loadSavedArtworks() {
      setArtworkLoading(true);

      try {
        const supabase = createClient();
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          if (!cancelled) setSavedArtworks([]);
          return;
        }

        const { data, error } = await supabase
          .from("saved_designs")
          .select("id, name, file_path, file_type, file_size, created_at")
          .eq("user_id", authData.user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;
        if (!cancelled) setSavedArtworks((data ?? []) as SavedArtwork[]);
      } catch (err) {
        console.error("Unable to load saved artworks:", err);
        if (!cancelled) setSavedArtworks([]);
      } finally {
        if (!cancelled) setArtworkLoading(false);
      }
    }

    void loadSavedArtworks();
    return () => {
      cancelled = true;
    };
  }, []);

  // Restore a previous order's configuration when the customer clicks Reorder.
  useEffect(() => {
    if (products.length === 0) return;

    const params = new URLSearchParams(window.location.search);
    const productSlug = params.get("product");

    // Keep the normal homepage defaults for regular visits.
    if (!productSlug) return;

    const product = products.find((item) => item.slug === productSlug);

    if (product) {
      setSelectedProductId(product.id);
    }

    const widthParam = Number(params.get("width"));
    const heightParam = Number(params.get("height"));
    const quantityParam = Number(params.get("quantity"));
    const materialParam = params.get("material");

    if (Number.isFinite(widthParam) && widthParam >= 1 && widthParam <= 200) {
      setWidth(widthParam);
    }

    if (
      Number.isFinite(heightParam) &&
      heightParam >= 1 &&
      heightParam <= 200
    ) {
      setHeight(heightParam);
    }

    if (
      Number.isInteger(quantityParam) &&
      quantityParam >= 1 &&
      quantityParam <= 100000
    ) {
      setQuantity(quantityParam);
    }

    if (materialParam) {
      setMaterial(materialParam);
    }
  }, [products]);

  const selectedProduct = products.find(
    (product) => product.id === selectedProductId,
  );

  const materials = useMemo(
    () => getMaterials(selectedProduct),
    [selectedProduct],
  );

  useEffect(() => {
    if (materials.length > 0 && !materials.includes(material)) {
      setMaterial(materials[0]);
    }
  }, [materials, material]);

  const price = useMemo(() => {
    const basePrice = Number(selectedProduct?.base_price);
    const configuredTax = Number(
      selectedProduct?.pricing_config?.tax_rate ?? 0.18,
    );

    return calculatePrice({
      division: toProductDivision(selectedProduct?.divisionSlug ?? ""),
      width,
      height,
      quantity,
      material,
      basePrice: Number.isFinite(basePrice) ? basePrice : 0,
      taxRate:
        Number.isFinite(configuredTax) &&
        configuredTax >= 0 &&
        configuredTax <= 1
          ? configuredTax
          : 0.18,
    });
  }, [selectedProduct, width, height, quantity, material]);

  const validDimensions =
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width >= 1 &&
    width <= 200 &&
    height >= 1 &&
    height <= 200;

  const validQuantity =
    Number.isInteger(quantity) && quantity >= 1 && quantity <= 100000;

  async function handlePlaceOrder() {
    if (!selectedProduct || !validDimensions || !validQuantity) {
      setOrderMessage({
        type: "error",
        text: "Please select a product and enter valid dimensions and quantity.",
      });
      return;
    }

    if (price.total <= 0) {
      setOrderMessage({
        type: "error",
        text: "The order total must be greater than zero.",
      });
      return;
    }

    setSubmitting(true);
    setOrderMessage(null);

    try {
      const supabase = createClient();
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        setOrderMessage({
          type: "error",
          text: "Please log in before placing an order.",
        });
        return;
      }

      const selectedArtwork = savedArtworks.find(
        (artwork) => artwork.id === selectedArtworkId,
      );

      if (selectedArtworkId && !selectedArtwork) {
        throw new Error(
          "The selected artwork could not be found. Please refresh and try again.",
        );
      }

      const now = new Date().toISOString();
      const orderId = crypto.randomUUID();
      const orderNumber = `DH-${Date.now()}`;

      // Store the discount in the configuration because
      // the current order schema has no separate discount column.
      const netSubtotal = Number((price.subtotal - price.discount).toFixed(2));

      const { error: orderError } = await supabase.from("orders").insert({
        id: orderId,
        user_id: authData.user.id,
        order_number: orderNumber,
        status: "quote",
        subtotal: netSubtotal,
        tax: price.tax,
        total: price.total,
        currency: "INR",
        payment_status: "pending",
        notes: "Created through the product price calculator.",
        created_at: now,
        updated_at: now,
      });
      if (orderError) throw orderError;

      const { error: itemError } = await supabase.from("order_items").insert({
        id: crypto.randomUUID(),
        order_id: orderId,
        product_id: selectedProduct.id,
        product_name: selectedProduct.name,
        quantity,
        configuration: {
          division: selectedProduct.divisionSlug,
          product_slug: selectedProduct.slug,
          width_cm: width,
          height_cm: height,
          material,
          base_price: Number(selectedProduct.base_price),
          unit_price: price.unitPrice,
          subtotal_before_discount: price.subtotal,
          discount: price.discount,
          tax_rate: Number(selectedProduct.pricing_config?.tax_rate ?? 0.18),
          tax: price.tax,
          total: price.total,
          artwork_id: selectedArtwork?.id ?? null,
          artwork_name: selectedArtwork?.name ?? null,
          artwork_file_path: selectedArtwork?.file_path ?? null,
        },
        unit_price: price.unitPrice,
        line_total: netSubtotal,
        artwork_url: selectedArtwork?.file_path ?? null,
        created_at: now,
      });

      if (itemError) {
        throw new Error(
          `Order ${orderNumber} was created, but its item could not be saved. Please contact support before retrying. Details: ${itemError.message}`,
        );
      }

      setOrderMessage({
        type: "success",
        text: `Order ${orderNumber} created successfully! Payment is pending.`,
      });
    } catch (error) {
      setOrderMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Unable to place your order. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="calculator"
      className="grid gap-8 rounded-3xl border border-white/10
      bg-[#171816] p-5 text-white sm:p-8 lg:grid-cols-[1.2fr_0.8fr]"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-300">
          Instant price calculator
        </p>

        <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Make it yours.
        </h2>

        <p className="mt-3 max-w-lg text-sm leading-6 text-white/60">
          Configure your print job and see an instant estimate. Dimensions and
          quantity update the price automatically.
        </p>

        {loading && (
          <p className="mt-5 text-sm text-white/60" role="status">
            Loading products...
          </p>
        )}

        {error && (
          <div
            className="mt-5 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200"
            role="alert"
          >
            {error}
          </div>
        )}

        {!loading && products.length > 0 && (
          <div className="mt-7 grid gap-5 sm:grid-cols-2">
            <label className="text-sm text-white/70">
              Product
              <select
                value={selectedProductId}
                onChange={(event) => setSelectedProductId(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10
                bg-[#222420] px-3 py-3 text-white outline-none
                focus:border-emerald-400"
              >
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.divisionName} — {product.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm text-white/70">
              Material
              <select
                value={material}
                onChange={(event) => setMaterial(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10
                bg-[#222420] px-3 py-3 text-white outline-none
                focus:border-emerald-400"
              >
                {materials.map((item) => (
                  <option key={item} value={item}>
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm text-white/70">
              Width (cm)
              <input
                type="number"
                min={1}
                max={200}
                value={width}
                onChange={(event) => setWidth(Number(event.target.value))}
                className="mt-2 w-full rounded-xl border border-white/10
                bg-[#222420] px-3 py-3 text-white outline-none
                focus:border-emerald-400"
              />
            </label>

            <label className="text-sm text-white/70">
              Height (cm)
              <input
                type="number"
                min={1}
                max={200}
                value={height}
                onChange={(event) => setHeight(Number(event.target.value))}
                className="mt-2 w-full rounded-xl border border-white/10
                bg-[#222420] px-3 py-3 text-white outline-none
                focus:border-emerald-400"
              />
            </label>

            <label className="text-sm text-white/70 sm:col-span-2">
              Quantity
              <input
                type="number"
                min={1}
                max={100000}
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
                className="mt-2 w-full rounded-xl border border-white/10
                bg-[#222420] px-3 py-3 text-white outline-none
                focus:border-emerald-400"
              />
              <span className="mt-2 block text-xs text-white/40">
                Volume discounts apply from 50 units in this demo.
              </span>
            </label>

            <div className="sm:col-span-2">
              <label htmlFor="saved-artwork" className="text-sm text-white/70">
                Attach Saved Artwork (Optional)
              </label>
              <select
                id="saved-artwork"
                value={selectedArtworkId}
                onChange={(event) => setSelectedArtworkId(event.target.value)}
                disabled={artworkLoading}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#222420] px-3 py-3 text-white outline-none focus:border-emerald-400 disabled:opacity-50"
              >
                <option value="">
                  {artworkLoading
                    ? "Loading saved designs..."
                    : "Place order without artwork"}
                </option>
                {savedArtworks.map((artwork) => (
                  <option key={artwork.id} value={artwork.id}>
                    {artwork.name}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-white/40">
                Choose a design previously saved on your Designer page.
              </p>
              {!artworkLoading && savedArtworks.length === 0 && (
                <p className="mt-2 text-xs text-amber-200">
                  No saved designs found. You can save a design from the
                  Designer page first.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div
        className="flex flex-col justify-between rounded-2xl
        border border-white/10 bg-[#20221e] p-5 sm:p-7"
      >
        <div>
          <p className="text-sm text-white/50">Estimated total · INR</p>

          <p className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            {money(price.total)}
          </p>

          <p className="mt-3 text-sm text-white/50">
            {validQuantity ? `${quantity} units` : "Enter a valid quantity"}
            {" · "}
            {money(price.unitPrice)} / unit
          </p>

          {selectedProduct && (
            <p className="mt-2 text-xs text-white/40">
              {selectedProduct.name} · Base price{" "}
              {money(Number(selectedProduct.base_price))}
            </p>
          )}
        </div>

        <div className="my-7 space-y-3 border-y border-white/10 py-5 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-white/60">Subtotal</span>
            <span>{money(price.subtotal)}</span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-white/60">Discount</span>
            <span className="text-emerald-300">-{money(price.discount)}</span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-white/60">Tax</span>
            <span>{money(price.tax)}</span>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={handlePlaceOrder}
            disabled={
              submitting ||
              loading ||
              !selectedProduct ||
              !validDimensions ||
              !validQuantity
            }
            className="w-full rounded-xl bg-emerald-400 px-5 py-3 font-semibold text-black transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? "Placing order..."
              : `Place Order · ${money(price.total)}`}
          </button>

          {orderMessage && (
            <div
              role={orderMessage.type === "error" ? "alert" : "status"}
              aria-live="polite"
              className={`fixed right-5 top-5 z-[100] flex max-w-sm items-start gap-3 rounded-xl border p-4 shadow-2xl ${
                orderMessage.type === "success"
                  ? "border-emerald-400/30 bg-[#171816] text-emerald-300"
                  : "border-red-400/30 bg-[#171816] text-red-300"
              }`}
            >
              <span className="text-lg">
                {orderMessage.type === "success" ? "✓" : "!"}
              </span>

              <p className="text-sm leading-5">{orderMessage.text}</p>

              <button
                type="button"
                onClick={() => setOrderMessage(null)}
                aria-label="Close notification"
                className="ml-2 text-white/50 transition hover:text-white"
              >
                ×
              </button>
            </div>
          )}
        </div>

        {!validDimensions || !validQuantity ? (
          <p className="text-xs text-amber-200" role="alert">
            Enter dimensions between 1 and 200 cm and quantity between 1 and
            100,000.
          </p>
        ) : (
          <p className="text-xs leading-5 text-white/40">
            Sample estimate for assignment testing only. Final prices depend on
            confirmed product specifications and production costs.
          </p>
        )}
      </div>
    </section>
  );
}
