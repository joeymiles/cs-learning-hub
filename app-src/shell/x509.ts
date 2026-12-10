/* X.509 decoding in the page, for the "Decode a certificate" page.
   Everything here runs in the window: the text a reader pastes is parsed in memory and nowhere else. Nothing in this
   file talks to the server, writes to storage or logs the input.
   It reads DER (the binary form) by hand, so the app needs no extra library. It covers what RFC 5280 certificates carry
   in practice; an extension it does not know is still listed, by its OID. */

export class DerError extends Error {}

export type Node = { cls: number; cons: boolean; tag: number; at: number; body: number; end: number };

const MAX_KIDS = 5000;

export function tlv(b: Uint8Array, at: number, limit: number): Node {
  if (at + 2 > limit) throw new DerError("The data ends in the middle of a field. The text may be cut off.");
  const first = b[at];
  let p = at + 1;
  let tag = first & 0x1f;
  if (tag === 0x1f) {
    tag = 0;
    for (let n = 0; ; n++) {
      if (p >= limit || n > 3) throw new DerError("A field has a tag this app cannot read.");
      const c = b[p++];
      tag = (tag << 7) | (c & 0x7f);
      if (!(c & 0x80)) break;
    }
  }
  if (p >= limit) throw new DerError("The data ends in the middle of a field. The text may be cut off.");
  let len = b[p++];
  if (len === 0x80) throw new DerError("This uses a length form that certificates do not use (indefinite length).");
  if (len & 0x80) {
    const k = len & 0x7f;
    if (k > 4 || p + k > limit) throw new DerError("A field has a length this app cannot read.");
    len = 0;
    for (let i = 0; i < k; i++) len = len * 256 + b[p++];
  }
  if (p + len > limit) throw new DerError("A field says it is longer than the data that is left. The text may be cut off.");
  return { cls: first >> 6, cons: !!(first & 0x20), tag, at, body: p, end: p + len };
}

export function kids(b: Uint8Array, n: Node): Node[] {
  const out: Node[] = [];
  let p = n.body;
  while (p < n.end) {
    const c = tlv(b, p, n.end);
    out.push(c);
    p = c.end;
    if (out.length > MAX_KIDS) throw new DerError("This has more parts than a certificate can have.");
  }
  return out;
}

const uni = (n: Node | undefined, tag: number) => !!n && n.cls === 0 && n.tag === tag;
const ctx = (n: Node | undefined, tag: number) => !!n && n.cls === 2 && n.tag === tag;
const SEQ = 16, SET = 17, INT = 2, BITS = 3, OCTETS = 4, OID_TAG = 6, BOOL = 1;

function need(ok: boolean, what: string): asserts ok {
  if (!ok) throw new DerError(what);
}

export function oidOf(b: Uint8Array, n: Node): string {
  need(n.end > n.body, "An object identifier is empty.");
  need(n.end - n.body <= 128, "An object identifier is too long.");
  const parts: string[] = [];
  let v = 0n;
  let first = true;
  for (let p = n.body; p < n.end; p++) {
    const c = b[p];
    v = (v << 7n) | BigInt(c & 0x7f);
    if (c & 0x80) continue;
    if (first) {
      const a = v < 40n ? 0n : v < 80n ? 1n : 2n;
      parts.push(String(a), String(v - a * 40n));
      first = false;
    } else parts.push(String(v));
    v = 0n;
  }
  return parts.join(".");
}

/** Control characters are replaced so a hostile name cannot disturb the page layout. React escapes the rest. */
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, "\ufffd");

export function strOf(b: Uint8Array, n: Node): string {
  const s = b.subarray(n.body, n.end);
  let o = "";
  if (n.cls === 0 && n.tag === 12) o = new TextDecoder("utf-8").decode(s);
  else if (n.cls === 0 && n.tag === 30) { for (let i = 0; i + 1 < s.length; i += 2) o += String.fromCharCode((s[i] << 8) | s[i + 1]); }
  else if (n.cls === 0 && n.tag === 28) {
    for (let i = 0; i + 3 < s.length; i += 4) {
      const cp = ((s[i] << 24) | (s[i + 1] << 16) | (s[i + 2] << 8) | s[i + 3]) >>> 0;
      o += cp <= 0x10ffff ? String.fromCodePoint(cp) : "\ufffd";
    }
  } else { for (let i = 0; i < s.length; i++) o += String.fromCharCode(s[i]); }
  return clean(o);
}

export function timeOf(b: Uint8Array, n: Node): Date {
  let s = "";
  for (let p = n.body; p < n.end; p++) s += String.fromCharCode(b[p]);
  let m: RegExpExecArray | null;
  let year = 0;
  if (uni(n, 23)) {
    m = /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?Z$/.exec(s);
    need(!!m, "A date in this certificate is not written the way certificates write dates.");
    year = Number(m[1]);
    year += year >= 50 ? 1900 : 2000;
  } else if (uni(n, 24)) {
    m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?(?:\.\d+)?Z$/.exec(s);
    need(!!m, "A date in this certificate is not written the way certificates write dates.");
    year = Number(m[1]);
  } else throw new DerError("A date was expected and something else was found.");
  const mo = Number(m[2]) - 1, day = Number(m[3]), h = Number(m[4]), mi = Number(m[5]), sec = Number(m[6] || "0");
  const d = new Date(0);
  d.setUTCFullYear(year, mo, day);
  d.setUTCHours(h, mi, sec, 0);
  const same = d.getUTCFullYear() === year && d.getUTCMonth() === mo && d.getUTCDate() === day && d.getUTCHours() === h && d.getUTCMinutes() === mi && d.getUTCSeconds() === sec;
  need(!isNaN(d.getTime()) && same, "A date in this certificate is not a real date.");
  return d;
}

export function hex(bytes: Uint8Array, sep = ":"): string {
  const out: string[] = [];
  for (let i = 0; i < bytes.length; i++) out.push(bytes[i].toString(16).padStart(2, "0"));
  return out.join(sep).toUpperCase();
}

function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

/** An INTEGER as a small number, or null when it is too long to be one. */
function smallInt(b: Uint8Array, n: Node): number | null {
  const len = n.end - n.body;
  if (len < 1 || len > 6) return null;
  let v = b[n.body] & 0x80 ? -1 : 0;
  for (let p = n.body; p < n.end; p++) v = v * 256 + b[p];
  return v;
}

/** Bytes of a BIT STRING without its first byte (the count of unused bits). */
function bitBytes(b: Uint8Array, n: Node): Uint8Array {
  need(uni(n, BITS) && n.end > n.body, "A bit string was expected and something else was found.");
  return b.subarray(n.body + 1, n.end);
}

function stripZeros(x: Uint8Array): Uint8Array {
  let i = 0;
  while (i < x.length - 1 && x[i] === 0) i++;
  return x.subarray(i);
}

