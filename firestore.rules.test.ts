/**
 * Security Rules Verification Specification for Kavya Enterprises B2B Wholesale.
 * Run against Firebase Emulator Suite (`@firebase/rules-unit-testing`) when emulator is active.
 */

export const DIRTY_DOZEN_SECURITY_CASES = [
  {
    id: 'DD-01',
    name: 'Self-approved wholesale escalation on user profile create',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Shadow field injection (isAdmin: true) on user update',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Unauthenticated write to products catalog',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Customer tampering with wholesalePrice on products',
    collection: 'products',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Customer creating pre-confirmed order',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Customer updating order status to Dispatched',
    collection: 'orders',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Cross-customer PII read on /users/{otherUid}',
    collection: 'users',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Unverified email spoofing admin email',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Malformed document ID poisoning',
    collection: 'enquiries',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Oversized message payload exceeding 2000 chars on enquiry',
    collection: 'enquiries',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Non-admin publishing approved testimonial',
    collection: 'testimonials',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Modifying or deleting immutable stockMovements audit entry',
    collection: 'stockMovements',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
  },
];
