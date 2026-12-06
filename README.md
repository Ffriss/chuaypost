# ChuayPost

ผู้ช่วยสร้างโพสต์ขายเสื้อผ้าวินเทจด้วย AI: อัปโหลดรูป → AI ร่างคำบรรยายภาษาไทย (ขายปกติ / ประมูล) → ตรวจแก้ → โพสต์หรือตั้งเวลาลงเพจ Facebook

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS · Supabase (Auth, PostgreSQL + RLS, Storage) · OpenAI · Sharp · Meta Graph API · Vercel

---

## รันในเครื่อง (development)

ต้องมี Node 22+ และ Docker Desktop (สำหรับ Supabase ในเครื่อง)

```bash
npm install
npx supabase start          # PowerShell: npx.cmd supabase start
cp .env.example .env.local  # ใส่ URL/keys ที่ supabase start แสดง
npm run dev -- -p 3001      # http://localhost:3001
```

ทดสอบ AI โดยไม่ต้องมี key: ใส่ `OPENAI_MOCK=true` ใน `.env.local`

### เปิด / ปิดระบบ (ใช้ทุกวัน)

> ใน PowerShell ให้ใช้ `npx.cmd` แทน `npx` (ถ้า `npx` ขึ้น error เรื่อง `Statement`)

**เปิด**
1. เปิด **Docker Desktop** แล้วรอจนสถานะพร้อม (ไอคอนวาฬนิ่ง)
2. เปิด PowerShell แล้วรัน:
   ```powershell
   cd "C:\Users\MSI Thin15\Desktop\AI-Posting\chuaypost"
   npx.cmd supabase start      # เปิดฐานข้อมูล/ล็อกอิน/ที่เก็บรูปในเครื่อง
   npm run dev -- -p 3001      # เปิดเว็บ (หน้าต่างนี้ต้องเปิดค้างไว้)
   ```
3. เข้าเว็บที่ http://localhost:3001 · ดูฐานข้อมูลที่ http://127.0.0.1:54323 (Supabase Studio)

**ปิด**
1. ปิดเว็บ: กด `Ctrl + C` ในหน้าต่างที่รัน `npm run dev`
   (ถ้าไม่มีหน้าต่างนั้น เช่น รันไว้เบื้องหลัง ให้ใช้:
   `Stop-Process -Id (Get-NetTCPConnection -LocalPort 3001 -State Listen).OwningProcess`)
2. ปิดฐานข้อมูล:
   ```powershell
   npx.cmd supabase stop       # ข้อมูลยังอยู่ครบ เปิดใหม่ได้ด้วย supabase start
   ```
3. (ไม่บังคับ) ปิด Docker Desktop: คลิกขวาไอคอนวาฬมุมขวาล่าง → Quit

**ปัญหาที่พบบ่อย**
| อาการ | วิธีแก้ |
|---|---|
| `supabase start` ขึ้นว่าเชื่อมต่อ Docker ไม่ได้ | ยังไม่ได้เปิด Docker Desktop หรือยังเปิดไม่เสร็จ |
| เว็บขึ้นว่าพอร์ต 3001 ถูกใช้อยู่ | มีเว็บเก่ารันค้าง ให้ปิดด้วยคำสั่ง `Stop-Process` ด้านบน |
| ล็อกอิน/โหลดข้อมูลไม่ได้ | ลืมรัน `npx.cmd supabase start` |
| แก้ `.env.local` แล้วไม่มีผล | ปิดเว็บ (`Ctrl + C`) แล้วรัน `npm run dev -- -p 3001` ใหม่ |

⚠️ ห้ามใช้ `npx.cmd supabase stop --no-backup` ถ้าไม่ต้องการลบข้อมูลทั้งหมดในเครื่อง

### คำสั่งตรวจสอบ
| คำสั่ง | ทำอะไร |
|---|---|
| `npm test` | unit test (ตัวประกอบแคปชัน, วันที่ไทย, ครอป/หมุน) |
| `npx supabase test db` | ทดสอบ RLS และกฎในฐานข้อมูล |
| `npm run lint` / `npm run typecheck` | ตรวจโค้ด |
| `npm run db:types` | สร้าง TypeScript types ใหม่หลังแก้ migration |

