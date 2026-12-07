// Verification matrix for the Dirty Dozen security payloads against firestore.rules.
// Intended for @firebase/rules-unit-testing in environments with Firebase Emulator Suite.

export interface DirtyDozenCase {
  id: string;
  description: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Unauthenticated read on user profile',
    collectionPath: 'users/user_a',
    operation: 'get',
    authUid: null,
    emailVerified: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Cross-user read on private PII contact record',
    collectionPath: 'users/user_a/private/contact',
    operation: 'get',
    authUid: 'user_b',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Identity spoofing: uid field does not match auth.uid',
    collectionPath: 'users/user_b/practiceSessions/sess_1',
    operation: 'create',
    authUid: 'user_b',
    emailVerified: true,
    payload: { uid: 'user_a', mode: 'sight_reading' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Shadow field injection (isAdmin) on user profile create',
    collectionPath: 'users/user_a',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: true,
    payload: { uid: 'user_a', displayName: 'Tara', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Unverified email write rejected',
    collectionPath: 'users/user_a',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: false,
    payload: { uid: 'user_a', displayName: 'Tara' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Path variable ID poisoning (>128 chars)',
    collectionPath: `users/user_a/lessonProgress/${'x'.repeat(140)}`,
    operation: 'create',
    authUid: 'user_a',
    emailVerified: true,
    payload: { uid: 'user_a', lessonId: 'l1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Unbounded weakNotes array (>12 items)',
    collectionPath: 'users/user_a/practiceSessions/sess_2',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: true,
    payload: { uid: 'user_a', weakNotes: Array.from({ length: 15 }, (_, i) => `C${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Type-poisoned array first element in weakNotes',
    collectionPath: 'users/user_a/practiceSessions/sess_3',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: true,
    payload: { uid: 'user_a', weakNotes: [999] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Client-forged timestamp (not equal to request.time)',
    collectionPath: 'users/user_a/quizAttempts/quiz_1',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: true,
    payload: { uid: 'user_a', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Immutable quiz attempt update rejected',
    collectionPath: 'users/user_a/quizAttempts/quiz_1',
    operation: 'update',
    authUid: 'user_a',
    emailVerified: true,
    payload: { scorePercent: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Oversized displayName (>80 chars) on UserProfile',
    collectionPath: 'users/user_a',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: true,
    payload: { uid: 'user_a', displayName: 'x'.repeat(120) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Terminal state regression on completed LessonProgress',
    collectionPath: 'users/user_a/lessonProgress/l_1',
    operation: 'update',
    authUid: 'user_a',
    emailVerified: true,
    payload: { status: 'in_progress' },
    expected: 'PERMISSION_DENIED',
  },
];
