// A map section (2026-12-12): Google's free map embed, which needs no key or account, and a
// directions link that opens Google Maps (the phone's maps app on most phones).

export function mapEmbed(address: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(address.trim())}&output=embed`;
}

export function mapLink(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

export const mapHosts = ["https://www.google.com"];