---

## Token / key ที่ต้องใส่

| ตัวแปร | เอามาจากไหน |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | supabase.com → โปรเจกต์ → Project Settings → API |
| `OPENAI_API_KEY` | platform.openai.com → API keys (ต้องเติมเครดิต) |
| `META_APP_ID`, `META_APP_SECRET` | developers.facebook.com → My Apps → App settings → Basic |
| `META_LOGIN_CONFIG_ID` | (ถ้าใช้ Facebook Login for Business) Configuration ID ที่สร้างในเมนู Facebook Login for Business → Configurations |
| `META_GRAPH_API_VERSION` | เวอร์ชันล่าสุดที่ Meta App Dashboard แสดง (เช่น `v23.0`) |
| `TOKEN_ENCRYPTION_KEY` | สร้างเอง: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `CRON_SECRET` | สร้างเอง: `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"` |
| `APP_URL` | URL เว็บจริง เช่น `https://chuaypost.vercel.app` |

⚠️ `TOKEN_ENCRYPTION_KEY` ห้ามเปลี่ยนหลังเชื่อมเพจแล้ว ถ้าเปลี่ยนต้องเชื่อมเพจใหม่

---

## ตั้งค่า Meta App (เชื่อมเพจ Facebook)

1. developers.facebook.com → **Create App** → เลือกแบบที่จัดการเพจได้ (Business / "Manage everything on your Page")
2. เพิ่ม product **Facebook Login for Business** (หรือ Facebook Login)
3. **Valid OAuth Redirect URIs** ใส่:
   - `http://localhost:3001/api/facebook/callback` (dev)
   - `https://<โดเมนจริง>/api/facebook/callback` (production)
4. สิทธิ์ที่ใช้: `pages_show_list`, `pages_manage_posts`, `pages_read_engagement`
5. App settings → Basic: ใส่ Privacy Policy URL = `<APP_URL>/privacy` และ Data Deletion Instructions URL = `<APP_URL>/data-deletion`
6. ใช้ในโหมด **Development** ได้ทันทีกับเพจที่บัญชีคุณเป็นแอดมิน
   ถ้าจะให้คนอื่นใช้กับเพจของเขา ต้องทำ App Review + Business Verification

จากนั้นในแอป: เมนู **เพจ Facebook** → **เชื่อมต่อเพจ Facebook**

---

## Deploy ขึ้น production

1. **Supabase:** สร้างโปรเจกต์ที่ supabase.com แล้ว
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push        # สร้างตาราง/RLS/bucket จาก supabase/migrations
   ```
   ที่ Authentication → URL Configuration ตั้ง Site URL = `APP_URL` และเพิ่ม `<APP_URL>/auth/confirm` ใน Redirect URLs
2. **Vercel:** import repo → ใส่ Environment Variables ทั้งหมดในตารางด้านบน (ใช้ `TOKEN_ENCRYPTION_KEY`/`CRON_SECRET` ชุดใหม่ ไม่ใช้ของเครื่อง dev) → Deploy
3. `vercel.json` ตั้ง Cron วันละครั้ง (`/api/cron/sync-posts`) เพื่ออัปเดตสถานะโพสต์ที่ตั้งเวลาไว้ ระบบยังตรวจซ้ำทุกครั้งที่เปิดหน้า "โพสต์"
4. ใส่ redirect URI ของโดเมนจริงใน Meta App (ข้อ 3 ด้านบน)

---

## โครงสร้างสำคัญ
- `supabase/migrations/` — schema, RLS, storage bucket · `supabase/tests/` — pgTAP tests
- `src/app/api/` — backend (Route Handlers) · `src/app/(dashboard)/` — หน้าเว็บที่ต้องล็อกอิน
- `src/services/` — business logic (`captionComposer`, `postService`, `publishService`, …)
- `src/lib/` — ตัวเชื่อม Supabase, OpenAI, Facebook, Sharp, การเข้ารหัส
