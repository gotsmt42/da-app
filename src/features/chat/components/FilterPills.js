/** FilterPills — เม็ดเลือกมุมมองของรายการแชท หน้าตาเดียวกับเม็ดสถานะของหน้าอื่นในระบบ */
import { C } from "@/shared/theme";
import { Box, ButtonBase } from "@mui/material";
import { pillCountSx, pillSx } from "@/shared/ui/MobileListKit";
import { PRESS } from "../press";
import UnreadBadge from "./UnreadBadge";

export default function FilterPills({ items, value, onChange, label }) {
  return (
    <Box role="group" aria-label={label} sx={{ display: "flex", gap: { xs: 1, md: 0.5 }, flexWrap: "wrap" }}>
      {items.map((x) => {
        const on = x.key === value;
        return (
          <ButtonBase key={x.key} disableRipple aria-pressed={on} onClick={() => onChange(x.key)} sx={{ ...pillSx(on), ...PRESS, px: 1.75, height: 34, borderColor: "transparent", ...(on ? {} : { bgcolor: { xs: C.fill, md: "transparent" } }) }}>
            {x.label}
            {x.count > 0 && (x.hot ? <UnreadBadge n={x.count} /> : <Box component="span" sx={pillCountSx(on)}>{x.count}</Box>)}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
