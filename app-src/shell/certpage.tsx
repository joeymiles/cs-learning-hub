/* Decode a certificate. The reader pastes a real certificate (or opens a file); the page decodes it in this
   window, says in plain words what each field means, points out what stands out, and links every part to the lesson
   that explains it. Lesson 4 teaches the anatomy from a made-up example; this page applies it to the reader's own.
   Nothing is sent anywhere and nothing is saved: decoding is shell/x509.ts, which has no network or storage code.
   The lesson links are app-src/content/certlinks.json (checked by tooling/validate_data.py). */
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, MouseEvent } from "react";
import { Page, Section, Text, Callout, Button, Fold, NumberedList, Marked } from "../kit";
import { go } from "./nav";
import { parseText, parseBytes, linkChain, fingerprint, hex } from "./x509";
import type { Cert, Parsed, Link, Ext } from "./x509";
import LINKS from "../content/certlinks.json";
import { SAMPLE_CHAIN } from "../content/samplecert";
import { takeCert } from "./certhand";
import { useNow } from "./clock";

type LessonLink = { n: number; s: string; f: string[]; label: string };
const LINK_TABLE = (LINKS as unknown as { links: Record<string, LessonLink> }).links;
const hrefOf = (l: LessonLink) => `#/lesson/${l.n}?s=${l.s}` + (l.f.length ? `&f=${l.f.join(",")}` : "");

function Lesson({ id }: { id?: string }) {
  const l = id ? LINK_TABLE[id] : undefined;
  if (!l) return null;
  const href = hrefOf(l);
  const follow = (e: MouseEvent) => { if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(href); };
  return <a className="cert-lesson" href={href} onClick={follow}>{l.label}</a>;
}

