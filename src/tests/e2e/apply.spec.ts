import { expect, test } from "@playwright/test";

// Random valid Thai national ID, so the test can run again on the same database
function randomNationalId() {
  const digits = [1, ...Array.from({ length: 11 }, () => Math.floor(Math.random() * 10))];
  const sum = digits.reduce((total, digit, i) => total + digit * (13 - i), 0);
  return digits.join("") + ((11 - (sum % 11)) % 10);
}

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

test("an applicant registers, fills in the form, uploads documents and submits", async ({ page }) => {
  const nationalId = randomNationalId();
  const next = () => page.getByRole("button", { name: "ขั้นตอนถัดไป" }).click();

  await page.goto("/apply");
  await page.getByRole("button", { name: "ลงทะเบียนผู้สมัครใหม่ที่นี่" }).click();
  await page.getByLabel("เลขประจำตัวประชาชน").fill(nationalId);
  await page.getByLabel("อีเมลติดต่อ").fill("e2e@example.com");
  await page.getByLabel("รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)").fill("e2e-password");
  await page.getByLabel("ยืนยันรหัสผ่านใหม่อีกครั้ง").fill("e2e-password");
  await page.getByRole("button", { name: "ยืนยันการลงทะเบียน" }).click();

  await page.getByLabel("คำนำหน้านาม").selectOption("นาย");
  await page.getByLabel("ลำดับรายชื่อตามประกาศ").fill(String(Math.ceil(Math.random() * 1_000_000)));
  await page.getByLabel("ชื่อจริง").fill("ทดสอบ");
  await page.getByLabel("นามสกุล").fill("ระบบ");
  await next();

  await page.getByLabel("เบอร์โทรศัพท์ผู้สมัคร").fill("0812345678");
  await page.getByLabel("เบอร์โทรศัพท์ผู้ปกครอง").fill("0898765432");
  await page.getByLabel("บ้านเลขที่").fill("1");
  await page.getByLabel("ตำบล / แขวง").fill("โพธิ์เสด็จ");
  await page.getByLabel("อำเภอ / เขต").fill("เมืองนครศรีธรรมราช");
  await page.getByLabel("จังหวัด").fill("นครศรีธรรมราช");
  await page.getByLabel("รหัสไปรษณีย์").fill("80000");
  await next();

  await page.getByLabel("โรงเรียนเดิมที่กำลังศึกษา").fill("โรงเรียนทดสอบ");
  await page.getByLabel("จังหวัดของโรงเรียนเดิม").fill("นครศรีธรรมราช");
  await page.getByLabel("GPAX").fill("3.80");
  await next();

  const grades = page.getByLabel(/^เกรด /);
  await expect(grades).toHaveCount(15);
  for (const grade of await grades.all()) {
    await grade.selectOption("4");
  }
  await next();

  for (let uploaded = 1; uploaded <= 4; uploaded++) {
    await page
      .getByLabel("เลือกไฟล์รูป/PDF")
      .first()
      .setInputFiles({ name: "document.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("อัปโหลดแล้ว", { exact: true })).toHaveCount(uploaded);
  }
  await next();

  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "ส่งใบสมัครออนไลน์อย่างเป็นทางการ" }).click();

  await expect(page).toHaveURL(`/status?nationalId=${nationalId}`);
  await expect(page.getByText("ยื่นใบสมัครแล้ว (Submitted)")).toBeVisible();
});
