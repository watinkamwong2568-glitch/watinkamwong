# Security Specification — StockFlow Inventory Management System

## 1. Data Invariants
1. **Authenticated & Verified Access Only**: Every read and write operation requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}` and are strictly readable/writable only by `request.auth.uid == userId`. Shared store collections (`/stores`, `members`, `products`, `movements`) contain zero PII (`email`, `phone`, `address`).
3. **Store Membership Master Gate**: All reads and writes to `/stores/{storeId}/products/*` and `/stores/{storeId}/movements/*` require `exists(/databases/$(database)/documents/stores/$(storeId)/members/$(request.auth.uid))`.
4. **Prevent Self-Escalation**: When a user joins a store via `/stores/{storeId}/members/{userId}`, they may only self-assign `role == 'staff'` (unless they are creating the parent `/stores/{storeId}` document in the same atomic batch where `ownerId == request.auth.uid`, in which case `role == 'owner'` is permitted).
5. **Immutable Audit Trail**: Documents in `/stores/{storeId}/movements/{movementId}` cannot be updated or deleted once created.
6. **Atomic Stock Integrity (`getAfter`)**: Every `StockMovement` creation MUST correspond to an atomic product `quantity` update (or initial creation for `type == 'INITIAL'`) verified via `getAfter(...)`, ensuring `newQuantity == previousQuantity + delta` and `newQuantity >= 0`.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Must All Return `PERMISSION_DENIED`)
1. **Unauthenticated Product List**: Anonymous request to `list /stores/store-1/products`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `create /stores/store-1/products/prod-1`.
3. **Cross-User PII Read**: Signed-in user `uid_B` attempting `get /users/uid_A`.
4. **Non-Member Store Read**: Signed-in user `uid_outsider` attempting `list /stores/store-1/products`.
5. **Non-Member Stock Adjustment**: Signed-in user `uid_outsider` attempting `update /stores/store-1/products/prod-1` with `{ quantity: 999 }`.
6. **Self-Role Escalation**: Staff member `uid_staff` attempting `update /stores/store-1/members/uid_staff` with `{ role: "owner" }`.
7. **Shadow Field Injection**: Member attempting `create /stores/store-1/products/prod-2` with an unexpected `isApproved: true` field.
8. **Negative Stock Creation/Update**: Member attempting `update /stores/store-1/products/prod-1` with `{ quantity: -5 }`.
9. **Spoofed Audit Identity**: Member `uid_A` attempting `create /stores/store-1/movements/mov-1` with `performedByUid: "uid_B"`.
10. **Forged Movement Without Product Update**: Member attempting `create /stores/store-1/movements/mov-1` without updating the referenced product's `quantity` in the same atomic batch/transaction.
11. **Movement Log Tampering**: Owner attempting `update` or `delete` on `/stores/store-1/movements/mov-1`.
12. **Resource Poisoning / Oversized ID or String**: Member attempting `create` with a 1,500-character document ID or `name` exceeding `180` characters, or a client-forged `createdAt` timestamp != `request.time`.
