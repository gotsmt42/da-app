/** edge — ขอบซ้ายขวาเดียวกันของเนื้อแชท ขั้นตอน และช่องพิมพ์ · จอกว้างมาก = เนื้อหาอยู่กลาง ไม่กางจนซ้ายกับขวาห่างกันเกินอ่าน */
const SIDE = "max(20px, calc((100% - 880px) / 2))";
export const EDGE = { xs: 2, sm: SIDE };
export const EDGE_AT = { xs: "16px", sm: SIDE }; // ของที่ลอยอยู่ (left/right)