function bitLength(x: Uint8Array): number {
  const s = stripZeros(x);
  if (!s.length || (s.length === 1 && s[0] === 0)) return 0;
  return (s.length - 1) * 8 + (32 - Math.clz32(s[0]));
}

/* ---------------- names of things ---------------- */

const ATTR: Record<string, string> = {
  "2.5.4.3": "CN", "2.5.4.6": "C", "2.5.4.7": "L", "2.5.4.8": "ST", "2.5.4.10": "O", "2.5.4.11": "OU", "2.5.4.5": "serialNumber",
  "2.5.4.9": "street", "2.5.4.17": "postalCode", "2.5.4.15": "businessCategory", "2.5.4.97": "organizationIdentifier",
  "2.5.4.4": "SN", "2.5.4.42": "GN", "2.5.4.12": "title", "2.5.4.46": "dnQualifier", "2.5.4.65": "pseudonym",
  "1.2.840.113549.1.9.1": "emailAddress", "0.9.2342.19200300.100.1.25": "DC", "0.9.2342.19200300.100.1.1": "UID",
  "1.3.6.1.4.1.311.60.2.1.3": "jurisdictionC", "1.3.6.1.4.1.311.60.2.1.2": "jurisdictionST", "1.3.6.1.4.1.311.60.2.1.1": "jurisdictionL",
};

export type SigAlg = { oid: string; name: string; family: "RSA" | "RSA-PSS" | "ECDSA" | "EdDSA" | "ML-DSA" | "SLH-DSA" | "DSA" | "other"; hash: string };
const SIG: Record<string, Omit<SigAlg, "oid">> = {
  "1.2.840.113549.1.1.2": { name: "md2WithRSAEncryption", family: "RSA", hash: "MD2" },
  "1.2.840.113549.1.1.4": { name: "md5WithRSAEncryption", family: "RSA", hash: "MD5" },
  "1.2.840.113549.1.1.5": { name: "sha1WithRSAEncryption", family: "RSA", hash: "SHA-1" },
  "1.2.840.113549.1.1.14": { name: "sha224WithRSAEncryption", family: "RSA", hash: "SHA-224" },
  "1.2.840.113549.1.1.11": { name: "sha256WithRSAEncryption", family: "RSA", hash: "SHA-256" },
  "1.2.840.113549.1.1.12": { name: "sha384WithRSAEncryption", family: "RSA", hash: "SHA-384" },
  "1.2.840.113549.1.1.13": { name: "sha512WithRSAEncryption", family: "RSA", hash: "SHA-512" },
  "1.2.840.113549.1.1.10": { name: "RSASSA-PSS", family: "RSA-PSS", hash: "" },
  "1.2.840.10045.4.1": { name: "ecdsa-with-SHA1", family: "ECDSA", hash: "SHA-1" },
  "1.2.840.10045.4.3.1": { name: "ecdsa-with-SHA224", family: "ECDSA", hash: "SHA-224" },
  "1.2.840.10045.4.3.2": { name: "ecdsa-with-SHA256", family: "ECDSA", hash: "SHA-256" },
  "1.2.840.10045.4.3.3": { name: "ecdsa-with-SHA384", family: "ECDSA", hash: "SHA-384" },
  "1.2.840.10045.4.3.4": { name: "ecdsa-with-SHA512", family: "ECDSA", hash: "SHA-512" },
  "1.3.101.112": { name: "Ed25519", family: "EdDSA", hash: "" },
  "1.3.101.113": { name: "Ed448", family: "EdDSA", hash: "" },
  "1.2.840.10040.4.3": { name: "dsa-with-SHA1", family: "DSA", hash: "SHA-1" },
  "2.16.840.1.101.3.4.3.2": { name: "dsa-with-SHA256", family: "DSA", hash: "SHA-256" },
  "2.16.840.1.101.3.4.3.17": { name: "ML-DSA-44", family: "ML-DSA", hash: "" },
  "2.16.840.1.101.3.4.3.18": { name: "ML-DSA-65", family: "ML-DSA", hash: "" },
  "2.16.840.1.101.3.4.3.19": { name: "ML-DSA-87", family: "ML-DSA", hash: "" },
};
const SLH = ["SHA2-128s", "SHA2-128f", "SHA2-192s", "SHA2-192f", "SHA2-256s", "SHA2-256f", "SHAKE-128s", "SHAKE-128f", "SHAKE-192s", "SHAKE-192f", "SHAKE-256s", "SHAKE-256f"];
SLH.forEach((v, i) => { SIG[`2.16.840.1.101.3.4.3.${20 + i}`] = { name: `SLH-DSA-${v}`, family: "SLH-DSA", hash: "" }; });

const CURVE: Record<string, string> = {
  "1.2.840.10045.3.1.7": "P-256", "1.3.132.0.34": "P-384", "1.3.132.0.35": "P-521", "1.3.132.0.10": "secp256k1", "1.3.132.0.33": "P-224",
  "1.3.36.3.3.2.8.1.1.7": "brainpoolP256r1", "1.3.36.3.3.2.8.1.1.11": "brainpoolP384r1", "1.3.36.3.3.2.8.1.1.13": "brainpoolP512r1",
};
const CURVE_BITS: Record<string, number> = { "P-256": 256, "P-384": 384, "P-521": 521, "P-224": 224, secp256k1: 256, brainpoolP256r1: 256, brainpoolP384r1: 384, brainpoolP512r1: 512 };

const EKU: Record<string, string> = {
  "1.3.6.1.5.5.7.3.1": "serverAuth (TLS server)", "1.3.6.1.5.5.7.3.2": "clientAuth (TLS client)", "1.3.6.1.5.5.7.3.3": "codeSigning",
  "1.3.6.1.5.5.7.3.4": "emailProtection (S/MIME)", "1.3.6.1.5.5.7.3.8": "timeStamping", "1.3.6.1.5.5.7.3.9": "OCSPSigning",
  "2.5.29.37.0": "anyExtendedKeyUsage", "1.3.6.1.4.1.311.20.2.2": "smartcardLogon (Microsoft)", "1.3.6.1.5.2.3.5": "KDC authentication (Kerberos)",
  "1.3.6.1.5.2.3.4": "PKINIT client authentication (Kerberos)", "1.3.6.1.4.1.311.10.3.4": "Encrypting File System (Microsoft)",
  "1.3.6.1.4.1.311.10.3.12": "document signing (Microsoft)", "1.3.6.1.5.5.7.3.17": "IPsec IKE", "1.3.6.1.4.1.311.54.1.2": "Remote Desktop authentication (Microsoft)",
  "1.3.6.1.4.1.311.20.2.1": "enrollment agent (Microsoft)", "1.3.6.1.4.1.311.10.3.1": "certificate trust list signing (Microsoft)",
  "1.3.6.1.5.5.7.3.21": "SSH client", "1.3.6.1.5.5.7.3.22": "SSH server", "1.3.6.1.5.5.7.3.36": "document signing",
};

