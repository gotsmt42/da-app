import { describe, expect, it } from "vitest";
import { trimBox } from "./logoTrim";

/** รูปจำลอง: พื้นขาว · (เลือก) เส้นกรอบเทา · กล่องโลโก้สีน้ำเงินตรงกลาง */
function img(W, H, { frame = 0, pad = 0, logo }) {
  const d = new Uint8ClampedArray(W * H * 4).fill(255);
  const put = (x, y, rgb) => { const i = (y * W + x) * 4; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const inFrame = frame && x >= pad && x < W - pad && y >= pad && y < H - pad
      && (x < pad + frame || x >= W - pad - frame || y < pad + frame || y >= H - pad - frame);
    if (inFrame) put(x, y, [150, 150, 150]);
    if (x >= logo.x && x < logo.x + logo.w && y >= logo.y && y < logo.y + logo.h) put(x, y, [30, 60, 200]);
  }
  return d;
}

describe("trimBox", () => {
  it("ตัดขอบขาวรอบโลโก้", () => {
    expect(trimBox(img(200, 120, { logo: { x: 40, y: 30, w: 100, h: 50 } }), 200, 120)).toEqual({ x: 40, y: 30, w: 100, h: 50 });
  });
  it("ตัดเส้นกรอบบางที่ข้างในเป็นพื้นว่าง แล้วตัดขอบขาวต่อ", () => {
    expect(trimBox(img(200, 120, { frame: 2, pad: 5, logo: { x: 40, y: 30, w: 100, h: 50 } }), 200, 120)).toEqual({ x: 40, y: 30, w: 100, h: 50 });
  });
  it("โลโก้ทึบเต็มรูป (กล่องสี) ไม่ถูกกินเข้าไป", () => {
    expect(trimBox(img(80, 40, { logo: { x: 0, y: 0, w: 80, h: 40 } }), 80, 40)).toEqual({ x: 0, y: 0, w: 80, h: 40 });
  });
});
