# คู่มือการติดตั้งใช้งานจริง (Deployment)

คู่มือนี้อธิบายการนำระบบรับสมัคร พสวท. ขึ้นเซิร์ฟเวอร์ Linux (VPS) แบบย่อ: ตัวแปรสภาพแวดล้อม, การรันหลัง reverse proxy, การให้ระบบเริ่มใหม่อัตโนมัติ, การสำรองข้อมูล และการเฝ้าระวังด้วย health check

## 1. สิ่งที่ต้องมี

- Node.js 20 ขึ้นไป และ PostgreSQL (แนะนำเวอร์ชันเดียวกับที่ใช้พัฒนา)
- `pg_dump` (แพ็กเกจ `postgresql-client`) และ `openssl` สำหรับสคริปต์สำรองข้อมูล
- Reverse proxy ที่ทำ HTTPS ได้ เช่น nginx หรือ Caddy (หรือ Cloudflare Tunnel)

## 2. ตัวแปรสภาพแวดล้อม (`.env`)

คัดลอก `.env.example` เป็น `.env` ในโฟลเดอร์โปรเจกต์ แล้วกำหนดค่า ห้าม commit ไฟล์นี้ และตั้งสิทธิ์ `chmod 600 .env`

| ตัวแปร | จำเป็น | คำอธิบาย |
| --- | --- | --- |
| `DATABASE_URL` | ✔ | การเชื่อมต่อฐานข้อมูลของแอป ใช้ role ที่ทำได้เฉพาะ SELECT/INSERT/UPDATE/DELETE (ไม่มีสิทธิ์ DDL) |
| `MIGRATION_DATABASE_URL` | ✔ (ตอน migrate) | role เจ้าของตาราง ใช้กับ `npm run db:migrate` และสคริปต์สำรองข้อมูลเท่านั้น |
| `UPLOAD_ROOT` | ✔ | โฟลเดอร์เก็บไฟล์ที่ผู้สมัครอัปโหลด ควรอยู่นอกโฟลเดอร์โปรเจกต์ เช่น `/var/lib/dpst-admission/uploads` |
| `SESSION_SECRET` | ✔ | คีย์เข้ารหัสคุกกี้ อย่างน้อย 32 ตัวอักษร สร้างด้วย `openssl rand -base64 48` |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | ✔ | บัญชีผู้ดูแลระบบ (รหัสผ่านอย่างน้อย 16 ตัวอักษร ต้องสุ่มจริง เช่น `openssl rand -base64 24` เพราะระบบจำกัดการเดารหัสแค่ต่อ IP) ระบบจะไม่เริ่มทำงานถ้าไม่ได้ตั้งค่า |
| `ADMIN_SESSION_VERSION` | | เปลี่ยนค่าเมื่อต้องการบังคับให้ผู้ดูแลทุกเครื่องออกจากระบบ |
| `NEXT_PUBLIC_SITE_URL` | แนะนำ | URL จริงของเว็บไซต์ เช่น `https://dpst.example.ac.th` ใช้ใน sitemap, robots และ Open Graph (ต้องตั้งก่อน `npm run build`) |
| `NEXT_PUBLIC_APP_NAME` | | ชื่อแอป (ค่าเริ่มต้น `DPST Admission`) |
| `RESEND_API_KEY` / `EMAIL_FROM` | ✔ (ส่ง PIN รีเซ็ตรหัสผ่าน) | คีย์ Resend และผู้ส่งอีเมล (โดเมนที่ยืนยันใน Resend แล้ว) |
| `TRUSTED_PROXY_HOPS` | | จำนวน proxy ด้านหน้าแอป (เช่น `2` สำหรับ Cloudflare + nginx) ใช้หา IP จริงของผู้ใช้สำหรับการจำกัดการเข้าสู่ระบบ |
| `REGISTRATION_DEADLINE` | | วันปิดรับสมัครสำรอง (ISO) ใช้เมื่อยังไม่ได้ตั้งวันปิดในหน้า "ตั้งค่าการรับสมัคร" |
| `BACKUP_PASSWORD` | ✔ (สำรองข้อมูล) | รหัสเข้ารหัสไฟล์สำรอง อย่างน้อย 16 ตัวอักษร เก็บสำเนาไว้นอกเซิร์ฟเวอร์ด้วย |
| `BACKUP_DIR` / `RETENTION_DAYS` | | ที่เก็บไฟล์สำรอง (ค่าเริ่มต้น `<project>/backups`) และจำนวนวันที่เก็บ (ค่าเริ่มต้น 7) |

