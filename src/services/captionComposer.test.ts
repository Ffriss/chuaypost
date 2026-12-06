import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatThaiDateTime,
  parseBangkokLocal,
  toBangkokLocalInput,
} from "../lib/datetime.ts";
import {
  AUCTION_WARNING_TH,
  checkCaption,
  composeCaption,
  findPriceLikeText,
  normalizeHashtags,
  stripHashtags,
} from "./captionComposer.ts";

const measurements = { chest: 22, length: 29.5 };
const endsAt = "2026-11-28T14:00:00Z"; // = 21:00 in Bangkok, a Saturday

test("Bangkok date formatting uses Thai Buddhist-era short format", () => {
  assert.equal(formatThaiDateTime(endsAt), "ส. 28 พ.ย. 69 เวลา 21:00 น.");
});

test("datetime-local input is interpreted as Bangkok time", () => {
  const date = parseBangkokLocal("2026-11-28T21:00");
  assert.equal(date?.toISOString(), "2026-11-28T14:00:00.000Z");
  assert.equal(toBangkokLocalInput(date!), "2026-11-28T21:00");
  assert.equal(parseBangkokLocal("not a date"), null);
});

test("sale caption: body + price + size, no warning, no hashtags by default", () => {
  const caption = composeCaption({
    postType: "sale",
    salePrice: 1250,
    body: "เสื้อยืดสีดำ ลายกราฟิกด้านหน้า",
    measurements,
    includeHashtags: false,
    hashtags: ["#vintage"],
  });
  assert.equal(
    caption,
    'เสื้อยืดสีดำ ลายกราฟิกด้านหน้า\n\n💰 ราคา 1,250 บาท\n📏 อก 22" ยาว 29.5"',
  );
  assert.ok(!caption.includes(AUCTION_WARNING_TH));
});

test("auction caption: starting bid, increment, closing time and warning at the end", () => {
  const caption = composeCaption({
    postType: "auction",
    startingBid: 100,
    bidIncrement: 20,
    auctionEndsAt: endsAt,
    body: "เสื้อเชิ้ตลายสก็อต",
    measurements,
    includeHashtags: false,
    hashtags: [],
  });
  assert.ok(caption.includes("🔨 เริ่มประมูล 100 บาท"));
  assert.ok(caption.includes("⬆️ บิดขั้นต่ำครั้งละ 20 บาท"));
  assert.ok(caption.includes("⏰ ปิดประมูล ส. 28 พ.ย. 69 เวลา 21:00 น."));
  assert.ok(caption.endsWith(AUCTION_WARNING_TH));
  assert.ok(!caption.includes("💰"));
});

test("hashtags are appended only when enabled, after the warning", () => {
  const caption = composeCaption({
    postType: "auction",
    startingBid: 100,
    bidIncrement: 20,
    auctionEndsAt: endsAt,
    body: "เสื้อ",
    measurements: { chest: null, length: null },
    includeHashtags: true,
    hashtags: ["vintage", "#Vintage", "เสื้อ มือสอง"],
  });
  assert.ok(caption.endsWith(`${AUCTION_WARNING_TH}\n\n#vintage #เสื้อมือสอง`));
  assert.ok(
    !caption.includes("📏"),
    "no size line when both measurements are empty",
  );
});

test("hashtags written inside the AI body are removed when disabled", () => {
  assert.equal(
    stripHashtags("เสื้อสวย #vintage #y2k\nใส่สบาย"),
    "เสื้อสวย\nใส่สบาย",
  );
});

test("normalizeHashtags dedupes case-insensitively and caps at 15", () => {
  const many = Array.from({ length: 20 }, (_, i) => `tag${i}`);
  assert.equal(normalizeHashtags(many).length, 15);
  assert.deepEqual(normalizeHashtags(["#A", "a", "##b"]), ["#A", "#b"]);
});

test("price-like text in the AI body is detected", () => {
  assert.deepEqual(findPriceLikeText("ราคา 450 บาท ส่งฟรี"), ["ราคา 450"]);
  assert.deepEqual(findPriceLikeText("เพียง 1,200 บาท"), ["1,200 บาท"]);
  assert.deepEqual(findPriceLikeText("only ฿300"), ["฿300"]);
  assert.deepEqual(findPriceLikeText("ปี 1990 สีดำ"), []);
});

test("checkCaption catches edited prices, missing warning and stray hashtags", () => {
  const terms = {
    postType: "auction" as const,
    startingBid: 100,
    bidIncrement: 20,
    auctionEndsAt: endsAt,
  };
  const good = composeCaption({
    ...terms,
    body: "เสื้อ",
    measurements,
    includeHashtags: false,
    hashtags: [],
  });
  assert.deepEqual(checkCaption(good, terms, measurements, false), []);

  const tampered = good
    .replace("เริ่มประมูล 100", "เริ่มประมูล 50")
    .replace(AUCTION_WARNING_TH, "")
    .concat(" #sale");
  const issues = checkCaption(tampered, terms, measurements, false);
  assert.equal(issues.length, 3);
});