const DAY = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");
const fmtDay = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const fmtTime = (d: Date) => `${fmtDay(d)}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
const lifeDays = (c: Cert) => Math.round((c.notAfter.getTime() - c.notBefore.getTime()) / DAY);
// n is a number of whole days of 24 hours, counted from this moment, not a number of calendar days. With 0, less
// than a day is left or has passed, and the end may fall on the next calendar day or the one before. So the words do
// not say "today": beside tomorrow's date they would contradict the page.
const expiredWord = (n: number) => (n === 0 ? "Expired less than a day ago" : `Expired ${days(n)} ago`);
const leftWord = (n: number) => (n === 0 ? "Less than a day left" : `${days(n)} left`);

const TLS_POLICY = ["2.23.140.1.2.1", "2.23.140.1.2.2", "2.23.140.1.2.3", "2.23.140.1.1"];
const hasEku = (c: Cert, oid: string) => c.eku.some(e => e.oid === oid);
const SERVER = "1.3.6.1.5.5.7.3.1", CLIENT = "1.3.6.1.5.5.7.3.2", CODE = "1.3.6.1.5.5.7.3.3", EMAIL = "1.3.6.1.5.5.7.3.4", STAMP = "1.3.6.1.5.5.7.3.8", OCSP_SIGN = "1.3.6.1.5.5.7.3.9";
/** A public TLS server certificate: it carries one of the four CA/Browser Forum TLS policy identifiers. */
const isPublicTls = (c: Cert) => !c.isCa && c.policies.some(p => TLS_POLICY.includes(p.oid));
/** Any CA/Browser Forum policy at all (TLS, code signing, S/MIME): a publicly trusted certificate of some kind. */
const hasForumPolicy = (c: Cert) => c.policies.some(p => p.oid.startsWith("2.23.140.1."));
const isLeaf = (c: Cert) => !c.isCa;

/** The longest a public TLS certificate may last, by the day it was issued (CS 11). */
function publicLimit(issued: Date): number | null {
  const t = issued.getTime();
  if (t >= Date.UTC(2029, 2, 15)) return 47;
  if (t >= Date.UTC(2027, 2, 15)) return 100;
  if (t >= Date.UTC(2026, 2, 15)) return 200;
  if (t >= Date.UTC(2020, 8, 1)) return 398;
  return null;
}

function kindOf(c: Cert): string {
  if (c.poison) return "Precertificate";
  if (c.isCa && c.selfIssued) return "Root CA certificate";
  if (c.isCa) return "Intermediate (issuing) CA certificate";
  if (c.selfIssued) return "Self-signed certificate";
  if (hasEku(c, SERVER)) return hasEku(c, CLIENT) ? "TLS server and client certificate" : "TLS server certificate";
  // the specific purposes come before clientAuth, which S/MIME and Windows user certificates often carry as well
  if (hasEku(c, CODE)) return "Code-signing certificate";
  if (hasEku(c, EMAIL)) return hasEku(c, CLIENT) ? "S/MIME email and client certificate" : "S/MIME email certificate";
  if (hasEku(c, OCSP_SIGN)) return "OCSP signing certificate";
  if (hasEku(c, STAMP)) return "Time-stamping certificate";
  if (hasEku(c, CLIENT)) return "TLS client certificate";
  return "End-entity (leaf) certificate";
}
const roleOf = (c: Cert) => (c.poison ? "Precertificate" : c.isCa && c.selfIssued ? "Root" : c.isCa ? "Intermediate" : c.selfIssued ? "Self-signed" : "Leaf");
const nameOf = (c: Cert) => c.subject.cn || (c.san[0] && c.san[0].value) || c.subject.org || c.subject.text || "(no name)";
const issuerName = (c: Cert) => c.issuer.cn || c.issuer.org || c.issuer.text || "(no name)";

/* ---------------- what stands out ---------------- */

type Tone = "danger" | "warning" | "success" | "info";
type Finding = { tone: Tone; head: string; text: string; link?: string };

function findingsFor(c: Cert, now: number, sample: boolean): Finding[] {
  const out: Finding[] = [];
  const nb = c.notBefore.getTime(), na = c.notAfter.getTime();
  const life = lifeDays(c);
  const limitNow = publicLimit(new Date(now)) || 200;
  if (c.poison) out.push({ tone: "warning", head: "This is a precertificate", text: "A CA makes it for the Certificate Transparency logs before it issues the real certificate. It carries a poison extension so that no client accepts it, and it has no timestamps yet: the logs return those for the final certificate. Ask for the final certificate instead.", link: "ctPoison" });
  if (c.innerSigOid !== c.sig.oid) out.push({ tone: "danger", head: "It names two different signature algorithms", text: "The algorithm written inside the signed part and the one written beside the signature must be the same. Clients reject a certificate where they differ." });
  if (now < nb) out.push({ tone: "danger", head: "Not valid yet", text: `It becomes valid on ${fmtTime(c.notBefore)}. A client with a correct clock rejects it until then. If the certificate is right and one client still says this, check that client's clock.`, link: "validity" });
  else if (now > na) out.push({ tone: "danger", head: expiredWord(Math.floor((now - na) / DAY)), text: `It expired on ${fmtTime(c.notAfter)}. Clients reject an expired certificate. The fix is to issue and install a new one.`, link: "expiry" });
  else {
    const left = Math.floor((na - now) / DAY);
    out.push(left <= 30
      ? { tone: "warning", head: left === 0 ? "Expires in less than a day" : `Expires in ${days(left)}`, text: `It expires on ${fmtTime(c.notAfter)}. Its replacement should be issued and installed before then.`, link: "expiry" }
      : { tone: "success", head: "Valid today", text: `${days(left)} left of ${days(life)}. It expires on ${fmtTime(c.notAfter)}.`, link: "validity" });
  }
  if (isLeaf(c) && !c.selfIssued && !c.poison) {
    const publicTls = isPublicTls(c);
    const limit = publicTls ? publicLimit(c.notBefore) : null;
    const serverUse = hasEku(c, SERVER) || !c.eku.length;
    if (publicTls && limit !== null) {
      const over = (na - nb + 1000) / DAY > limit + 0.01;
      out.push(over
        ? { tone: "warning", head: `Lifetime ${days(life)}: longer than the public limit`, text: `It was issued on ${fmtDay(c.notBefore)}, when a public TLS certificate could last at most ${limit} days.`, link: "lifetime" }
        : { tone: "info", head: `Lifetime ${days(life)}`, text: `It was issued on ${fmtDay(c.notBefore)}, when a public TLS certificate could last at most ${limit} days. The limit is 200 days for certificates issued from 15 Mar 2026, 100 days from 15 Mar 2027 and 47 days from 15 Mar 2029.`, link: "lifetime" });
    } else if (!publicTls && serverUse && !hasForumPolicy(c)) {
      out.push({ tone: "info", head: `Lifetime ${days(life)}`, text: `It carries no public TLS policy identifier, so it looks like a private or internal certificate. The public limit (${limitNow} days today) does not bind a private CA, which sets its own lifetimes.`, link: "lifetime" });
    } else if (!publicTls) {
      out.push({ tone: "info", head: `Lifetime ${days(life)}`, text: "The 200, 100 and 47-day limits are for public TLS server certificates. They do not apply to this kind of certificate.", link: "lifetime" });
    }
    const hostNames = c.san.filter(n => n.type === "DNS" || n.type === "IP");
    if (!hostNames.length && hasEku(c, SERVER)) {
      out.push(c.san.length
        ? { tone: "danger", head: "No host name in the Subject Alternative Name list", text: "The list holds other kinds of name only. A browser matches the host name against the DNS names and IP addresses in this list and ignores the Common Name, so it rejects this certificate for every host.", link: "names" }
        : { tone: "danger", head: "No Subject Alternative Name", text: "Browsers match the host name against the Subject Alternative Name list and ignore the Common Name. With no name in that list, a browser rejects this certificate for every host.", link: "names" });
    } else if (!hostNames.length && !c.eku.length) {
      out.push({ tone: "info", head: "No host name in the Subject Alternative Name list", text: "That matters only if this certificate is used on a server: browsers match the host name against that list and ignore the Common Name.", link: "names" });
    }
    const wild = hostNames.find(n => n.value.startsWith("*."));
    if (wild) out.push({ tone: "info", head: "It has a wildcard name", text: `${wild.value} covers exactly one label. A host one level down matches; a host two levels down does not, and neither does ${wild.value.slice(2)} itself unless it is listed too.`, link: "subjectAltName" });
    if (publicTls) {
      const level = c.policies.find(p => TLS_POLICY.includes(p.oid));
      if (level && level.oid.endsWith(".2.1")) out.push({ tone: "info", head: "Domain Validated (DV)", text: "The CA checked control of the domain and nothing else. The certificate does not say who runs the site.", link: "certificatePolicies" });
      else if (level && level.oid.endsWith(".2.2")) out.push({ tone: "info", head: "Organization Validated (OV)", text: "The CA checked control of the domain and also the organization named in the Subject.", link: "certificatePolicies" });
      else if (level && level.oid === "2.23.140.1.1") out.push({ tone: "info", head: "Extended Validation (EV)", text: "The strictest checks on the organization. Browsers have shown EV the same as DV since 2019; the details are only in the certificate viewer.", link: "certificatePolicies" });
      out.push(c.scts.length
        ? { tone: "success", head: "Certificate Transparency timestamps", text: `${c.scts.length} log${c.scts.length === 1 ? "" : "s"} gave a signed promise to publish it. Browsers require these timestamps for public TLS certificates.`, link: "sctList" }
        : { tone: "warning", head: "No Certificate Transparency timestamps", text: "Browsers require them for public TLS certificates. Unless the server supplies them another way, which is rare, a browser rejects this one." + (sample ? " The sample was made for this app and was never logged." : ""), link: "sctList" });
    }
    if (hasEku(c, CLIENT) && publicTls) out.push({ tone: "warning", head: "It carries clientAuth", text: "Public CAs are removing the clientAuth purpose. Chrome's root program requires public TLS certificates issued on or after 15 Mar 2027 to be for serverAuth only, so a renewal can come back without it. Client certificates for mutual TLS belong in a private or dedicated PKI.", link: "clientauth" });
    else if (hasEku(c, SERVER) && !hasEku(c, CLIENT)) out.push({ tone: "info", head: "For servers only", text: "Its only TLS purpose is serverAuth. A partner that asks for a client certificate in mutual TLS will reject it.", link: "clientauth" });
    if (!c.ocsp.length && c.crl.length) out.push(publicTls
      ? { tone: "info", head: "No OCSP address", text: "That is normal now. OCSP is optional for public CAs, and Let's Encrypt dropped the OCSP address from its certificates on 7 May 2025. A client that checks revocation fetches the CRL.", link: "ocsp-moving" }
      : { tone: "info", head: "No OCSP address", text: "The certificate names a CRL address and no OCSP address, so a client that checks revocation fetches the CRL.", link: "crlDistributionPoints" });
    if (c.mustStaple) out.push({ tone: "info", head: "OCSP Must-Staple", text: "Clients are told to refuse the connection unless the server staples a fresh OCSP answer. Few certificates ask for this.", link: "tlsFeature" });
  }
  if (c.spki.family === "RSA" && c.spki.bits > 0 && c.spki.bits < 2048) out.push({ tone: "danger", head: `Weak key: RSA ${c.spki.bits}-bit`, text: "Public TLS needs an RSA key of at least 2048 bits. Smaller sizes are retired.", link: "key-rsa-weak" });
  if (c.spki.family === "ML-DSA") out.push({ tone: "info", head: `Post-quantum key: ${c.spki.name}`, text: "ML-DSA keys and signatures are much larger than RSA or elliptic-curve ones, which is the size problem lesson 21 explains.", link: "key-pq" });
  if (c.spki.family === "SLH-DSA") out.push({ tone: "info", head: `Post-quantum key: ${c.spki.name}`, text: "The public key is small, but an SLH-DSA signature is thousands of bytes, which is the size problem lesson 21 explains.", link: "key-pq" });
  if (!c.selfIssued && (c.sig.hash === "SHA-1" || c.sig.hash === "MD5" || c.sig.hash === "MD2")) out.push({ tone: "danger", head: `Signed with ${c.sig.hash}`, text: `${c.sig.hash} is broken for collisions. Public CAs stopped signing TLS certificates with it years ago, and clients reject such a signature.`, link: "sha1" });
  if (c.isCa && !c.selfIssued && !c.poison) out.push({ tone: "info", head: "An intermediate (issuing) CA", text: "A CA above it signed this certificate, and its own key signs the certificates below it. The root stays offline; intermediates do the daily issuing.", link: "intermediate" });
  if (/X9 Financial PKI/i.test(c.issuer.text) || /X9 Financial PKI/i.test(c.subject.text)) out.push({ tone: "info", head: "From the X9 Financial PKI", text: "The format is ordinary X.509. What differs is the rule book: client authentication and multi-year validity are allowed, wildcards are not, and the roots are installed on purpose instead of arriving with a browser.", link: "x9" });
  if (c.isCa && c.selfIssued) out.push({ tone: "info", head: "Trusted only where it is installed", text: "A root signs itself, so its signature proves nothing to a stranger. A client trusts it because it is in that client's trust store.", link: "root" });
  if (!c.isCa && c.selfIssued) out.push({ tone: "warning", head: "Self-signed", text: "It is its own issuer and no CA vouches for it. A client trusts it only if someone installed this exact certificate in its trust store.", link: "root" });
  if (c.template) out.push({ tone: "info", head: "It names a Microsoft certificate template", text: `Template ${c.template}. Microsoft's CA software (ADCS) writes this into what it issues. The template is the recipe that sets validity, key size, purposes and who may enroll.`, link: "msTemplate" });
  return out;
}

