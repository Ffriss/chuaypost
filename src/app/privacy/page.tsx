// Public page. Meta requires a Privacy Policy URL before an app can go Live.
// The shop owner should review and adapt this text.
export const metadata = { title: "นโยบายความเป็นส่วนตัว · ChuayPost" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-6 py-10 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold">นโยบายความเป็นส่วนตัว</h1>
      <p>
        ChuayPost เป็นเครื่องมือช่วยร้านค้าสร้างและโพสต์ประกาศขายสินค้าลงเพจ
        Facebook ของร้านเอง
      </p>
      <h2 className="font-bold">ข้อมูลที่เก็บ</h2>
      <ul className="list-disc pl-5">
        <li>อีเมลสำหรับเข้าสู่ระบบ</li>
        <li>
          ข้อมูลสินค้าและรูปสินค้าที่ผู้ใช้อัปโหลด (ลบข้อมูลตำแหน่ง GPS
          ในรูปออกอัตโนมัติ)
        </li>
        <li>
          ชื่อเพจ รหัสเพจ และสิทธิ์เข้าถึงเพจ (Page access token)
          ซึ่งเก็บแบบเข้ารหัส
        </li>
        <li>ข้อความโพสต์ และผลการโพสต์</li>
      </ul>
      <h2 className="font-bold">การใช้ข้อมูล</h2>
      <p>
        ใช้เพื่อสร้างคำบรรยายสินค้า (ส่งรูปให้บริการ AI ของ OpenAI
        เพื่อวิเคราะห์) และโพสต์ลงเพจที่ผู้ใช้เลือกเท่านั้น
        ไม่ขายหรือแบ่งปันข้อมูลให้บุคคลอื่น
      </p>
      <h2 className="font-bold">การลบข้อมูล</h2>
      <p>
        ผู้ใช้ยกเลิกการเชื่อมเพจได้ทุกเมื่อในหน้า “เพจ Facebook”
        ซึ่งจะลบสิทธิ์เข้าถึงเพจทันที ดูวิธีขอลบข้อมูลทั้งหมดได้ที่{" "}
        <a href="/data-deletion" className="underline">
          หน้าการลบข้อมูล
        </a>
      </p>
    </main>
  );
}