> การตั้งค่าที่ผู้ดูแลแก้ในหน้าเว็บ (วันเปิด/ปิดรับสมัคร, ปีการศึกษา, สถานะล็อก/จัดอันดับ) ถูกเก็บในไฟล์ `data/system-settings.json` **ใต้โฟลเดอร์ที่รันแอป** ต้องรันแอปจากโฟลเดอร์โปรเจกต์เสมอ (`WorkingDirectory`/`cwd`) และผู้ใช้ที่รันแอปต้องเขียนโฟลเดอร์ `data/` ได้

## 3. ติดตั้งและ build

```bash
cd /srv/dpst-admission          # โฟลเดอร์โปรเจกต์
npm ci
npm run db:migrate              # ใช้ MIGRATION_DATABASE_URL
npm run build
```

ทุกครั้งที่อัปเดตโค้ด: `git pull && npm ci && npm run db:migrate && npm run build` แล้วรีสตาร์ตบริการ (ข้อ 5)

## 4. รันหลัง reverse proxy (bind 127.0.0.1)

ให้แอปฟังเฉพาะ `127.0.0.1` เพื่อไม่ให้เข้าถึงพอร์ตแอปจากภายนอกได้โดยตรง ทุกคำขอต้องผ่าน proxy ที่ทำ HTTPS

```bash
node_modules/.bin/next start -H 127.0.0.1 -p 3000
```

ตัวอย่าง nginx (`/etc/nginx/sites-available/dpst`):

```nginx
server {
    listen 443 ssl http2;
    server_name dpst.example.ac.th;
    # ssl_certificate / ssl_certificate_key ... (เช่น จาก certbot)

    client_max_body_size 15m;   # ให้ใหญ่กว่าขนาดไฟล์อัปโหลดสูงสุดของระบบ

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}

server {
    listen 80;
    server_name dpst.example.ac.th;
    return 301 https://$host$request_uri;
}
```

- เปิดไฟร์วอลล์เฉพาะพอร์ต 80/443 (และ SSH) เช่น `ufw allow 'Nginx Full'` และอย่าเปิดพอร์ต 3000 หรือ 5432
- ตั้ง `TRUSTED_PROXY_HOPS` ให้ตรงกับจำนวน proxy จริง (nginx อย่างเดียว = 1)
- PostgreSQL ควรฟังเฉพาะ `127.0.0.1` เช่นกัน

## 5. ให้ระบบเริ่มใหม่อัตโนมัติ

รันแอป **อินสแตนซ์เดียว** เท่านั้น (ห้ามใช้ cluster หลาย process) เพราะไฟล์การตั้งค่าและตัวจำกัดจำนวนการเข้าสู่ระบบอยู่ในเครื่อง/หน่วยความจำของ process

### ตัวเลือก A: systemd (แนะนำ)

`/etc/systemd/system/dpst-admission.service`

```ini
[Unit]
Description=DPST Admission (Next.js)
After=network.target postgresql.service

[Service]
Type=simple
User=dpst
WorkingDirectory=/srv/dpst-admission
EnvironmentFile=/srv/dpst-admission/.env
Environment=NODE_ENV=production
ExecStart=/srv/dpst-admission/node_modules/.bin/next start -H 127.0.0.1 -p 3000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now dpst-admission
sudo systemctl restart dpst-admission      # หลังอัปเดตโค้ด
journalctl -u dpst-admission -f            # ดู log
```

> ถ้าค่าใน `.env` มีเครื่องหมายคำพูดหรือช่องว่าง ให้ตรวจว่า `EnvironmentFile` อ่านได้ถูกต้อง (หรือปล่อยให้ Next.js โหลด `.env` เองจาก `WorkingDirectory` โดยลบบรรทัด `EnvironmentFile`)