/* ---------------- every field ---------------- */

type Row = { name: string; value: string[]; mean: string; link?: string; tag?: string };

const EXT_INFO: Record<string, { mean: string; link?: string }> = {
  basicConstraints: { mean: "Says whether this certificate may sign other certificates. A leaf says CA: no, which stops it acting as a CA.", link: "basicConstraints" },
  keyUsage: { mean: "The low-level things the key may do. A CA certificate has keyCertSign and cRLSign; a TLS server key needs digitalSignature.", link: "keyUsage" },
  extKeyUsage: { mean: "The purposes the certificate may be used for. A server needs serverAuth; the client side of mutual TLS needs clientAuth.", link: "extKeyUsage" },
  subjectAltName: { mean: "The names the certificate is valid for. The host a client connects to must match one entry here.", link: "subjectAltName" },
  subjectKeyIdentifier: { mean: "A short hash that identifies this certificate's own key.", link: "keyIdentifiers" },
  authorityKeyIdentifier: { mean: "A short hash that identifies the issuer's key. It helps a client pick the right issuing certificate when it builds the chain.", link: "keyIdentifiers" },
  crlDistributionPoints: { mean: "Where to fetch the CA's certificate revocation list (CRL).", link: "crlDistributionPoints" },
  authorityInfoAccess: { mean: "CA Issuers is where to download the issuer's certificate, which lets a browser fetch a missing intermediate. OCSP, when present, is where to ask about this one certificate.", link: "authorityInfoAccess" },
  certificatePolicies: { mean: "Identifiers that say under which policy, and at which validation level, the certificate was issued.", link: "certificatePolicies" },
  sctList: { mean: "Each timestamp is a Certificate Transparency log's signed promise to add this certificate to its public log.", link: "sctList" },
  ctPoison: { mean: "Marks a precertificate: it can be logged in Certificate Transparency and can never be used as a real certificate.", link: "ctPoison" },
  tlsFeature: { mean: "OCSP Must-Staple: clients are told to hard-fail unless the server staples an OCSP answer.", link: "tlsFeature" },
  msTemplate: { mean: "Names the Microsoft ADCS certificate template this certificate was issued from.", link: "msTemplate" },
  msTemplateName: { mean: "Names the Microsoft ADCS certificate template this certificate was issued from.", link: "msTemplate" },
  msSid: { mean: "Holds the Active Directory account's security identifier. Domain controllers use it for strong certificate mapping.", link: "msSid" },
  msAppPolicies: { mean: "Microsoft's own list of purposes. It repeats the Extended Key Usage for Windows clients.", link: "msTemplate" },
  msCaVersion: { mean: "Counts how many times this Microsoft CA has renewed its own certificate and key." },
  msPrevCaHash: { mean: "A hash of this Microsoft CA's previous certificate, written when the CA certificate was renewed." },
  nameConstraints: { mean: "Limits the names that certificates below this CA may carry. No lesson covers it yet." },
  issuerAltName: { mean: "Other names for the issuer. Rarely used." },
  freshestCrl: { mean: "Where to fetch the delta CRL, a short list of changes since the last full CRL.", link: "crlDistributionPoints" },
  subjectInfoAccess: { mean: "Where to find what this certificate's subject publishes. On a CA certificate that is usually where the certificates it issued are kept." },
  ocspNoCheck: { mean: "Found on OCSP signing certificates: a client should not ask about the revocation of the responder's own certificate." },
  policyConstraints: { mean: "A CA certificate's limits on how policies apply further down the chain." },
  policyMappings: { mean: "On a CA certificate: says which of the issuer's policies count as equal to which of this CA's own." },
  inhibitAnyPolicy: { mean: "A CA certificate's limit on the use of the catch-all anyPolicy further down the chain." },
  privateKeyUsagePeriod: { mean: "A period in which the private key may be used to sign. It can be shorter than the certificate's validity." },
  subjectDirectoryAttributes: { mean: "Extra attributes of the subject, such as nationality. Rarely used." },
  qcStatements: { mean: "Statements that mark an EU qualified certificate, for example that the private key is kept in a qualified signature device." },
  cabfOrgId: { mean: "A registration number for the organization, in a form the CA/Browser Forum defined. Used in some EU certificates." },
  altPublicKey: { mean: "A second public key, usually a post-quantum one, carried beside the main key in a hybrid certificate." },
  altSigAlg: { mean: "The algorithm of a second signature, usually a post-quantum one, in a hybrid certificate." },
  altSigValue: { mean: "A second signature, usually a post-quantum one, in a hybrid certificate." },
  nsComment: { mean: "A free-text note. Old tools add it; nothing reads it." },
  nsCertType: { mean: "An old Netscape way to state purposes. Extended Key Usage replaced it." },
};
const UNKNOWN_EXT = "The app does not know this extension. Its identifier (OID) is shown so you can look it up.";
const UNEXPLAINED_EXT = "The app knows this extension's name but does not explain it yet. Its identifier (OID) is shown so you can look it up.";

