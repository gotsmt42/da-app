import { C, FW, FS } from "@/shared/theme";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "@/shared/ui/swal";
import API from "@/shared/api/axiosInstance";
import { getDeviceHints } from "@/shared/services/SessionService";

import {
  Box,
  Paper,
  TextField,
  InputAdornment,
  IconButton,
  Button,
  Checkbox,
  FormControlLabel,
  Typography,
  CircularProgress,
  Stack,
} from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineRounded";
import LockOutlinedIcon from "@mui/icons-material/LockRounded";
import Visibility from "@mui/icons-material/VisibilityRounded";
import VisibilityOff from "@mui/icons-material/VisibilityOffRounded";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserRounded";
import EventAvailableOutlinedIcon from "@mui/icons-material/EventAvailableRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionRounded";

import { useAuth } from "../AuthContext";
// ✅ โลโก้บนหน้าเข้าสู่ระบบมาจากตั้งค่าองค์กร (GET /settings เปิดอ่านได้โดยไม่ต้องล็อกอิน)
import useOrgSettings from "@/shared/hooks/useOrgSettings";
// ✅ แผงซ้ายพื้นเข้ม การ์ดฟอร์มพื้นขาว — โลโก้แอปต้องใช้คนละไฟล์กัน
import { appLogoFor } from "@/shared/services/OrgSettingService";

// ✅ เดิมใช้ม่วง-น้ำเงิน (#667eea → #764ba2) ไม่ตรงกับธีมสีแดงที่ใช้จริงทั้งแอปข้างใน
// (sidebar/หัวข้อ/ปุ่มเน้นสีต่างๆ ล้วนอิงจากสีแดงโลโก้เดียวกัน — ดู --accent-color ใน Sidebar.css)
// ใช้เฉดเดียวกันเป๊ะเพื่อให้หน้า Login เป็นธีมต่อเนื่องกับข้างในตั้งแต่แรกเห็น
const BRAND_GRADIENT = `linear-gradient(135deg, ${C.red} 0%, ${C.redDark} 100%)`;
const ACCENT = C.red;

// ✅ ให้ input/checkbox ที่โฟกัสใช้สีแดงเดียวกัน แทน primary สีน้ำเงินเริ่มต้นของ MUI
// (ไม่งั้นตอนคลิกช่องกรอกจะขึ้นกรอบสีน้ำเงินขัดกับปุ่ม/แบรนด์สีแดงข้างๆ)
const redFieldSx = {
  "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: ACCENT },
  "& .MuiInputLabel-root.Mui-focused": { color: ACCENT },
};

const FEATURES = [
  { icon: <EventAvailableOutlinedIcon />, label: "จัดการแผนงานและตารางเข้างาน" },
  { icon: <VerifiedUserOutlinedIcon />, label: "ติดตามสถานะการดำเนินงานแบบเรียลไทม์" },
  { icon: <DescriptionOutlinedIcon />, label: "จัดเก็บเอกสารและไฟล์งานครบในที่เดียว" },
];