### ตัวเลือก B: pm2

```bash
npm install -g pm2
cd /srv/dpst-admission
pm2 start node_modules/.bin/next --name dpst-admission -- start -H 127.0.0.1 -p 3000
pm2 save
pm2 startup        # ทำตามคำสั่งที่แสดง เพื่อให้เริ่มเองหลังรีบูต
pm2 restart dpst-admission   # หลังอัปเดตโค้ด
pm2 logs dpst-admission
```

ใช้โหมด fork (ค่าเริ่มต้น) อย่าใช้ `-i`/cluster mode

## 6. การสำรองข้อมูล

ใช้สคริปต์ที่มีอยู่แล้ว `scratch/backup.sh` ซึ่งรวมฐานข้อมูล (`pg_dump`), ไฟล์ใน `UPLOAD_ROOT` และ `data/system-settings.json` เป็นไฟล์เดียวที่เข้ารหัส AES-256 แล้วลบไฟล์ที่เก่ากว่า `RETENTION_DAYS` วัน รายละเอียดและวิธีเปิดไฟล์สำรองอยู่ที่หัวสคริปต์

ตั้งให้รันทุกคืนเวลา 02:00 (`crontab -e` ของผู้ใช้ที่รันแอป):

```cron
0 2 * * * /bin/bash /srv/dpst-admission/scratch/backup.sh >> /var/log/dpst-backup.log 2>&1
```

- ต้องตั้ง `BACKUP_PASSWORD` และเก็บสำเนารหัสไว้นอกเซิร์ฟเวอร์ ถ้าไม่มีรหัสจะเปิดไฟล์สำรองไม่ได้
- คัดลอกไฟล์สำรองออกนอกเซิร์ฟเวอร์เป็นประจำ (เช่น rsync/rclone ไปยังที่เก็บอื่น)
- ทดลองกู้คืนลงฐานข้อมูลว่างอย่างน้อยหนึ่งครั้งก่อนเปิดรับสมัครจริง

## 7. Health check และการเฝ้าระวัง (uptime monitoring)

ระบบมี endpoint `GET /api/health` ที่ไม่ถูก cache และไม่เปิดเผยข้อมูลภายใน:

- `200 {"status":"ok","database":"ok"}` เมื่อแอปและฐานข้อมูลทำงานปกติ
- `503 {"status":"error","database":"error"}` เมื่อเชื่อมต่อฐานข้อมูลไม่ได้ (หรือเกิน 3 วินาที)

```bash
curl -fsS https://dpst.example.ac.th/api/health
```

ตั้งบริการเฝ้าระวัง (เช่น UptimeRobot, Better Stack หรือ Uptime Kuma ที่ติดตั้งเอง) ให้เรียก `https://<โดเมน>/api/health` ทุก 1–5 นาที และแจ้งเตือนทางอีเมล/LINE/Telegram เมื่อได้สถานะที่ไม่ใช่ 200 หรือหมดเวลา ควรตรวจผ่านโดเมนจริง (ผ่าน proxy และ HTTPS) เพื่อให้ครอบคลุมทั้ง proxy, ใบรับรอง SSL และแอป

## 8. ตรวจสอบก่อนเปิดรับสมัคร

- [ ] เปิด `https://<โดเมน>/api/health` ได้ 200
- [ ] พอร์ต 3000 และ 5432 เข้าจากภายนอกไม่ได้
- [ ] เข้าสู่ระบบผู้ดูแลได้ และตั้ง "วันเปิด/ปิดรับสมัคร" และ "ปีการศึกษา" ในหน้า ตั้งค่าการรับสมัคร แล้ว
- [ ] รีบูตเครื่องแล้วแอปกลับมาทำงานเอง
- [ ] สคริปต์สำรองข้อมูลรันสำเร็จ และทดลองเปิดไฟล์สำรองได้
- [ ] บริการเฝ้าระวังแจ้งเตือนได้จริง (ลองหยุดบริการชั่วคราวเพื่อทดสอบ)