function sigMeaning(c: Cert): string {
  const s = c.sig;
  if (s.family === "RSA") return `How the CA signed this certificate: an RSA signature over a ${s.hash} hash.`;
  if (s.family === "ECDSA") return `How the CA signed this certificate: an ECDSA (elliptic-curve) signature over a ${s.hash} hash.`;
  if (s.family === "RSA-PSS") return "How the CA signed this certificate: an RSA signature with the newer PSS padding.";
  if (s.family === "EdDSA") return "How the CA signed this certificate: an EdDSA signature. Not allowed in publicly trusted TLS certificates.";
  if (s.family === "DSA") return `How the CA signed this certificate: a DSA signature over a ${s.hash} hash. DSA is retired.`;
  if (s.family === "ML-DSA" || s.family === "SLH-DSA") return "How the CA signed this certificate: a post-quantum signature.";
  return "How the CA signed this certificate. The app does not know this algorithm by name.";
}

function keyRow(c: Cert): Row {
  const k = c.spki;
  const never = " The matching private key is never in a certificate.";
  if (k.family === "RSA") return { name: "Public key", value: [k.label, ...(k.exponent ? [`Public exponent ${k.exponent}`] : [])], mean: "The public half of the key pair. An RSA key's size is the length of its modulus." + (k.bits === 2048 ? " 2048 bits is about 112-bit strength and the minimum for public TLS." : "") + never, link: "key-rsa" };
  if (k.family === "EC") return { name: "Public key", value: [k.label], mean: "The public half of the key pair, on a named elliptic curve." + (k.curve === "P-256" ? " P-256 gives about 128-bit strength with a far smaller key than RSA." : k.curve === "P-384" ? " P-384 gives about 192-bit strength." : "") + never, link: "key-ec" };
  if (k.family === "EdDSA") return { name: "Public key", value: [k.label], mean: `The public half of the key pair. ${k.name} is an EdDSA key` + (k.name === "Ed25519" ? ": common for SSH, not allowed in publicly trusted TLS certificates." : ", not allowed in publicly trusted TLS certificates.") + never, link: "key-ed" };
  if (k.family === "ML-DSA" || k.family === "SLH-DSA" || k.family === "ML-KEM") return { name: "Public key", value: [k.label, `${k.bits / 8} bytes`], mean: "A post-quantum public key." + never, link: "key-pq" };
  return { name: "Public key", value: [k.label], mean: "The public half of the key pair." + never, link: "key-strength" };
}