const POLICY: Record<string, string> = {
  "2.23.140.1.2.1": "Domain Validated (DV)", "2.23.140.1.2.2": "Organization Validated (OV)", "2.23.140.1.2.3": "Individual Validated (IV)",
  "2.23.140.1.1": "Extended Validation (EV)", "2.5.29.32.0": "anyPolicy", "2.23.140.1.3": "EV code signing", "2.23.140.1.4.1": "code signing (CA/Browser Forum)",
  "2.23.140.1.5.1.1": "S/MIME mailbox-validated, legacy", "2.23.140.1.5.1.2": "S/MIME mailbox-validated, multipurpose", "2.23.140.1.5.1.3": "S/MIME mailbox-validated, strict",
  "2.23.140.1.5.2.1": "S/MIME organization-validated, legacy", "2.23.140.1.5.2.2": "S/MIME organization-validated, multipurpose", "2.23.140.1.5.2.3": "S/MIME organization-validated, strict",
  "2.23.140.1.5.3.1": "S/MIME sponsor-validated, legacy", "2.23.140.1.5.3.2": "S/MIME sponsor-validated, multipurpose", "2.23.140.1.5.3.3": "S/MIME sponsor-validated, strict",
  "2.23.140.1.5.4.1": "S/MIME individual-validated, legacy", "2.23.140.1.5.4.2": "S/MIME individual-validated, multipurpose", "2.23.140.1.5.4.3": "S/MIME individual-validated, strict",
};

/** kind is the app's own short id for an extension; the page uses it to pick the explanation and the lesson link. */
const EXT: Record<string, { kind: string; name: string }> = {
  "2.5.29.19": { kind: "basicConstraints", name: "Basic Constraints" },
  "2.5.29.15": { kind: "keyUsage", name: "Key Usage" },
  "2.5.29.37": { kind: "extKeyUsage", name: "Extended Key Usage" },
  "2.5.29.17": { kind: "subjectAltName", name: "Subject Alternative Name" },
  "2.5.29.18": { kind: "issuerAltName", name: "Issuer Alternative Name" },
  "2.5.29.14": { kind: "subjectKeyIdentifier", name: "Subject Key Identifier" },
  "2.5.29.35": { kind: "authorityKeyIdentifier", name: "Authority Key Identifier" },
  "2.5.29.31": { kind: "crlDistributionPoints", name: "CRL Distribution Points" },
  "2.5.29.46": { kind: "freshestCrl", name: "Freshest CRL (delta CRL)" },
  "1.3.6.1.5.5.7.1.1": { kind: "authorityInfoAccess", name: "Authority Information Access" },
  "1.3.6.1.5.5.7.1.11": { kind: "subjectInfoAccess", name: "Subject Information Access" },
  "2.5.29.32": { kind: "certificatePolicies", name: "Certificate Policies" },
  "2.5.29.30": { kind: "nameConstraints", name: "Name Constraints" },
  "2.5.29.36": { kind: "policyConstraints", name: "Policy Constraints" },
  "2.5.29.33": { kind: "policyMappings", name: "Policy Mappings" },
  "2.5.29.54": { kind: "inhibitAnyPolicy", name: "Inhibit anyPolicy" },
  "2.5.29.16": { kind: "privateKeyUsagePeriod", name: "Private Key Usage Period" },
  "2.5.29.9": { kind: "subjectDirectoryAttributes", name: "Subject Directory Attributes" },
  "1.3.6.1.4.1.11129.2.4.2": { kind: "sctList", name: "Signed Certificate Timestamps" },
  "1.3.6.1.4.1.11129.2.4.3": { kind: "ctPoison", name: "CT precertificate poison" },
  "1.3.6.1.5.5.7.1.24": { kind: "tlsFeature", name: "TLS Feature" },
  "1.3.6.1.5.5.7.48.1.5": { kind: "ocspNoCheck", name: "OCSP No Check" },
  "1.3.6.1.5.5.7.1.3": { kind: "qcStatements", name: "Qualified Certificate Statements" },
  "1.3.6.1.4.1.311.21.7": { kind: "msTemplate", name: "Certificate Template (Microsoft)" },
  "1.3.6.1.4.1.311.20.2": { kind: "msTemplateName", name: "Certificate Template Name (Microsoft)" },
  "1.3.6.1.4.1.311.21.1": { kind: "msCaVersion", name: "CA Version (Microsoft)" },
  "1.3.6.1.4.1.311.21.2": { kind: "msPrevCaHash", name: "Previous CA Certificate Hash (Microsoft)" },
  "1.3.6.1.4.1.311.21.10": { kind: "msAppPolicies", name: "Application Policies (Microsoft)" },
  "1.3.6.1.4.1.311.25.2": { kind: "msSid", name: "Security Identifier (Microsoft)" },
  "2.16.840.1.113730.1.1": { kind: "nsCertType", name: "Netscape Certificate Type" },
  "2.16.840.1.113730.1.13": { kind: "nsComment", name: "Netscape Comment" },
  "2.23.140.3.1": { kind: "cabfOrgId", name: "CA/Browser Forum Organization Identifier" },
  "2.5.29.72": { kind: "altPublicKey", name: "Subject Alternative Public Key" },
  "2.5.29.73": { kind: "altSigAlg", name: "Alternative Signature Algorithm" },
  "2.5.29.74": { kind: "altSigValue", name: "Alternative Signature Value" },
};

const KEY_USAGE = ["digitalSignature", "nonRepudiation", "keyEncipherment", "dataEncipherment", "keyAgreement", "keyCertSign", "cRLSign", "encipherOnly", "decipherOnly"];

/* ---------------- decoded shapes ---------------- */

export type Attr = { oid: string; short: string; value: string };
export type Dn = { attrs: Attr[]; text: string; raw: Uint8Array; cn: string; org: string };
export type GeneralName = { type: "DNS" | "IP" | "email" | "URI" | "directory name" | "UPN" | "other name" | "registered ID" | "other"; value: string };
export type Spki = { oid: string; name: string; family: "RSA" | "EC" | "EdDSA" | "ML-DSA" | "SLH-DSA" | "ML-KEM" | "DSA" | "other"; bits: number; curve: string; exponent: string; der: Uint8Array; label: string };
export type Ext = { oid: string; kind: string; name: string; critical: boolean; lines: string[]; error?: string };
export type Sct = { logId: string; time: Date };
export type Cert = {
  der: Uint8Array; tbs: Uint8Array; version: number; serial: string; sig: SigAlg; innerSigOid: string; signature: Uint8Array;
  issuer: Dn; subject: Dn; notBefore: Date; notAfter: Date; spki: Spki; extensions: Ext[];
  selfIssued: boolean; hasBasic: boolean; isCa: boolean; pathLen: number | null; keyUsage: string[]; eku: { oid: string; name: string }[];
  san: GeneralName[]; ski: string; aki: string; crl: string[]; ocsp: string[]; caIssuers: string[];
  policies: { oid: string; name: string; cps: string }[]; scts: Sct[]; poison: boolean; mustStaple: boolean;
  permitted: string[]; excluded: string[]; template: string;
};

