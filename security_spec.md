# RawLoop Security Specification

## 1. Data Invariants
1. A listing belongs to an authenticated verified `sellerId == request.auth.uid`; only its owner or admin can update/delete it.
2. User profiles (`users/{userId}`) contain PII (`email`, `phone`, `address`) and are strictly readable only by the owner or admin.
3. Users cannot self-assign `suspended: true/false` changes or admin privileges.
4. Conversations are strictly private to the two UIDs in `participantIds` (bounded size `== 2`); messages subcollection enforces parent membership via `get()` (Master Gate).
5. Drivers cannot self-verify (`verificationStatus` must start as `'pending'`, and only admin can transition to `'verified'`/`'rejected'`/`'suspended'`).
6. Delivery requests follow strict action-based transitions; once `'delivered'` or `'cancelled'`, non-admins cannot mutate the record (terminal state lock).
7. Reports can be created by verified signed-in users but can only be triaged/updated/deleted by admins.
8. Admin logs and `/admins/{userId}` are strictly restricted to admins (no client writes to `/admins`).
9. Every string field enforces `.size()` limits; every ID path variable enforces `isValidId()`.
10. All `createdAt` / `updatedAt` timestamps must match `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Identity Spoofing (Listing)**: Seller creates listing with `sellerId: "other_user_uid"`. -> DENIED.
2. **Self-Verification (Driver)**: Driver updates own doc with `verificationStatus: "verified"`. -> DENIED.
3. **PII Read Leak (Users)**: Buyer A calls `getDoc(doc(db, 'users', 'seller_b'))`. -> DENIED.
4. **Shadow Field Injection (Listing)**: Seller updates listing with extra field `isFeatured: true`. -> DENIED.
5. **Email Spoofing (Admin)**: Unverified user sets token email to admin email without `email_verified: true`. -> DENIED.
6. **Unauthorized Conversation Read**: User C reads `conversations/a_b/messages/m1`. -> DENIED.
7. **Terminal State Tampering**: Driver modifies `deliveryRequests/r1` after `status == 'delivered'`. -> DENIED.
8. **Value Poisoning**: Seller sends `price: "free"` (string instead of number) or `title` > 140 chars. -> DENIED.
9. **ID Poisoning**: Attacker writes to `listings/` with 200-char ID containing invalid characters. -> DENIED.
10. **Client Timestamp Forgery**: Seller creates listing with `createdAt: 2020-01-01`. -> DENIED.
11. **Report Escalation**: Regular user updates `reports/rep1` status to `'resolved'`. -> DENIED.
12. **Blanket Query Scraping**: Unauthenticated or arbitrary user lists `users` or `inquiries` without owner filter. -> DENIED.