const Login = () => {
  const org = useOrgSettings();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const { login, isLoggedIn } = useAuth();

  useEffect(() => {
    if (isLoggedIn) {
      navigate("/", { replace: true });
    }
  }, [isLoggedIn, navigate]);

  const handleValidation = () => {
    const newErrors = {};
    if (!username) newErrors.username = "กรุณากรอกชื่อผู้ใช้หรืออีเมล";
    if (!password) newErrors.password = "กรุณากรอกรหัสผ่าน";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!handleValidation()) return;

    setLoading(true);
    try {
      const device = await getDeviceHints();
      const response = await API.post(`/auth/login`, { username, password, device });

      if (response?.data?.token && response?.data?.payload) {
        const { token, payload } = response.data;
        login(token, payload);

        Swal.fire({
          icon: "success",
          title: "เข้าสู่ระบบสำเร็จ!",
          text: `ยินดีต้อนรับ, ${payload.fname} ${payload.lname}`,
          timer: 1600,
          showConfirmButton: false,
        });

        navigate("/dashboard");
      } else {
        Swal.fire({
          icon: "error",
          title: "เข้าสู่ระบบล้มเหลว",
          text: "ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่",
        });
      }
    } catch (error) {
      console.error("🔴 Login failed", error);
      const errMsg =
        error?.response?.data?.err ||
        error?.response?.data?.message ||
        error?.message ||
        "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";

      Swal.fire({ icon: "error", title: "เข้าสู่ระบบล้มเหลว", text: errMsg });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    Swal.fire({
      icon: "info",
      title: "ลืมรหัสผ่าน?",
      text: "กรุณาติดต่อผู้ดูแลระบบเพื่อทำการรีเซ็ตรหัสผ่าน",
    });
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: { xs: 2, sm: 3 },
        background:
          `radial-gradient(circle at 15% 15%, ${C.redSoft} 0%, transparent 45%), radial-gradient(circle at 85% 85%, ${C.redTint} 0%, transparent 45%), ${C.page}`,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 960,
          display: "flex",
          borderRadius: 4,
          overflow: "hidden",
          boxShadow: "0 24px 60px -20px rgba(185,28,28, 0.35)",
        }}
      >
        {/* Left brand panel */}
        <Box
          sx={{
            display: { xs: "none", md: "flex" },
            flexDirection: "column",
            justifyContent: "space-between",
            width: "45%",
            p: 5,
            position: "relative",
            overflow: "hidden",
            background: BRAND_GRADIENT,
            color: C.white,
          }}
        >
          <Box
            sx={{
              position: "absolute",
              top: -60,
              right: -60,
              width: 220,
              height: 220,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.08)",
            }}
          />
          <Box
            sx={{
              position: "absolute",
              bottom: -80,
              left: -60,
              width: 260,
              height: 260,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.06)",
            }}
          />

          <Box sx={{ position: "relative", zIndex: 1 }}>
            <Box
              component="img"
              src={appLogoFor({ on: "dark", layout: "stacked" }, org)}
              alt="TidTam"
              /* ⚠️ 88 ไม่ใช่ 220 เหมือนตอนที่โลโก้ยังเป็นกรอบเรียงแนวตั้ง — ตอนนี้เป็นตัวอักษรบรรทัดเดียว
                 ตั้ง 220 แล้วคำจะกว้างจนชนขอบแผงและใหญ่กลบหัวข้อที่อยู่ใต้มัน */
              sx={{ height: 88, maxWidth: "100%", objectFit: "contain", mb: 1.5, filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.15))" }}
            />
            <Typography variant="h4" sx={{ fontWeight: FW.semi, mb: 1.5, lineHeight: 1.3 }}>
              ระบบบริหารจัดการช่าง
              {/* <br />
              งานบริการภาคสนาม */}
            </Typography>
            <Typography variant="body1" sx={{ opacity: 0.85, mb: 2, maxWidth: 320 }}>
              เชื่อมต่อทีมช่างและฝ่ายบริหารไว้ในที่เดียว บริหารงานได้ง่าย รวดเร็ว และแม่นยำ
            </Typography>
          </Box>

          <Stack spacing={2} sx={{ position: "relative", zIndex: 1 }}>
            {FEATURES.map((f) => (
              <Stack key={f.label} direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 36,
                    height: 36,
                    borderRadius: "10px",
                    background: "rgba(255,255,255,0.15)",
                    flexShrink: 0,
                  }}
                >
                  {f.icon}
                </Box>
                <Typography variant="body2" sx={{ opacity: 0.9 }}>
                  {f.label}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Box>

        {/* Right form panel */}
        <Box
          sx={{
            width: { xs: "100%", md: "55%" },
            bgcolor: "background.paper",
            px: { xs: 3, sm: 6 },
            py: { xs: 5, sm: 7 },
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
          }}
        >
          <Box
            component="img"
            src={appLogoFor({ on: "light" }, org)}
            alt="TidTam"
            sx={{ height: 40, maxWidth: "100%", objectFit: "contain", objectPosition: "left center", mb: 2.5, display: { xs: "block", md: "none" } }}
          />

          <Typography variant="h5" sx={{ fontWeight: FW.semi, mb: 0.5 }}>
            เข้าสู่ระบบ
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
            กรอกข้อมูลบัญชีของคุณเพื่อเข้าใช้งานระบบ
          </Typography>

          <Box component="form" onSubmit={handleLogin} noValidate>
            <TextField
              fullWidth
              label="ชื่อผู้ใช้ / อีเมล"
              variant="outlined"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              error={Boolean(errors.username)}
              helperText={errors.username}
              autoComplete="username"
              sx={{ mb: 2.5, ...redFieldSx }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <PersonOutlineIcon color="action" fontSize="small" />
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              fullWidth
              label="รหัสผ่าน"
              type={showPassword ? "text" : "password"}
              variant="outlined"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={Boolean(errors.password)}
              helperText={errors.password}
              autoComplete="current-password"
              sx={redFieldSx}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <LockOutlinedIcon color="action" fontSize="small" />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((v) => !v)}
                      edge="end"
                      size="small"
                      tabIndex={-1}
                    >
                      {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{ mt: 0.5, mb: 3.5 }}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    sx={{ color: "text.secondary", "&.Mui-checked": { color: ACCENT } }}
                  />
                }
                label={<Typography variant="body2">จดจำฉัน</Typography>}
              />
              <Typography
                variant="body2"
                onClick={handleForgotPassword}
                sx={{
                  color: ACCENT,
                  cursor: "pointer",
                  fontWeight: FW.medium,
                  "&:hover": { textDecoration: "underline" },
                }}
              >
                ลืมรหัสผ่าน?
              </Typography>
            </Stack>

            <Button
              type="submit"
              fullWidth
              disabled={loading}
              sx={{
                py: 1.3,
                borderRadius: 2.5,
                color: C.white,
                fontWeight: FW.semi,
                fontSize: FS.lg,
                textTransform: "none",
                background: BRAND_GRADIENT,
                boxShadow: "0 10px 25px -8px rgba(220, 38, 38, 0.5)",
                "&:hover": {
                  background: BRAND_GRADIENT,
                  boxShadow: "0 12px 28px -6px rgba(220, 38, 38, 0.65)",
                },
                "&.Mui-disabled": {
                  background: BRAND_GRADIENT,
                  opacity: 0.7,
                  color: C.white,
                },
              }}
            >
              {loading ? <CircularProgress size={22} sx={{ color: C.white }} /> : "เข้าสู่ระบบ"}
            </Button>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
};

export default Login;