function dnOf(b: Uint8Array, n: Node): Dn {
  need(uni(n, SEQ), "A name was expected and something else was found.");
  const attrs: Attr[] = [];
  const parts: string[] = [];
  for (const rdn of kids(b, n)) {
    need(uni(rdn, SET), "A name in this certificate is not built the way names are built.");
    const one: string[] = [];
    for (const av of kids(b, rdn)) {
      const k = kids(b, av);
      need(uni(av, SEQ) && k.length === 2 && uni(k[0], OID_TAG), "A name in this certificate is not built the way names are built.");
      const o = oidOf(b, k[0]);
      const value = k[1].cons ? "(structured value)" : strOf(b, k[1]);
      const short = ATTR[o] || o;
      attrs.push({ oid: o, short, value });
      one.push(`${short}=${value}`);
    }
    parts.push(one.join(" + "));
  }
  const pick = (short: string) => { for (let i = attrs.length - 1; i >= 0; i--) if (attrs[i].short === short) return attrs[i].value; return ""; };
  return { attrs, text: parts.join(", "), raw: b.subarray(n.at, n.end), cn: pick("CN"), org: pick("O") };
}

function ipText(x: Uint8Array): string {
  const v4 = (o: number) => `${x[o]}.${x[o + 1]}.${x[o + 2]}.${x[o + 3]}`;
  const v6 = (o: number) => { const g: string[] = []; for (let i = 0; i < 16; i += 2) g.push(((x[o + i] << 8) | x[o + i + 1]).toString(16)); return g.join(":"); };
  if (x.length === 4) return v4(0);
  if (x.length === 16) return v6(0);
  if (x.length === 8) return `${v4(0)} mask ${v4(4)}`;
  if (x.length === 32) return `${v6(0)} mask ${v6(16)}`;
  return hex(x);
}

function generalName(b: Uint8Array, n: Node): GeneralName {
  if (n.cls !== 2) return { type: "other", value: "(not a general name)" };
  const text = () => { let s = ""; for (let p = n.body; p < n.end; p++) s += String.fromCharCode(b[p]); return clean(s); };
  switch (n.tag) {
    case 1: return { type: "email", value: text() };
    case 2: return { type: "DNS", value: text() };
    case 6: return { type: "URI", value: text() };
    case 7: return { type: "IP", value: ipText(b.subarray(n.body, n.end)) };
    case 4: { const k = kids(b, n); return { type: "directory name", value: k.length ? dnOf(b, k[0]).text : "" }; }
    case 8: return { type: "registered ID", value: oidOf(b, n) };
    case 0: {
      const k = kids(b, n);
      if (k.length === 2 && uni(k[0], OID_TAG)) {
        const o = oidOf(b, k[0]);
        const inner = k[1].cons ? kids(b, k[1])[0] : undefined;
        if (o === "1.3.6.1.4.1.311.20.2.3" && inner && !inner.cons) return { type: "UPN", value: strOf(b, inner) };
        return { type: "other name", value: o };
      }
      return { type: "other name", value: "" };
    }
    default: return { type: "other", value: `[${n.tag}]` };
  }
}

/** Every URI general name ([6]) found anywhere under a node. Used for CRL and AIA locations, which nest deeply. */
function urisUnder(b: Uint8Array, n: Node, depth = 0): string[] {
  if (depth > 12) return [];
  if (!n.cons) return ctx(n, 6) ? [generalName(b, n).value] : [];
  const out: string[] = [];
  for (const c of kids(b, n)) out.push(...urisUnder(b, c, depth + 1));
  return out;
}

function spkiOf(b: Uint8Array, n: Node): Spki {
  const k = kids(b, n);
  need(uni(n, SEQ) && k.length === 2 && uni(k[0], SEQ) && uni(k[1], BITS), "The public key part of this certificate is not built the usual way.");
  const alg = kids(b, k[0]);
  need(alg.length >= 1 && uni(alg[0], OID_TAG), "The public key part of this certificate is not built the usual way.");
  const o = oidOf(b, alg[0]);
  const der = b.subarray(n.at, n.end);
  const key = bitBytes(b, k[1]);
  const base = { oid: o, der, bits: 0, curve: "", exponent: "" };
  if (o === "1.2.840.113549.1.1.1" || o === "1.2.840.113549.1.1.10") {
    let bits = 0, exponent = "";
    try {
      const rsa = tlv(key, 0, key.length);
      const parts = kids(key, rsa);
      if (uni(rsa, SEQ) && parts.length === 2 && uni(parts[0], INT) && uni(parts[1], INT)) {
        bits = bitLength(key.subarray(parts[0].body, parts[0].end));
        const e = smallInt(key, parts[1]);
        exponent = e === null ? "(large)" : String(e);
      }
    } catch { /* leave bits at 0: the row then says the size could not be read */ }
    return { ...base, name: o.endsWith(".10") ? "RSA (PSS only)" : "RSA", family: "RSA", bits, exponent, label: bits ? `RSA ${bits}-bit` : "RSA" };
  }
  if (o === "1.2.840.10045.2.1") {
    const curve = alg[1] && uni(alg[1], OID_TAG) ? (CURVE[oidOf(b, alg[1])] || oidOf(b, alg[1])) : "";
    return { ...base, name: "Elliptic curve", family: "EC", curve, bits: CURVE_BITS[curve] || 0, label: curve ? `ECDSA ${curve}` : "Elliptic curve" };
  }
  if (o === "1.3.101.112" || o === "1.3.101.113") { const nm = o.endsWith("112") ? "Ed25519" : "Ed448"; return { ...base, name: nm, family: "EdDSA", curve: nm, bits: o.endsWith("112") ? 255 : 448, label: nm }; }
  if (o === "1.3.101.110" || o === "1.3.101.111") { const nm = o.endsWith("110") ? "X25519" : "X448"; return { ...base, name: nm, family: "other", curve: nm, label: nm }; }
  if (o === "1.2.840.10040.4.1") return { ...base, name: "DSA", family: "DSA", label: "DSA" };
  const pq = SIG[o];
  if (pq && (pq.family === "ML-DSA" || pq.family === "SLH-DSA")) return { ...base, name: pq.name, family: pq.family, bits: key.length * 8, label: pq.name };
  const kem: Record<string, string> = { "2.16.840.1.101.3.4.4.1": "ML-KEM-512", "2.16.840.1.101.3.4.4.2": "ML-KEM-768", "2.16.840.1.101.3.4.4.3": "ML-KEM-1024" };
  if (kem[o]) return { ...base, name: kem[o], family: "ML-KEM", bits: key.length * 8, label: kem[o] };
  return { ...base, name: o, family: "other", label: `Algorithm ${o}` };
}