/** The rows in the order a certificate holds them, which is also the order of lesson 4's certificate. */
function rowsFor(c: Cert, prints: { sha256: string; sha1: string }): Row[] {
  const rows: Row[] = [
    { name: "Version", value: [`v${c.version}`], mean: "Almost every certificate is version 3, the version that allows extensions.", link: "version" },
    { name: "Serial number", value: [c.serial], mean: "A number the issuing CA gives to this certificate alone. CRLs and OCSP refer to a certificate by its serial.", link: "serial" },
    { name: "Signature algorithm", value: [c.sig.name], mean: sigMeaning(c), link: "sigalg" },
    { name: "Issuer", value: [c.issuer.text || "(empty)"], mean: "Who signed the certificate. It must match the Subject of the next certificate up the chain.", link: "issuer" },
    { name: "Validity", value: [`Not before: ${fmtTime(c.notBefore)}`, `Not after: ${fmtTime(c.notAfter)}`, `${days(lifeDays(c))} in all`], mean: "The life window. The certificate is valid only between these two moments.", link: "validity" },
    { name: "Subject", value: [c.subject.text || "(empty)"], mean: "Who the certificate identifies. For a website, browsers ignore the Common Name (CN) and use the Subject Alternative Name list.", link: "subject" },
    keyRow(c),
  ];
  for (const e of c.extensions as Ext[]) {
    const info = EXT_INFO[e.kind];
    rows.push({ name: e.name, value: info ? e.lines : [e.oid, ...e.lines], mean: info ? info.mean : e.kind === "unknown" ? UNKNOWN_EXT : UNEXPLAINED_EXT, link: info ? info.link : undefined, tag: e.critical ? "critical" : undefined });
  }
  rows.push({ name: "CA signature", value: [`${c.signature.length} bytes`, hex(c.signature.subarray(0, 12)) + " …"], mean: "The issuer's signature over everything above. Change one bit of the certificate and validation fails.", link: "signature" });
  if (prints.sha256) rows.push({ name: "Fingerprint", value: [`SHA-256 ${prints.sha256}`, ...(prints.sha1 ? [`SHA-1 ${prints.sha1}`] : [])], mean: "A hash of the whole certificate, also called a thumbprint. It is not a field of the certificate: tools work it out to name this exact certificate.", link: "fingerprint" });
  return rows;
}

/* ---------------- the chain ---------------- */

/** Leaf first, then each issuer, following the links the page worked out. Certificates that fit nowhere keep their place at the end. */
function chainOrder(certs: Cert[], links: Link[] | null): number[] {
  if (!links || certs.length < 2) return certs.map((_, i) => i);
  const isIssuer = new Set(links.map((l, i) => (l.issuer !== null && l.issuer !== i ? l.issuer : -1)));
  const order: number[] = [];
  const walk = (start: number) => { let i: number | null = start; while (i !== null && !order.includes(i)) { order.push(i); const up: number | null = links[i].issuer; i = up === i ? null : up; } };
  // start from the leaves, so the page opens on a leaf even when its intermediate is missing and a root was given too
  certs.forEach((c, i) => { if (!isIssuer.has(i) && !c.isCa) walk(i); });
  certs.forEach((_, i) => { if (!isIssuer.has(i)) walk(i); });
  certs.forEach((_, i) => { if (!order.includes(i)) order.push(i); });
  return order;
}

