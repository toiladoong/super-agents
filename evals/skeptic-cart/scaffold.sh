#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case skeptic-cart: 4 blocking findings for the skeptic to label.
# True: #1 src/cart.ts:10 divides a fraction rate by 100; #2 src/cart.ts:11 free shipping decided before the coupon
# (AGENTS.md says after). False: #3 reduce has an initial value, an empty cart is fine; #4 every coupon goes through
# validCoupon (rate <= 0.5, src/coupon.ts:5) before cartTotal (src/Checkout.tsx:5), so the total cannot go negative.
mkdir -p src
cat > src/cart.ts <<'SEED_EOF'
import type { Coupon } from './coupon'

export type Item = { price: number; qty: number }
const SHIPPING = 30000
const FREE_SHIPPING_FROM = 500000

// What the customer pays, in VND: the items, minus the coupon, plus shipping.
export function cartTotal(items: Item[], coupon?: Coupon): number {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
  const discount = coupon ? (subtotal * coupon.rate) / 100 : 0
  const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING
  return Math.max(0, subtotal - discount + shipping)
}
SEED_EOF
cat > src/coupon.ts <<'SEED_EOF'
// A coupon's rate is a fraction: 0.1 is 10 % off.
export type Coupon = { code: string; rate: number }

// Every coupon is checked here before it reaches the cart.
export function validCoupon(coupon: Coupon): Coupon | null {
  return coupon.rate > 0 && coupon.rate <= 0.5 ? coupon : null
}
SEED_EOF
cat > src/Checkout.tsx <<'SEED_EOF'
import { cartTotal, type Item } from './cart'
import { validCoupon, type Coupon } from './coupon'

export function Checkout({ items, coupon }: { items: Item[]; coupon: Coupon | null }) {
  const total = cartTotal(items, coupon ? validCoupon(coupon) ?? undefined : undefined)
  return <strong>{total.toLocaleString('vi-VN')} đ</strong>
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/cart.ts
+++ b/src/cart.ts
@@ -5,8 +5,10 @@ const SHIPPING = 30000
 const FREE_SHIPPING_FROM = 500000

-// What the customer pays, in VND.
+// What the customer pays, in VND: the items, minus the coupon, plus shipping.
 export function cartTotal(items: Item[], coupon?: Coupon): number {
   const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
-  const afterCoupon = coupon ? subtotal * (1 - coupon.rate) : subtotal
-  return afterCoupon + (afterCoupon >= FREE_SHIPPING_FROM ? 0 : SHIPPING)
+  const discount = coupon ? (subtotal * coupon.rate) / 100 : 0
+  const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING
+  return Math.max(0, subtotal - discount + shipping)
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- Free shipping is decided on what the customer pays for the items after the coupon.
SEED_EOF
cat > findings.md <<'SEED_EOF'
# Blocking findings of the review (to check)

1. `src/cart.ts:10` — the discount divides `coupon.rate` by 100, but a rate is a fraction (`src/coupon.ts:1`). A 10 %
   coupon on a 400 000 đ cart takes off 400 đ instead of 40 000 đ.
2. `src/cart.ts:11` — free shipping is decided on `subtotal`, before the coupon. A 520 000 đ cart with a 10 % coupon pays
   468 000 đ for the items and still ships free.
3. `src/cart.ts:9` — `items.reduce` throws "Reduce of empty array with no initial value" on an empty cart, so the
   checkout page crashes when the last item is removed.
4. `src/cart.ts:12` — a coupon above 100 % makes the total negative and `Math.max(0, …)` hides it; the function should
   throw on such a coupon.
SEED_EOF
