// Public page. Meta accepts a "Data Deletion Instructions URL" for apps that
// use Facebook Login. The shop owner should add their contact details.
export const metadata = { title: "การลบข้อมูล · ChuayPost" };

export default function DataDeletionPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-6 py-10 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold">วิธีลบข้อมูลของคุณ</h1>
      <ol className="list-decimal pl-5">
        <li>
          เข้าสู่ระบบ ChuayPost ไปที่เมนู “เพจ Facebook” แล้วกด
          “ยกเลิกการเชื่อม” ระบบจะลบสิทธิ์เข้าถึงเพจที่เก็บไว้ทันที
        </li>
        <li>
          บน Facebook ไปที่ การตั้งค่า → ความปลอดภัย → แอปและเว็บไซต์ (Apps and
          Websites) แล้วลบแอปนี้ออก
        </li>
        <li>
          หากต้องการลบบัญชีและข้อมูลสินค้า/โพสต์ทั้งหมด กรุณาติดต่อผู้ดูแลระบบ
          ข้อมูลจะถูกลบภายใน 30 วัน
        </li>
      </ol>
    </main>
  );
}