function sigAlgOf(b: Uint8Array, n: Node): SigAlg {
  const k = kids(b, n);
  need(uni(n, SEQ) && k.length >= 1 && uni(k[0], OID_TAG), "The signature algorithm of this certificate is not written the usual way.");
  const o = oidOf(b, k[0]);
  const known = SIG[o];
  return known ? { oid: o, ...known } : { oid: o, name: o, family: "other", hash: "" };
}

function sctsOf(b: Uint8Array, inner: Node): Sct[] {
  need(uni(inner, OCTETS), "The timestamp list is not built the usual way.");
  const x = b.subarray(inner.body, inner.end);
  need(x.length >= 2, "The timestamp list is empty.");
  const total = (x[0] << 8) | x[1];
  need(total + 2 <= x.length, "The timestamp list is cut off.");
  const out: Sct[] = [];
  let p = 2;
  while (p + 2 <= 2 + total && out.length < 50) {
    const len = (x[p] << 8) | x[p + 1];
    p += 2;
    if (len < 41 || p + len > x.length) break;
    // one timestamp: version (1 byte), log id (32 bytes), time in milliseconds (8 bytes), then extensions and the log's signature
    let ms = 0;
    for (let i = 0; i < 8; i++) ms = ms * 256 + x[p + 33 + i];
    need(ms <= 8.64e15, "A timestamp in the list is not a real time.");
    out.push({ logId: b64(x.subarray(p + 1, p + 33)), time: new Date(ms) });
    p += len;
  }
  return out;
}

function decodeExt(b: Uint8Array, o: string, val: Node, c: Cert): { lines: string[] } {
  const v = b.subarray(val.body, val.end);           // the extension's own DER, inside the OCTET STRING
  const top = () => tlv(v, 0, v.length);
  const lines: string[] = [];
  switch (o) {
    case "2.5.29.19": {
      const k = kids(v, top());
      let i = 0;
      c.hasBasic = true;
      if (uni(k[i], BOOL)) { need(k[i].end - k[i].body === 1, "Basic Constraints is not built the usual way."); c.isCa = v[k[i].body] !== 0; i++; }
      if (uni(k[i], INT)) c.pathLen = smallInt(v, k[i]);
      lines.push(c.isCa ? "CA: yes. This certificate may sign other certificates." : "CA: no. This certificate cannot sign other certificates.");
      if (c.pathLen !== null) lines.push(`Path length: ${c.pathLen} (how many more CA levels may sit below this one)`);
      break;
    }
    case "2.5.29.15": {
      const bits = bitBytes(v, top());
      KEY_USAGE.forEach((name, i) => { if (bits[i >> 3] !== undefined && (bits[i >> 3] & (0x80 >> (i & 7)))) c.keyUsage.push(name); });
      lines.push(c.keyUsage.join(", ") || "(no bits set)");
      break;
    }
    case "2.5.29.37": case "1.3.6.1.4.1.311.21.10": {
      const list: { oid: string; name: string }[] = [];
      for (const k of kids(v, top())) {
        const idNode = o === "2.5.29.37" ? k : kids(v, k)[0];
        if (!uni(idNode, OID_TAG)) continue;
        const id = oidOf(v, idNode);
        list.push({ oid: id, name: EKU[id] || id });
      }
      if (o === "2.5.29.37") c.eku = list;
      lines.push(...list.map(e => (e.name === e.oid ? e.oid : `${e.name}`)));
      break;
    }
    case "2.5.29.17": case "2.5.29.18": {
      const names = kids(v, top()).map(k => generalName(v, k));
      if (o === "2.5.29.17") c.san = names;
      lines.push(...names.map(n => `${n.type}: ${n.value}`));
      break;
    }
    case "2.5.29.14": { const t = top(); need(uni(t, OCTETS), "Subject Key Identifier is not built the usual way."); c.ski = hex(v.subarray(t.body, t.end)); lines.push(c.ski); break; }
    case "2.5.29.35": {
      for (const k of kids(v, top())) {
        if (ctx(k, 0)) { c.aki = hex(v.subarray(k.body, k.end)); lines.push(`Key identifier: ${c.aki}`); }
        else if (ctx(k, 1)) lines.push("Also names the issuer's own issuer");
        else if (ctx(k, 2)) lines.push(`Issuer certificate serial: ${hex(v.subarray(k.body, k.end))}`);
      }
      break;
    }
    case "2.5.29.31": case "2.5.29.46": {
      const u = urisUnder(v, top());
      if (o === "2.5.29.31") c.crl = u;
      lines.push(...(u.length ? u : ["(no web address listed)"]));
      break;
    }
    case "1.3.6.1.5.5.7.1.1": case "1.3.6.1.5.5.7.1.11": {
      for (const ad of kids(v, top())) {
        const k = kids(v, ad);
        if (k.length !== 2 || !uni(k[0], OID_TAG)) continue;
        const method = oidOf(v, k[0]);
        const where = generalName(v, k[1]).value;
        if (method === "1.3.6.1.5.5.7.48.1") { if (o.endsWith(".1.1")) c.ocsp.push(where); lines.push(`OCSP: ${where}`); }
        else if (method === "1.3.6.1.5.5.7.48.2") { if (o.endsWith(".1.1")) c.caIssuers.push(where); lines.push(`CA Issuers: ${where}`); }
        else if (method === "1.3.6.1.5.5.7.48.5") lines.push(`CA Repository: ${where}`);
        else lines.push(`${method}: ${where}`);
      }
      break;
    }
    case "2.5.29.32": {
      for (const pi of kids(v, top())) {
        const k = kids(v, pi);
        if (!uni(k[0], OID_TAG)) continue;
        const id = oidOf(v, k[0]);
        let cps = "";
        if (k[1] && uni(k[1], SEQ)) for (const q of kids(v, k[1])) { const qk = kids(v, q); if (qk.length === 2 && uni(qk[0], OID_TAG) && oidOf(v, qk[0]) === "1.3.6.1.5.5.7.2.1" && !qk[1].cons) cps = strOf(v, qk[1]); }
        c.policies.push({ oid: id, name: POLICY[id] || "", cps });
        lines.push((POLICY[id] ? `${POLICY[id]}: ${id}` : `Policy ${id}`) + (cps ? `, practice statement at ${cps}` : ""));
      }
      break;
    }
    case "1.3.6.1.4.1.11129.2.4.2": {
      c.scts = sctsOf(v, top());
      lines.push(`${c.scts.length} timestamp${c.scts.length === 1 ? "" : "s"} from Certificate Transparency logs`);
      c.scts.forEach(s => lines.push(`Log ${s.logId.slice(0, 16)}… signed its timestamp on ${s.time.toISOString().slice(0, 16).replace("T", " ")} UTC`));
      break;
    }
    case "1.3.6.1.4.1.11129.2.4.3": c.poison = true; lines.push("This is a precertificate. It is made for the transparency logs and is not valid on a server."); break;
    case "2.5.29.30": {
      for (const side of kids(v, top())) {
        const names = kids(v, side).map(st => { const k = kids(v, st); return k.length ? generalName(v, k[0]) : null; }).filter(Boolean) as GeneralName[];
        const shown = names.map(n => `${n.type}: ${n.value || "(any)"}`);
        if (ctx(side, 0)) { c.permitted = shown; lines.push(...shown.map(s => `Permitted ${s}`)); }
        if (ctx(side, 1)) { c.excluded = shown; lines.push(...shown.map(s => `Excluded ${s}`)); }
      }
      break;
    }
    case "1.3.6.1.5.5.7.1.24": {
      const feats = kids(v, top()).map(k => smallInt(v, k));
      c.mustStaple = feats.includes(5);
      lines.push(...feats.map(f => (f === 5 ? "status_request (5): OCSP Must-Staple" : f === 17 ? "status_request_v2 (17)" : `feature ${f}`)));
      break;
    }
    case "1.3.6.1.4.1.311.21.7": {
      const k = kids(v, top());
      const id = uni(k[0], OID_TAG) ? oidOf(v, k[0]) : "";
      const major = k[1] ? smallInt(v, k[1]) : null, minor = k[2] ? smallInt(v, k[2]) : null;
      c.template = c.template || id;
      lines.push(`Template ${id}` + (major !== null ? `, version ${major}${minor !== null ? "." + minor : ""}` : ""));
      break;
    }
    case "1.3.6.1.4.1.311.20.2": { const t = top(); c.template = strOf(v, t); lines.push(c.template); break; }
    case "2.16.840.1.113730.1.13": lines.push(strOf(v, top())); break;
    case "1.3.6.1.5.5.7.48.1.5": lines.push("Clients should not check revocation for this OCSP signing certificate."); break;
    case "2.5.29.54": { const nSkip = smallInt(v, top()); lines.push(`Skip certificates: ${nSkip}`); break; }
    default: lines.push(`${v.length} bytes. This app does not decode this extension.`);
  }
  return { lines };
}

