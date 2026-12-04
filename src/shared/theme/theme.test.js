import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";
import { C, FS } from "./index";

const SRC = path.resolve(__dirname, "../..");
const kebab = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

// ไฟล์ที่ต้องมีรหัสสีของตัวเองได้: ตัวนิยามสี · สีประจำตัวคน · สีงานที่ผู้ใช้เลือกเอง · โลโก้/แบรนด์ภายนอก · หน้าเข้าสู่ระบบ · ค่า Bootstrap
const ALLOW_FILE = new RegExp("shared/theme|personAvatar|eventColorPicker|bankMeta|BankLogo|LineIcon|SignaturePad|PageLoader|contractRounds|[.]test[.]js$|_base64|auth/pages/form[.]css|[.]scss$");
// สีของแบรนด์ภายนอก/ค่าที่บันทึกไว้ในข้อมูลเดิม
const ALLOW_HEX = new Set(["#06c755", "#217346", "#ea4335", "#1877f2", "#1a73e8", "#0866ff", "#3788d8", "#525659", "#667eea", "#764ba2"]);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

describe("สีกลางของแอป", () => {
  it("tokens.css ตรงกับ C ใน index.js", () => {
    const css = fs.readFileSync(path.join(__dirname, "tokens.css"), "utf8");
    const vars = Object.fromEntries([...css.matchAll(/--c-([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
    expect(vars).toEqual(Object.fromEntries(Object.entries(C).map(([k, v]) => [kebab(k), v])));
  });

  it("ขนาดตัวอักษรใน tokens.css ตรงกับ FS", () => {
    const css = fs.readFileSync(path.join(__dirname, "tokens.css"), "utf8");
    expect(Object.fromEntries([...css.matchAll(/--fs-(.+): (.+);/g)].map((m) => [m[1], m[2]]))).toEqual(FS);
  });

  it("ไม่มีสองชื่อที่ใช้รหัสสีเดียวกัน", () => {
    expect(new Set(Object.values(C)).size).toBe(Object.keys(C).length);
  });

  it("ไม่มีไฟล์ไหนเขียนรหัสสีเอง — ให้ใช้ C จาก @/shared/theme (ไฟล์ css ใช้ var(--c-…))", () => {
    const bad = walk(SRC)
      .map((f) => f.split(path.sep).join("/"))
      .filter((f) => /\.(js|css|scss)$/.test(f) && !ALLOW_FILE.test(f))
      .flatMap((f) => [...noComments(fs.readFileSync(f, "utf8")).matchAll(/#[0-9a-fA-F]{6}(?![\w-])/g)]
        .map((m) => m[0].toLowerCase()).filter((h) => !ALLOW_HEX.has(h)).map((h) => `${path.relative(SRC, f)} ${h}`));
    expect(bad).toEqual([]);
  });
});
