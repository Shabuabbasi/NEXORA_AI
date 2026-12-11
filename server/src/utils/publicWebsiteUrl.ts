import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { AppError } from "./AppError.js";

type LookupAddress = { address: string; family: number };
type Lookup = (hostname: string) => Promise<LookupAddress[]>;

const privateHostSuffixes = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".home.arpa",
  ".corp",
  ".test",
  ".invalid",
];

function isPublicIpv4(address: string): boolean {
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }

  const [a, b, c] = octets;
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  );
}

function ipv6ToBigInt(address: string): bigint | null {
  if (address.includes(".")) return null;

  const halves = address.toLowerCase().split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;

  const groups = [...left, ...Array(Math.max(missing, 0)).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((group) => !/^[\da-f]{1,4}$/.test(group))) return null;
  return groups.reduce((result, group) => (result << 16n) | BigInt(`0x${group}`), 0n);
}

function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return isPublicIpv4(address);
  if (family !== 6) return false;

  const value = ipv6ToBigInt(address);
  if (value === null) return false;
  const prefix = value >> 125n;
  const isGlobalUnicast = prefix === 1n;
  const firstGroup = Number((value >> 112n) & 0xffffn);
  const secondGroup = Number((value >> 96n) & 0xffffn);
  const isDocumentation = value >> 96n === 0x20010db8n;
  const isTransitionOrSpecial =
    value >> 112n === 0x2002n ||
    (firstGroup === 0x2001 && secondGroup <= 0x01ff) ||
    (firstGroup === 0x3fff && secondGroup <= 0x0fff);
  return isGlobalUnicast && !isDocumentation && !isTransitionOrSpecial;
}

export async function validatePublicWebsiteUrl(
  value: string,
  resolver: Lookup = async (hostname) =>
    (await lookup(hostname, { all: true, verbatim: true })) as LookupAddress[]
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(400, "A valid website URL is required", "INVALID_WEBSITE_URL");
  }

  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new AppError(400, "Only public HTTP or HTTPS website URLs are allowed", "INVALID_WEBSITE_URL");
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    !hostname.includes(".") ||
    privateHostSuffixes.some((suffix) => hostname.endsWith(suffix)) ||
    isIP(hostname) !== 0
  ) {
    throw new AppError(400, "Private and local website addresses are not allowed", "PRIVATE_WEBSITE_URL");
  }

  let addresses: LookupAddress[];
  try {
    addresses = await resolver(hostname);
  } catch {
    throw new AppError(400, "The website hostname could not be resolved", "WEBSITE_DNS_FAILED");
  }

  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new AppError(400, "Private and local website addresses are not allowed", "PRIVATE_WEBSITE_URL");
  }

  return url;
}