/* ---------------- one certificate ---------------- */

export function decodeCertificate(der: Uint8Array): Cert {
  const top = tlv(der, 0, der.length);
  const parts = uni(top, SEQ) ? kids(der, top) : [];
  need(parts.length === 3 && uni(parts[0], SEQ) && uni(parts[1], SEQ) && uni(parts[2], BITS), "This is not built like a certificate.");
  const t = kids(der, parts[0]);
  let i = 0;
  let version = 1;
  if (ctx(t[0], 0)) { const vk = kids(der, t[0]); const v = vk.length ? smallInt(der, vk[0]) : null; version = v === null ? 1 : v + 1; i = 1; }
  need(t.length - i >= 6 && uni(t[i], INT), "This is not built like a certificate.");
  const serial = hex(stripZeros(der.subarray(t[i].body, t[i].end)));
  const innerSig = sigAlgOf(der, t[i + 1]);
  const issuer = dnOf(der, t[i + 2]);
  const val = kids(der, t[i + 3]);
  need(uni(t[i + 3], SEQ) && val.length === 2, "The validity dates of this certificate are not written the usual way.");
  const notBefore = timeOf(der, val[0]), notAfter = timeOf(der, val[1]);
  const subject = dnOf(der, t[i + 4]);
  const spki = spkiOf(der, t[i + 5]);
  const c: Cert = {
    der: der.subarray(top.at, top.end), tbs: der.subarray(parts[0].at, parts[0].end), version, serial, sig: sigAlgOf(der, parts[1]), innerSigOid: innerSig.oid,
    signature: bitBytes(der, parts[2]), issuer, subject, notBefore, notAfter, spki, extensions: [],
    selfIssued: sameBytes(issuer.raw, subject.raw), hasBasic: false, isCa: false, pathLen: null, keyUsage: [], eku: [], san: [], ski: "", aki: "", crl: [], ocsp: [], caIssuers: [],
    policies: [], scts: [], poison: false, mustStaple: false, permitted: [], excluded: [], template: "",
  };
  for (let j = i + 6; j < t.length; j++) {
    if (!ctx(t[j], 3)) continue;
    const wrap = kids(der, t[j]);
    need(wrap.length === 1 && uni(wrap[0], SEQ), "The extensions of this certificate are not built the usual way.");
    for (const e of kids(der, wrap[0])) {
      const k = kids(der, e);
      need(uni(e, SEQ) && k.length >= 2 && uni(k[0], OID_TAG), "An extension in this certificate is not built the usual way.");
      const o = oidOf(der, k[0]);
      const critical = k.length === 3 && uni(k[1], BOOL) && k[1].end - k[1].body === 1 && der[k[1].body] !== 0;
      const value = k[k.length - 1];
      const known = EXT[o];
      const ext: Ext = { oid: o, kind: known ? known.kind : "unknown", name: known ? known.name : `Extension ${o}`, critical, lines: [] };
      try {
        need(uni(value, OCTETS), "its value is not wrapped the usual way");
        ext.lines = decodeExt(der, o, value, c).lines;
      } catch (err) {
        ext.error = err instanceof Error ? err.message : "could not be read";
        ext.lines = ["This extension could not be read."];
      }
      c.extensions.push(ext);
    }
  }
  return c;
}

export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/* ---------------- what was pasted ---------------- */

export type Shape = "certificate" | "csr" | "crl" | "pkcs7" | "pkcs12" | "private-key" | "unknown";

/** What a piece of DER is, judged from its outline only. Nothing is decoded and nothing is kept. */
export function shapeOf(der: Uint8Array): Shape {
  // A PKCS#12 file is named from its first bytes (SEQUENCE, version 3, SEQUENCE), because some tools write it with a
  // length form that the reader below refuses.
  if (der.length > 8 && der[0] === 0x30) {
    const at = der[1] === 0x80 ? 2 : der[1] & 0x80 ? 2 + (der[1] & 0x7f) : 2;
    if (der[at] === 0x02 && der[at + 1] === 0x01 && der[at + 2] === 0x03 && der[at + 3] === 0x30) return "pkcs12";
  }
  try {
    const top = tlv(der, 0, der.length);
    if (!uni(top, SEQ)) return "unknown";
    const k = kids(der, top);
    if (!k.length) return "unknown";
    if (uni(k[0], OID_TAG)) return oidOf(der, k[0]) === "1.2.840.113549.1.7.2" ? "pkcs7" : "unknown";
    if (uni(k[0], INT)) {
      const v = smallInt(der, k[0]);
      if (v === 3 && uni(k[1], SEQ)) return "pkcs12";
      // PKCS#8, PKCS#1 and SEC 1 private keys all start with version 0 or 1. They have at least three parts, except
      // the shortest SEC 1 form, which is the version and the key alone.
      if (v === 1 && k.length === 2 && uni(k[1], OCTETS)) return "private-key";
      return (v === 0 || v === 1) && k.length >= 3 ? "private-key" : "unknown";
    }
    if (k.length === 2 && uni(k[0], SEQ) && uni(k[1], OCTETS)) return "private-key";   // an encrypted PKCS#8 key
    if (k.length === 3 && uni(k[0], SEQ) && uni(k[1], SEQ) && uni(k[2], BITS)) {
      const t = kids(der, k[0]);
      if (ctx(t[0], 0)) return "certificate";
      // a CRL has a date where a certificate has its validity block; a CSR is short and has no dates at all
      const dateAt = t[uni(t[0], INT) ? 3 : 2];
      if (dateAt && (uni(dateAt, 23) || uni(dateAt, 24))) return "crl";
      if (uni(t[0], INT) && t.length <= 4) return "csr";
      return "certificate";
    }
    return "unknown";
  } catch { return "unknown"; }
}

