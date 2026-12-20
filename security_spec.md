# Kavya Enterprises B2B Wholesale — Security Specification

## 1. Data Invariants
1. **Strict RBAC Separation**: Only verified administrators (`raveer.cyber@gmail.com` or an active document in `/adminUsers/{uid}`) can create, edit, or delete products, categories, inventory, stock movements, coupons, testimonials, homepage content, website settings, or other admin users.
2. **Privilege Escalation Prevention**: Users creating or updating their own `/users/{uid}` document cannot set or modify `role`, `wholesaleStatus` (beyond `none` or `pending` on initial creation/application), `accountStatus`, or `customerGroup`.
3. **PII Isolation**: User profiles (`/users/{uid}`), enquiries (`/enquiries/{id}`), orders (`/orders/{id}`), and wishlists (`/wishlists/{id}`) are strictly private to the document owner (`userId == request.auth.uid`) or an administrator. Public list queries without owner/admin scoping are blocked.
4. **Order Integrity**: Customers may only create orders in `New Request` status with `stockDeducted == false` and cannot modify order status, confirmed total, or tracking details afterward.
5. **Immutable Audit Trail**: `/stockMovements/{movementId}` entries can only be created by admins and can never be updated or deleted.
6. **Path & Payload Bounds**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars); all strings and arrays have explicit size bounds; timestamps (`createdAt`, `updatedAt`) match `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Admin Escalation**: Customer sends `{ uid: callerUid, role: "wholesale", wholesaleStatus: "approved", accountStatus: "active" }` to `/users/{callerUid}`. -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on User**: Customer updates `/users/{callerUid}` adding `{ isAdmin: true }`. -> `PERMISSION_DENIED`.
3. **Unauthenticated Product Creation**: Anonymous caller attempts `setDoc(/products/fake-sku, ...)`. -> `PERMISSION_DENIED`.
4. **Customer Product Price Tampering**: Signed-in non-admin attempts `updateDoc(/products/sku1, { wholesalePrice: 1 })`. -> `PERMISSION_DENIED`.
5. **Customer Self-Confirming Order**: Customer creates `/orders/ord1` with `status: "Confirmed"` and `stockDeducted: true`. -> `PERMISSION_DENIED`.
6. **Order Status Jump by Customer**: Customer updates own `/orders/ord1` changing `status` to `"Dispatched"`. -> `PERMISSION_DENIED`.
7. **Cross-Tenant PII Read**: Customer A tries `getDoc(/users/customerB)` or `getDocs(/orders)` without `where('userId', '==', uid)`. -> `PERMISSION_DENIED`.
8. **Unverified Email Spoofing**: Unverified account (`email_verified: false`) with spoofed admin email tries to write `/products/p1`. -> `PERMISSION_DENIED`.
9. **ID Poisoning Attack**: Attacker attempts `setDoc(/enquiries/../../../../evil, ...)`. -> `PERMISSION_DENIED`.
10. **Payload Exhaustion (Denial of Wallet)**: Attacker submits `/enquiries/e1` with a 50,000-char `message`. -> `PERMISSION_DENIED`.
11. **Fake Testimonial Publishing**: Non-admin attempts to create `/testimonials/t1` with `isApproved: true`. -> `PERMISSION_DENIED`.
12. **Stock Ledger Tampering**: Anyone attempts `deleteDoc(/stockMovements/m1)` or `updateDoc(/stockMovements/m1, ...)`. -> `PERMISSION_DENIED`.
