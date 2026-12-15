/** กรอบของตัวโลโก้จริงในรูป (ตัดขอบว่าง + เส้นกรอบบางๆ) — ใช้กับ RGBA ของ canvas · แยกไฟล์ให้ทดสอบได้ */
const blankPx = (d, i) => d[i + 3] < 24 || (d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238);
export function trimBox(d, W, H) {
  let top = 0; let bottom = H - 1; let left = 0; let right = W - 1;
  const rowInk = (y, x0 = left, x1 = right) => { let n = 0; for (let x = x0; x <= x1; x++) if (!blankPx(d, (y * W + x) * 4)) n++; return n; };
  const colInk = (x, y0 = top, y1 = bottom) => { let n = 0; for (let y = y0; y <= y1; y++) if (!blankPx(d, (y * W + x) * 4)) n++; return n; };
  const trim = () => {
    while (top < bottom && !rowInk(top)) top++;
    while (bottom > top && !rowInk(bottom)) bottom--;
    while (left < right && !colInk(left)) left++;
    while (right > left && !colInk(right)) right--;
  };
  trim();
  // เส้นกรอบ: ทั้ง 4 ด้านเป็นเส้นทึบเกือบเต็มแนว หนาไม่เกิน 6px และถัดเข้าไปเป็นพื้นว่าง
  for (let pass = 0; pass < 2; pass++) {
    const w = right - left + 1; const h = bottom - top + 1;
    if (w < 24 || h < 24) break;
    const line = (n, len) => n >= len * 0.9;
    let t = 0; while (t < 6 && line(rowInk(top + t), w)) t++;
    let b = 0; while (b < 6 && line(rowInk(bottom - b), w)) b++;
    let l = 0; while (l < 6 && line(colInk(left + l), h)) l++;
    let r = 0; while (r < 6 && line(colInk(right - r), h)) r++;
    if (!t || !b || !l || !r || t >= 6 || b >= 6 || l >= 6 || r >= 6) break;
    const innerBlank = rowInk(top + t, left + l, right - r) <= (w - l - r) * 0.1 && rowInk(bottom - b, left + l, right - r) <= (w - l - r) * 0.1;
    if (!innerBlank) break;
    top += t; bottom -= b; left += l; right -= r;
    trim();
  }
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}