/** The certificates inside a PKCS#7 (.p7b) bundle. */
function certsInPkcs7(der: Uint8Array): Uint8Array[] {
  const top = kids(der, tlv(der, 0, der.length));
  need(top.length === 2 && ctx(top[1], 0), "This certificate bundle is not built the usual way.");
  const signed = kids(der, top[1])[0];
  need(uni(signed, SEQ), "This certificate bundle is not built the usual way.");
  const out: Uint8Array[] = [];
  for (const k of kids(der, signed)) if (ctx(k, 0) && k.cons) for (const c of kids(der, k)) if (uni(c, SEQ)) out.push(der.subarray(c.at, c.end));
  return out;
}

export type ProblemKind = "empty" | "private-key" | "csr" | "crl" | "pkcs12" | "not-certificate" | "damaged" | "too-big";
/** bundle: the certificates came out of a .p7b file, which keeps them in no fixed order. */
export type Parsed = { certs: Cert[]; skipped: string[]; bundle?: boolean; problem?: { kind: ProblemKind; message: string } };

const MAX_INPUT = 300_000;
const MAX_CERTS = 25;
const MAX_BLOCKS = 60;
const MESSAGES: Record<Exclude<ProblemKind, "damaged">, string> = {
  empty: "Nothing to read yet. Paste a certificate, or open a certificate file.",
  "private-key": "That holds a private key. The app did not read it and did not keep it, and nothing of it is left on the page. A certificate is public and safe to paste. A private key is not: it must never be pasted into a tool, sent in a message or shown on a call.",
  csr: "That is a certificate request (a CSR), not a certificate. A CSR is what you send to the CA; the certificate is what comes back.",
  crl: "That is a certificate revocation list (a CRL), not a certificate.",
  pkcs12: "That is a PKCS#12 file (.pfx or .p12). A file of this kind usually holds a private key as well as certificates, so the app did not read it and nothing of it is left on the page. Export only the certificate and open that.",
  "not-certificate": "That does not look like a certificate. A certificate in text form starts with a line that says BEGIN CERTIFICATE.",
  "too-big": "That is too large to be a certificate chain. Use one certificate, or one chain.",
};
const problem = (kind: Exclude<ProblemKind, "damaged">): Parsed => ({ certs: [], skipped: [], problem: { kind, message: MESSAGES[kind] } });

