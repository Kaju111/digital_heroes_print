export type ProductDivision =
  | "labels-stickers"
  | "race-event-numbers"
  | "mtb-boards"
  | "stamps"
  | "trophies"
  | "laser-cut-work";

export type PricingInput = {
  division: ProductDivision;
  width: number;
  height: number;
  quantity: number;
  material: string;
  basePrice?: number;
  taxRate?: number;
};

export type PriceBreakdown = {
  unitPrice: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
};

const BASE_PRICES: Record<ProductDivision, number> = {
  "labels-stickers": 2.5,
  "race-event-numbers": 8,
  "mtb-boards": 180,
  stamps: 250,
  trophies: 350,
  "laser-cut-work": 120,
};

const MATERIAL_MULTIPLIERS: Record<string, number> = {
  standard: 1,
  premium: 1.35,
  waterproof: 1.5,
  acrylic: 1.8,
  wood: 1.4,
};

const MAX_DIMENSION = 200;
const MAX_QUANTITY = 100_000;
const DEFAULT_TAX_RATE = 0.18;

function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function emptyPrice(): PriceBreakdown {
  return {
    unitPrice: 0,
    subtotal: 0,
    discount: 0,
    tax: 0,
    total: 0,
  };
}

export function calculatePrice(input: PricingInput): PriceBreakdown {
  const {
    division,
    width,
    height,
    quantity,
    material,
    basePrice: suppliedBasePrice,
    taxRate: suppliedTaxRate,
  } = input;

  if (!(division in BASE_PRICES)) {
    return emptyPrice();
  }

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isInteger(quantity) ||
    width < 1 ||
    width > MAX_DIMENSION ||
    height < 1 ||
    height > MAX_DIMENSION ||
    quantity < 1 ||
    quantity > MAX_QUANTITY
  ) {
    return emptyPrice();
  }

  const basePrice = suppliedBasePrice ?? BASE_PRICES[division];
  const taxRate = suppliedTaxRate ?? DEFAULT_TAX_RATE;

  if (
    !Number.isFinite(basePrice) ||
    basePrice < 0 ||
    !Number.isFinite(taxRate) ||
    taxRate < 0 ||
    taxRate > 1
  ) {
    return emptyPrice();
  }

  const multiplier = MATERIAL_MULTIPLIERS[material] ?? 1;

  // Demo pricing formula: base price adjusted by area and material.
  const areaFactor = Math.max(0.5, (width * height) / 100);

  const unitPrice = roundMoney(basePrice * areaFactor * multiplier);
  const subtotal = roundMoney(unitPrice * quantity);

  const discountRate =
    quantity >= 500 ? 0.2 : quantity >= 100 ? 0.1 : quantity >= 50 ? 0.05 : 0;

  const discount = roundMoney(subtotal * discountRate);
  const taxableAmount = roundMoney(subtotal - discount);
  const tax = roundMoney(taxableAmount * taxRate);
  const total = roundMoney(taxableAmount + tax);

  return {
    unitPrice,
    subtotal,
    discount,
    tax,
    total,
  };
}
