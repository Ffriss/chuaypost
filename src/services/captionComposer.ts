// Builds the final Facebook caption.
//
//   [AI body]              ← written by AI, contains NO prices/bids/dates
//   [facts block]          ← written by code from the user's numbers
//   [auction warning]      ← fixed text, auction only, never touched by AI
//   [hashtags]             ← only when the user turned them on
//
// Because every number comes from code, the AI cannot invent a price,
// starting bid, increment or closing time.
// (Imported with .ts extensions so Node's test runner can load it directly.)

import { formatThaiDateTime } from "../lib/datetime.ts";

export type PostType = "sale" | "auction";

export const POST_TYPE_LABELS: Record<PostType, string> = {
  sale: "ขายปกติ",
  auction: "ประมูล",
};

export const AUCTION_WARNING_TH = [
  "⚠️ กรุณาตรวจสอบรูปสินค้าอย่างละเอียดก่อนกดประมูล",
  "หากไม่แน่ใจ ยังไม่ได้ดูรูปให้ละเอียด ไม่สนใจสินค้า หรือยังไม่พร้อมประมูลด้วยเหตุผลใดก็ตาม กรุณาอย่ากดประมูล",
  "*ขอย้ำอีกครั้ง*",
].join("\n");

export const MAX_HASHTAGS = 15;

export type Measurements = { chest: number | null; length: number | null };

export type SaleTerms = { postType: "sale"; salePrice: number };
export type AuctionTerms = {
  postType: "auction";
  startingBid: number;
  bidIncrement: number;
  auctionEndsAt: Date | string;
};
export type PostTerms = SaleTerms | AuctionTerms;

export type ComposeInput = PostTerms & {
  body: string;
  measurements: Measurements;
  includeHashtags: boolean;
  hashtags: string[];
};

const formatNumber = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function buildFactsBlock(
  terms: PostTerms,
  measurements: Measurements,
): string {
  const lines: string[] = [];
  if (terms.postType === "sale") {
    lines.push(`💰 ราคา ${formatNumber(terms.salePrice)} บาท`);
  } else {
    lines.push(`🔨 เริ่มประมูล ${formatNumber(terms.startingBid)} บาท`);
    lines.push(`⬆️ บิดขั้นต่ำครั้งละ ${formatNumber(terms.bidIncrement)} บาท`);
    lines.push(`⏰ ปิดประมูล ${formatThaiDateTime(terms.auctionEndsAt)}`);
  }
  const size = [
    measurements.chest !== null
      ? `อก ${formatNumber(measurements.chest)}"`
      : null,
    measurements.length !== null
      ? `ยาว ${formatNumber(measurements.length)}"`
      : null,
  ].filter(Boolean);
  if (size.length > 0) lines.push(`📏 ${size.join(" ")}`);
  return lines.join("\n");
}

/** "#Vintage Tee", "vintage" → "#VintageTee", "#vintage"; deduped, max 15. */
export function normalizeHashtags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const word = raw.replace(/^#+/, "").replace(/[\s#.,!?'"()[\]{}]+/gu, "");
    if (!word) continue;
    const tag = `#${word}`;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= MAX_HASHTAGS) break;
  }
  return result;
}

/** Removes #hashtags from AI text (used when hashtags are turned off). */
export function stripHashtags(text: string): string {
  return text
    .replace(/(^|\s)#[^\s#]+/gu, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/**
 * Money-looking text inside the AI body ("450 บาท", "฿300", "300 THB").
 * Shown as a warning: prices belong in the facts block only.
 */
export function findPriceLikeText(text: string): string[] {
  const pattern =
    /(?:฿\s*\d[\d,.]*)|(?:\d[\d,.]*\s*(?:บาท|฿|thb|baht))|(?:(?:ราคา|เริ่ม|บิด)\s*\d[\d,.]*)/giu;
  return [...new Set(text.match(pattern) ?? [])];
}

export function composeCaption(input: ComposeInput): string {
  const body = input.includeHashtags
    ? input.body.trim()
    : stripHashtags(input.body);
  const sections = [body, buildFactsBlock(input, input.measurements)];
  if (input.postType === "auction") sections.push(AUCTION_WARNING_TH);
  if (input.includeHashtags) {
    const tags = normalizeHashtags(input.hashtags);
    if (tags.length > 0) sections.push(tags.join(" "));
  }
  return sections.filter((s) => s.length > 0).join("\n\n");
}

/**
 * Checks a (possibly hand-edited) final caption before publishing:
 * the facts block must still match the stored values, auctions must keep
 * the warning, and no hashtags may appear when they are turned off.
 */
export function checkCaption(
  caption: string,
  terms: PostTerms,
  measurements: Measurements,
  includeHashtags: boolean,
): string[] {
  const issues: string[] = [];
  for (const line of buildFactsBlock(terms, measurements).split("\n")) {
    if (!caption.includes(line)) issues.push(`ไม่พบบรรทัด “${line}” ในแคปชัน`);
  }
  if (terms.postType === "auction" && !caption.includes(AUCTION_WARNING_TH)) {
    issues.push("ข้อความเตือนท้ายโพสต์ประมูลหายไปหรือถูกแก้ไข");
  }
  if (!includeHashtags && /(^|\s)#[^\s#]+/u.test(caption)) {
    issues.push("มีแฮชแท็กในแคปชัน ทั้งที่ปิดการใช้แฮชแท็กไว้");
  }
  return issues;
}
