/**
 * SiteMapCard — การ์ดแผนที่หน้างาน (Google Maps ฝังในหน้า) แบบเดียวกับฟอร์มงานช่าง (EditEvent.js · ee-map-card)
 *
 * ✅ ผู้ใช้สั่ง (8 ต.ค. 2569): "ให้มีการแสดงแมพแบบของช่าง" (หน้ารายละเอียดนัดฝ่ายขาย)
 *   • มีพิกัดที่บันทึกไว้ในทะเบียนลูกค้า → แปลงเป็นตำแหน่งจริง (CustomerService.resolveMapEmbed) แล้วฝังแผนที่
 *   • ยังไม่มี → แผนที่ค้นหาจากชื่อโครงการ + บอกชัดว่าเป็นตำแหน่งโดยประมาณ
 *   • แถบล่าง: ชื่อสถานที่ · สถานะพิกัด · ปุ่ม นำทาง/ค้นหา + แก้พิกัด (SiteMapLink ตัวเดิม — สิทธิ์เดิม)
 * ⚠️ พิกัดผูกกับ "บริษัท + โครงการ" ในทะเบียนลูกค้า (ไม่ใช่ที่ตัวงาน) — ใช้แคชเดียวกับ SiteMapLink (useSiteMapUrl)
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useState } from "react";
import { Box, Stack, Typography } from "@mui/material";
import CustomerService from "@/shared/services/CustomerService";
import SiteMapLink, { useSiteMapUrl, mapEmbedSrc, GoogleMapsPin } from "./SiteMapLink";

/**
 * @param compact ✅ (17 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวจนถึงแมพดูรก ไม่เป็นระเบียบ") แถบล่างบรรทัดเดียว — ไม่ซ้ำชื่อสถานที่ (หัวหน้าต่างมีแล้ว)
 *                สถานะพิกัดสั้นๆ ซ้าย · ปุ่มนำทาง/ค้นหา (ข้อความสั้น) + แก้พิกัด ขวา
 */
export default function SiteMapCard({ company, site, canEdit = false, height = 200, onSaved, compact = false }) {
  const { url, saved } = useSiteMapUrl(company, site);
  const [src, setSrc] = useState("");
  const [exact, setExact] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      let loc = null;
      if (url) { try { loc = await CustomerService.resolveMapEmbed(url); } catch { loc = null; } }
      if (!alive) return;
      setExact(Boolean(url && loc));
      setSrc(mapEmbedSrc(loc, site || company));
    })();
    return () => { alive = false; };
  }, [url, site, company]);

  if (!site && !company) return null;

  return (
    <Box sx={{ borderRadius: 2.5, overflow: "hidden", border: `1px solid ${C.line}`, bgcolor: C.white }}>
      <Box sx={{ position: "relative", height, bgcolor: C.fill }}>
        {src ? (
          <Box component="iframe" title={`แผนที่ ${site || company}`} src={src} loading="lazy"
            referrerPolicy="no-referrer-when-downgrade" allowFullScreen
            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />
        ) : (
          <Stack alignItems="center" justifyContent="center" sx={{ position: "absolute", inset: 0, color: C.faint, fontSize: FS.sm }}>
            กำลังโหลดแผนที่…
          </Stack>
        )}
      </Box>
      {compact ? (
        <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1.25, py: 0.75, borderTop: `1px solid ${C.line}` }}>
          <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, bgcolor: saved && exact ? C.green : C.amber }} />
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, fontWeight: FW.semi, color: saved && exact ? C.muted : C.amberDark }}>
            {saved && exact ? "พิกัดที่บันทึกไว้" : saved ? "แสดงจากชื่อโครงการ" : "ตำแหน่งโดยประมาณ"}
          </Typography>
          <SiteMapLink short company={company} site={site} canEdit={canEdit} onSaved={onSaved} />
        </Stack>
      ) : (
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1.5, py: 1, borderTop: `1px solid ${C.line}`, flexWrap: "wrap", rowGap: 0.75 }}>
        <Box sx={{ flex: 1, minWidth: 160 }}>
          <Stack direction="row" spacing={0.6} alignItems="center">
            <GoogleMapsPin size={15} />
            <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>{site || company}</Typography>
          </Stack>
          <Typography sx={{ fontSize: FS.xs, color: saved && exact ? C.muted : C.amberDark }}>
            {saved && exact ? "ตำแหน่งที่บันทึกไว้ของโครงการนี้"
              : saved ? "แสดงจากชื่อโครงการ — ลิงก์ที่บันทึกไว้แปลงเป็นแผนที่ไม่ได้ (กดนำทางได้ตามปกติ)"
                : "ตำแหน่งโดยประมาณจากชื่อโครงการ — ยังไม่ได้บันทึกพิกัด"}
          </Typography>
        </Box>
        <SiteMapLink company={company} site={site} canEdit={canEdit} onSaved={onSaved} />
      </Stack>
      )}
    </Box>
  );
}
