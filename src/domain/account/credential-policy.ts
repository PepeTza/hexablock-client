/** Field of the account form a credential rule applies to. */
export type CredentialField = 'username' | 'password';

/** Rule a credential broke, named like the API's `details[].issue` values. */
export type CredentialRule = 'length' | 'characters' | 'byteLength';

/** One broken rule: which field and which rule. Never carries the value. */
export interface CredentialIssue {
  readonly field: CredentialField;
  readonly rule: CredentialRule;
}

/**
 * Format rules for usernames and passwords, kept as data so the team can
 * change a limit without touching the checks (design for change,
 * `CONTRIBUTING.md` §4). The API checks the same rules again; this copy lets
 * the client reject a bad form before sending it (CU-10 step 1).
 */
export interface CredentialPolicy {
  readonly username: {
    readonly minLength: number;
    readonly maxLength: number;
    readonly allowed: RegExp;
  };
  readonly password: {
    readonly minLength: number;
    readonly maxLength: number;
    readonly maxBytes: number;
  };
}

/**
 * Rules of the API contract (`POST /auth/register`, decision 21): usernames of
 * 3–20 ASCII letters, digits and `_`; passwords of 8–72 characters and at most
 * 72 bytes in UTF-8, because bcrypt ignores everything after the first 72
 * bytes.
 */
export const DEFAULT_CREDENTIAL_POLICY: CredentialPolicy = Object.freeze({
  username: Object.freeze({
    minLength: 3,
    maxLength: 20,
    allowed: /^[A-Za-z0-9_]*$/,
  }),
  password: Object.freeze({ minLength: 8, maxLength: 72, maxBytes: 72 }),
});

/**
 * Bytes a string takes in UTF-8: 1 to 4 per code point, by the ranges of
 * RFC 3629 §3 (https://www.rfc-editor.org/rfc/rfc3629#section-3). Counted by
 * hand so the domain needs no platform API such as `TextEncoder`.
 */
function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (codePoint < 0x80) bytes += 1;
    else if (codePoint < 0x800) bytes += 2;
    else if (codePoint < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

function outside(length: number, min: number, max: number): boolean {
  return length < min || length > max;
}

/**
 * Checks a username and a password against the policy and returns every
 * broken rule, or an empty list when both are valid. Lengths count characters
 * (code points), not UTF-16 units.
 */
export function checkCredentials(
  username: string,
  password: string,
  policy: CredentialPolicy = DEFAULT_CREDENTIAL_POLICY,
): readonly CredentialIssue[] {
  const issues: CredentialIssue[] = [];
  const { username: names, password: secrets } = policy;
  if (outside([...username].length, names.minLength, names.maxLength))
    issues.push({ field: 'username', rule: 'length' });
  if (!names.allowed.test(username))
    issues.push({ field: 'username', rule: 'characters' });
  if (outside([...password].length, secrets.minLength, secrets.maxLength))
    issues.push({ field: 'password', rule: 'length' });
  else if (utf8ByteLength(password) > secrets.maxBytes)
    issues.push({ field: 'password', rule: 'byteLength' });
  return issues;
}