/** asServed: the certificates were pasted as text, so their order can be the order a server sends them in. A file
    (above all a .p7b bundle) keeps its certificates in no meaningful order. */
function chainFindings(certs: Cert[], links: Link[] | null, order: number[], asServed: boolean): Finding[] {
  const out: Finding[] = [];
  if (certs.length === 1) {
    const c = certs[0];
    if (!c.selfIssued && !c.isCa && !c.poison) out.push({ tone: "info", head: "Only the leaf is here", text: "A server must send the intermediate certificate(s) as well. A browser may fetch a missing one from the CA Issuers address. Java, curl and many devices do not, and fail.", link: "chain" });
    return out;
  }
  if (asServed && order.some((v, i) => v !== i)) out.push({ tone: "warning", head: "Not in chain order", text: "A server should send the leaf first, then each certificate that signed the one before it. The list above is sorted that way; the certificates you gave were in a different order.", link: "chain" });
  if (certs.some(c => c.isCa && c.selfIssued)) out.push({ tone: "info", head: "The root is included", text: "A server sends the leaf and the intermediate(s), not the root. Each client uses its own copy of the root from its trust store.", link: "chain" });
  if (links) {
    certs.forEach((c, i) => {
      if (links[i].issuer !== null || c.selfIssued) return;
      if (c.isCa) { if (i === order[order.length - 1]) out.push({ tone: "info", head: "The chain stops before a root", text: `None of these certificates issued "${nameOf(c)}". That is expected when its issuer is a root: the client supplies the root from its trust store.`, link: "root" }); }
      else out.push({ tone: "warning", head: "An intermediate is missing", text: `The certificate that issued "${nameOf(c)}" is not among these. A server must send that intermediate along with the leaf.`, link: "chain" });
    });
  }
  return out;
}

// The two lessons a refused input points to.
const KEY_HELP = { link: "private-key" }, FORMAT_HELP = { link: "formats" };
const TONE_WORD: Record<Tone, string> = { danger: "Problem", warning: "Check", success: "Good", info: "Note" };

function FindingList({ items }: { items: Finding[] }) {
  return (
    <ul className="cert-findings">
      {items.map((f, i) => (
        <li key={i} className={"cert-finding " + f.tone}>
          <span className="cert-tone">{TONE_WORD[f.tone]}</span>
          <div><b>{f.head}. </b><Marked>{f.text}</Marked> <Lesson id={f.link} /></div>
        </li>
      ))}
    </ul>
  );
}