function fromBase64(text: string): Uint8Array | null {
  const s = text.replace(/[\s\r\n]+/g, "");
  if (!s || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
  try {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch { return null; }
}

function fromHex(text: string): Uint8Array | null {
  const s = text.replace(/[\s:,-]+/g, "").replace(/^0x/i, "");
  if (s.length < 20 || s.length % 2 || !/^[0-9a-fA-F]+$/.test(s)) return null;
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function decodeDer(der: Uint8Array, into: Parsed, label: string): void {
  const shape = shapeOf(der);
  if (shape === "pkcs7") {
    let inside: Uint8Array[] = [];
    try { inside = certsInPkcs7(der); }
    catch (err) { into.skipped.push(`${label}: ${err instanceof Error ? err.message : "could not be read"}`); return; }
    if (!inside.length) into.skipped.push(`${label}: This certificate bundle holds no certificates.`);
    into.bundle = true;
    for (const c of inside) decodeDer(c, into, label);
    return;
  }
  if (shape !== "certificate") { into.skipped.push(`${label}: ${shape === "unknown" ? "This is not a certificate." : MESSAGES[shape as "csr"]}`); return; }
  if (into.certs.length >= MAX_CERTS) { into.skipped.push(`${label}: left out, the app reads at most ${MAX_CERTS} certificates at once`); return; }
  try { into.certs.push(decodeCertificate(der)); }
  catch (err) { into.skipped.push(`${label}: ${err instanceof Error ? err.message : "could not be read"}`); }
}

/** Read pasted text. Accepts PEM (one certificate or a chain), bare base64, hex, and text with other lines around the PEM blocks. */
export function parseText(text: string): Parsed {
  if (!text.trim()) return problem("empty");
  if (text.length > MAX_INPUT || text.split("-----BEGIN ").length - 1 > MAX_BLOCKS) return problem("too-big");
  const blocks: { label: string; body: string }[] = [];
  const re = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) blocks.push({ label: m[1], body: m[2] });
  // A private key anywhere in the text stops everything, before any of it is decoded.
  if (blocks.some(b => /PRIVATE KEY/.test(b.label)) || /PRIVATE KEY|Private-Key:|PuTTY-User-Key-File|Private-Lines:/.test(text)) return problem("private-key");
  const out: Parsed = { certs: [], skipped: [] };
  if (blocks.length) {
    let n = 0;
    for (const b of blocks) {
      n++;
      const where = blocks.length > 1 ? `Block ${n}` : "The text";
      if (/CERTIFICATE REQUEST/.test(b.label)) { out.skipped.push(`${where}: ${MESSAGES.csr}`); continue; }
      if (/X509 CRL/.test(b.label)) { out.skipped.push(`${where}: ${MESSAGES.crl}`); continue; }
      const der = fromBase64(b.body.replace(/^[A-Za-z-]+:.*$/gm, ""));
      if (!der) { out.skipped.push(`${where}: The text between the BEGIN and END lines is damaged, or part of it is missing.`); continue; }
      const shape = shapeOf(der);
      if (shape === "private-key" || shape === "pkcs12") return problem(shape);
      decodeDer(der, out, where);
    }
  } else {
    // a BEGIN line with no END line: the usual slip is that the last line was not copied
    if (/-----BEGIN [A-Z0-9 ]{1,60}-----/.test(text)) return { certs: [], skipped: [], problem: { kind: "damaged", message: "The text has a BEGIN line but no END line, so part of it is missing. Copy everything up to and including the END CERTIFICATE line." } };
    const der = fromHex(text) || fromBase64(text);
    if (!der) return problem("not-certificate");
    const shape = shapeOf(der);
    if (shape === "private-key" || shape === "pkcs12" || shape === "csr" || shape === "crl") return problem(shape);
    if (shape === "unknown") return problem("not-certificate");
    decodeDer(der, out, "The text");
  }
  if (!out.certs.length) {
    const first = out.skipped[0];
    return { certs: [], skipped: out.skipped, problem: { kind: "damaged", message: first ? first.replace(/^(Block \d+|The text): /, "") : MESSAGES["not-certificate"] } };
  }
  return out;
}

/** Read a file's bytes: binary DER, a .p7b bundle, or a text file with PEM in it. */
export function parseBytes(bytes: Uint8Array): Parsed {
  if (!bytes.length) return { certs: [], skipped: [], problem: { kind: "empty", message: "That file is empty." } };
  if (bytes.length > MAX_INPUT) return problem("too-big");
  if (bytes[0] === 0x30) {
    // binary DER: one certificate, or a .p7b bundle
    const shape = shapeOf(bytes);
    if (shape === "private-key" || shape === "pkcs12" || shape === "csr" || shape === "crl") return problem(shape);
    if (shape === "certificate" || shape === "pkcs7") {
      const out: Parsed = { certs: [], skipped: [] };
      try { decodeDer(bytes, out, "The file"); } catch (err) { out.skipped.push(`The file: ${err instanceof Error ? err.message : "could not be read"}`); }
      if (out.certs.length) return out;
      return { certs: [], skipped: out.skipped, problem: { kind: "damaged", message: (out.skipped[0] || MESSAGES["not-certificate"]).replace(/^The file: /, "") } };
    }
  }
  let text = "";
  for (let i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
  return parseText(text);
}

/* ---------------- fingerprints and signature checks (WebCrypto) ---------------- */

const subtle = (): SubtleCrypto | null => (typeof crypto !== "undefined" && crypto.subtle ? crypto.subtle : null);
// A copy in a buffer of its own: WebCrypto takes whole buffers, and these arrays are views into the pasted data.
const own = (x: Uint8Array): ArrayBuffer => { const c = new Uint8Array(x.length); c.set(x); return c.buffer; };

export async function fingerprint(c: Cert, hash: "SHA-256" | "SHA-1"): Promise<string> {
  const s = subtle();
  if (!s) return "";
  try { return hex(new Uint8Array(await s.digest(hash, own(c.der)))); } catch { return ""; }
}

export type SigCheck = { state: "ok" | "bad" | "unchecked"; why: string };

/** Turn an ECDSA signature from its certificate form (two DER integers) into the fixed-width form WebCrypto wants. */
function ecdsaRaw(sig: Uint8Array, size: number): Uint8Array | null {
  try {
    const seq = tlv(sig, 0, sig.length);
    const k = kids(sig, seq);
    if (!uni(seq, SEQ) || k.length !== 2 || !uni(k[0], INT) || !uni(k[1], INT)) return null;
    const out = new Uint8Array(size * 2);
    for (let i = 0; i < 2; i++) {
      const v = stripZeros(sig.subarray(k[i].body, k[i].end));
      if (v.length > size) return null;
      out.set(v, size * (i + 1) - v.length);
    }
    return out;
  } catch { return null; }
}

/** Check that `issuer`'s public key made the signature on `cert`. Only says "ok" or "bad" when it really checked. */
export async function checkSignature(cert: Cert, issuer: Cert): Promise<SigCheck> {
  const s = subtle();
  if (!s) return { state: "unchecked", why: "This window cannot check signatures." };
  const alg = cert.sig;
  const usable = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"].includes(alg.hash);
  const wrongKind: SigCheck = { state: "bad", why: "This issuer's key is a different kind of key from the one that made the signature." };
  if (alg.family === "RSA" && usable && issuer.spki.family !== "RSA") return wrongKind;
  if (alg.family === "ECDSA" && usable && issuer.spki.family !== "EC") return wrongKind;
  if (alg.family === "ECDSA" && usable && !["P-256", "P-384", "P-521"].includes(issuer.spki.curve)) return { state: "unchecked", why: `The app does not check signatures made with a ${issuer.spki.curve || "key on this curve"} key.` };
  try {
    if (alg.family === "RSA" && usable && issuer.spki.family === "RSA") {
      const key = await s.importKey("spki", own(issuer.spki.der), { name: "RSASSA-PKCS1-v1_5", hash: alg.hash }, false, ["verify"]);
      const ok = await s.verify("RSASSA-PKCS1-v1_5", key, own(cert.signature), own(cert.tbs));
      return ok ? { state: "ok", why: "" } : { state: "bad", why: "The signature does not match this issuer's key." };
    }
    if (alg.family === "ECDSA" && usable && issuer.spki.family === "EC" && ["P-256", "P-384", "P-521"].includes(issuer.spki.curve)) {
      const size = issuer.spki.curve === "P-256" ? 32 : issuer.spki.curve === "P-384" ? 48 : 66;
      const raw = ecdsaRaw(cert.signature, size);
      if (!raw) return { state: "bad", why: "The signature is not built the way an ECDSA signature is built." };
      const key = await s.importKey("spki", own(issuer.spki.der), { name: "ECDSA", namedCurve: issuer.spki.curve }, false, ["verify"]);
      const ok = await s.verify({ name: "ECDSA", hash: alg.hash }, key, own(raw), own(cert.tbs));
      return ok ? { state: "ok", why: "" } : { state: "bad", why: "The signature does not match this issuer's key." };
    }
    if (alg.name === "Ed25519" && issuer.spki.name === "Ed25519") {
      const key = await s.importKey("spki", own(issuer.spki.der), { name: "Ed25519" }, false, ["verify"]);
      const ok = await s.verify({ name: "Ed25519" }, key, own(cert.signature), own(cert.tbs));
      return ok ? { state: "ok", why: "" } : { state: "bad", why: "The signature does not match this issuer's key." };
    }
  } catch {
    return { state: "unchecked", why: "This window could not check this signature." };
  }
  return { state: "unchecked", why: `The app does not check ${alg.name} signatures.` };
}

export type Link = { issuer: number | null; check: SigCheck };

/** For each certificate: which of the others issued it (by name, then by key identifier), and whether the signature checks out. */
export async function linkChain(certs: Cert[]): Promise<Link[]> {
  const out: Link[] = [];
  for (let i = 0; i < certs.length; i++) {
    const c = certs[i];
    const byName = certs.map((x, j) => j).filter(j => sameBytes(certs[j].subject.raw, c.issuer.raw));
    let found: number | null = null;
    let check: SigCheck = { state: "unchecked", why: "The certificate that issued this one is not in what you pasted." };
    // Try the candidates whose key identifier matches first; a renewed CA can share a name with its older certificate.
    const ordered = [...byName.filter(j => c.aki && certs[j].ski === c.aki), ...byName.filter(j => !(c.aki && certs[j].ski === c.aki))];
    for (const j of ordered) {
      const r = await checkSignature(c, certs[j]);
      if (found === null || r.state === "ok") { found = j; check = r; }
      if (r.state === "ok") break;
    }
    out.push({ issuer: found, check });
  }
  return out;
}