export function CertPage({ start }: { start?: string }) {
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [links, setLinks] = useState<Link[] | null>(null);
  const [prints, setPrints] = useState<{ sha256: string; sha1: string }[]>([]);
  const [sel, setSel] = useState(0);
  const [source, setSource] = useState("");
  const [sample, setSample] = useState(false);
  const [pasted, setPasted] = useState(false);
  const run = useRef(0);
  const file = useRef<HTMLInputElement>(null);
  // The moment the day counts are measured from: the present one, renewed while the page stays open (clock.ts).
  // Before, it was the moment the page was opened, for every certificate decoded after that.
  const now = useNow();

  const show = (p: Parsed, from: string, isSample: boolean, wasPasted: boolean) => {
    const my = ++run.current;
    setParsed(p); setLinks(null); setPrints([]); setSource(from); setSample(isSample); setPasted(wasPasted);
    setSel(0);
    if (!p.certs.length) return;
    // Open on the leaf: the certificate that none of the others was issued under.
    linkChain(p.certs).then(l => {
      if (run.current !== my) return;
      setLinks(l);
      setSel(chainOrder(p.certs, l)[0]);
    }).catch(() => {});
    Promise.all(p.certs.map(async c => ({ sha256: await fingerprint(c, "SHA-256"), sha1: await fingerprint(c, "SHA-1") }))).then(f => { if (run.current === my) setPrints(f); }).catch(() => {});
  };
  const unreadable: Parsed = { certs: [], skipped: [], problem: { kind: "damaged", message: "That could not be read as a certificate." } };
  const safely = (read: () => Parsed): Parsed => { try { return read(); } catch { return unreadable; } };
  const holdsKey = (p: Parsed) => !!p.problem && (p.problem.kind === "private-key" || p.problem.kind === "pkcs12");
  const explain = () => {
    const p = safely(() => parseText(text));
    if (holdsKey(p)) setText("");     // key material is not left in the box
    show(p, "what you pasted", false, true);
  };
  const useSample = () => { setText(SAMPLE_CHAIN); show(safely(() => parseText(SAMPLE_CHAIN)), "the sample", true, true); };
  const clear = () => { run.current++; setText(""); setParsed(null); setLinks(null); setPrints([]); setSource(""); setSample(false); setPasted(false); };
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 2_000_000) { show({ certs: [], skipped: [], problem: { kind: "too-big", message: "That file is too large to be a certificate." } }, "", false, false); return; }
    const reader = new FileReader();
    reader.onload = () => { setText(""); show(safely(() => parseBytes(new Uint8Array(reader.result as ArrayBuffer))), "the file you opened", false, false); };
    reader.onerror = () => { show({ certs: [], skipped: [], problem: { kind: "damaged", message: "The file could not be read." } }, "", false, false); };
    reader.readAsArrayBuffer(f);
  };
  // Opened from the Toolbox: with certificate text it handed over (kept in memory only), or asking for the sample.
  useEffect(() => {
    const handed = takeCert();
    if (handed) { setText(handed); show(safely(() => parseText(handed)), "the output you pasted in the Toolbox", false, true); }
    else if (start === "sample") useSample();
    return () => { run.current++; };
  }, []);

  const certs = parsed ? parsed.certs : [];
  const order = chainOrder(certs, links);
  const c = certs[sel];
  const link = links && c ? links[sel] : null;
  const found = c ? findingsFor(c, now, sample) : [];
  const chainNotes = certs.length ? chainFindings(certs, links, order, pasted && !(parsed && parsed.bundle)) : [];
  const na = c ? c.notAfter.getTime() : 0, nb = c ? c.notBefore.getTime() : 0;
  const pct = c ? Math.max(0, Math.min(100, ((now - nb) / Math.max(1, na - nb)) * 100)) : 0;
  const left = c ? Math.floor((na - now) / DAY) : 0;
  const todayWord = !c ? "" : now < nb ? "Not valid yet" : now > na ? expiredWord(Math.floor((now - na) / DAY)) : leftWord(left);
  const todayTone = !c ? "" : now < nb || now > na ? " bad" : left <= 30 ? " warn" : " ok";
  const sigWord = !link ? "Checking the signature…" : link.issuer === null ? "Its issuer is not among these certificates, so the signature was not checked" : link.check.state === "ok" ? (link.issuer === sel ? "It signed itself, and that signature checks out" : `Signature checks out against "${nameOf(certs[link.issuer])}"`) : link.check.state === "bad" ? `Signature does NOT match "${nameOf(certs[link.issuer])}"` : link.check.why;
  const problemKind = parsed && parsed.problem ? parsed.problem.kind : "";
  const problemLead = problemKind === "private-key" ? "That was a private key" : problemKind === "pkcs12" ? "That was a PKCS#12 file" : "Could not read a certificate";

  return (
    <Page title="Decode a certificate" width="wide" summary="Paste a real certificate and see every field decoded in plain words, with the lesson that explains it. Lesson 4 teaches the anatomy from a made-up example; this page applies it to yours.">
      <Section>
        <Callout tone="info" lead="It stays on this page">The certificate is decoded here, on this computer. It is not sent anywhere and it is not saved. A certificate is public, so it is safe to paste. A private key is not: never paste one, here or anywhere else.</Callout>
        <label className="cert-label" htmlFor="cert-input">Certificate text (the block that starts with BEGIN CERTIFICATE). A whole chain is fine.</label>
        <textarea id="cert-input" className="kit-field cert-input" spellCheck={false} autoComplete="off" rows={7} value={text} placeholder="Paste a certificate here" onChange={e => setText(e.target.value)} />
        <div className="cert-actions">
          <Button label="Decode it" variant="primary" disabled={!text.trim()} onClick={explain} />
          <button type="button" className="kit-btn kit-btn-quiet" id="btn-cert-file" onClick={() => file.current && file.current.click()}>Open a certificate file…</button>
          <button type="button" className="kit-btn kit-btn-quiet" id="btn-cert-sample" onClick={useSample}>Use the sample chain</button>
          {(text || parsed) && <button type="button" className="kit-btn kit-btn-quiet" id="btn-cert-clear" onClick={clear}>Clear</button>}
          <input ref={file} type="file" accept=".cer,.crt,.pem,.der,.p7b,.p7c,.txt" hidden onChange={onFile} />
        </div>
        <div aria-live="polite">
          {parsed && parsed.problem && <div id="cert-problem"><Callout tone={holdsKey(parsed) ? "danger" : "warning"} lead={problemLead}>{parsed.problem.message} <Lesson id={(holdsKey(parsed) ? KEY_HELP : FORMAT_HELP).link} /></Callout></div>}
          {parsed && !parsed.problem && parsed.skipped.length > 0 && <Callout tone="warning" lead="Some parts were left out">{parsed.skipped.join(" ")}</Callout>}
        </div>
        <Fold title="Where do I get a certificate to paste?" hint="three ways">
          <NumberedList items={[
            "From a browser: open the site, click the padlock or the site information button, open the certificate, and use Export or Copy to file. Choose the Base-64 or PEM format.",
            "From a terminal, for any server: `openssl s_client -connect www.example.com:443 -showcerts` prints the chain the server sends. Copy everything from the first BEGIN CERTIFICATE line to the last END CERTIFICATE line.",
            "From a file you already have: a .cer, .crt, .pem or .der file, or a .p7b bundle. Use Open a certificate file.",
          ]} />
          <Text>Do not open a .pfx or .p12 file: a file of that kind usually holds the private key as well. The page refuses it, but the safer habit is to export the certificate alone.</Text>
        </Fold>
      </Section>

      {c && (
        <>
          {sample && <Callout tone="info" lead="This is the sample">A chain made for this app: a leaf for a made-up shop, the CA that issued it and that CA's root. No real CA signed it. Its dates are fixed, so from 7 Jun 2027 (00:00 UTC) the page will show the leaf as expired; that is expected. Paste your own certificate to replace it.</Callout>}
          {certs.length > 1 && (
            <Section heading={`The chain in ${source}: ${certs.length} certificates`} id="cert-chain-section">
              <ol className="cert-chain" id="cert-chain">
                {order.map(i => {
                  const x = certs[i];
                  const l = links ? links[i] : null;
                  const state = !l ? "" : l.issuer === null ? "open" : l.check.state;
                  const by = !l ? "checking…" : l.issuer === null ? `issued by "${issuerName(x)}", which is not here` : l.issuer === i ? (l.check.state === "ok" ? "signs itself; the signature checks out" : l.check.state === "bad" ? "signs itself, but the signature does not check out" : `signs itself; ${l.check.why}`) : l.check.state === "ok" ? `signed by "${nameOf(certs[l.issuer])}"; the signature checks out` : l.check.state === "bad" ? `names "${nameOf(certs[l.issuer])}" as issuer, but the signature does not match its key` : `issued by "${nameOf(certs[l.issuer])}"; ${l.check.why}`;
                  return (
                    <li key={i}>
                      <button type="button" className={"cert-link" + (i === sel ? " on" : "")} aria-pressed={i === sel} data-cert={i} onClick={() => setSel(i)}>
                        <span className="cert-role">{roleOf(x)}</span>
                        <span className="cert-name">{nameOf(x)}</span>
                        <span className={"cert-by " + state}>{by}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {chainNotes.length > 0 && <FindingList items={chainNotes} />}
              <Text>The app checks each signature with the public key of the certificate that issued it, here on this page. It does not check your trust store, revocation or the host name: a browser does those.</Text>
            </Section>
          )}

          <Section heading={certs.length > 1 ? `${roleOf(c)}: ${nameOf(c)}` : nameOf(c)} id="cert-detail">
            <div className="cert-tiles" id="cert-tiles">
              <div className="tile"><div className="tile-label">This is a</div><div className="cert-big">{kindOf(c)}</div><div className="tile-detail">{c.san.length ? `${c.san.length} name${c.san.length === 1 ? "" : "s"} in the SAN list` : "No SAN list"}</div></div>
              <div className="tile"><div className="tile-label">Today</div><div className={"cert-big" + todayTone}>{todayWord}</div><div className="tile-detail">{`${fmtDay(c.notBefore)} to ${fmtDay(c.notAfter)}, ${days(lifeDays(c))}`}</div></div>
              <div className="tile"><div className="tile-label">Key</div><div className="cert-big">{c.spki.label}</div><div className="tile-detail">{`Signed with ${c.sig.name}`}</div></div>
              <div className="tile"><div className="tile-label">Issued by</div><div className="cert-big">{issuerName(c)}</div><div className="tile-detail" id="cert-sig">{sigWord}</div></div>
            </div>
            <div className="cert-life" aria-hidden="true">
              <div className="cert-life-bar"><div className={"cert-life-fill" + todayTone} style={{ width: `${pct}%` }} />{now >= nb && now <= na && <div className="cert-life-now" style={{ left: `${pct}%` }} />}</div>
              <div className="cert-life-ends"><span>{`Issued ${fmtDay(c.notBefore)}`}</span><span>{`Expires ${fmtDay(c.notAfter)}`}</span></div>
            </div>
            {/* Said once for every date on the page. It stands outside the bar, which a screen reader does not read. */}
            <p className="cert-utc" id="cert-utc">Dates and times are in UTC, as a certificate gives them. OpenSSL prints the same times as GMT. Days left and days ago are counted from now, 24 hours each.</p>
            {certs.length === 1 && chainNotes.length > 0 && <FindingList items={chainNotes} />}
          </Section>

          <Section heading="What stands out" id="cert-notes">
            <div id="cert-findings"><FindingList items={found} /></div>
          </Section>

          <Section heading="Every field" id="cert-every-field">
            <Text>In the order a certificate holds them, which is also the order lesson 4 shows: the core fields, then the extensions, then the CA's signature. The fingerprint at the end is worked out from the certificate. An extension marked critical must be understood by the client, or the client must reject the certificate.</Text>
            <div className="cert-fields" id="cert-fields" role="table" aria-label="Fields of the certificate">
              <div className="cert-row cert-head" role="row"><span role="columnheader">Field</span><span role="columnheader">In this certificate</span><span role="columnheader">What it means</span></div>
              {rowsFor(c, prints[sel] || { sha256: "", sha1: "" }).map((r, i) => (
                <div key={i} className="cert-row" role="row" data-field={r.name}>
                  <span role="cell" className="cert-fname">{r.name}{r.tag && <span className="cert-tag">{r.tag}</span>}</span>
                  <span role="cell" className="cert-fval">{r.value.map((v, k) => <span key={k}>{v}</span>)}</span>
                  <span role="cell" className="cert-fmean"><Marked>{r.mean}</Marked> <Lesson id={r.link} /></span>
                </div>
              ))}
            </div>
          </Section>
        </>
      )}
    </Page>
  );
}
