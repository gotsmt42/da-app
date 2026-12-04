import { C, FW } from "@/shared/theme";
import { useState, useEffect, useMemo } from "react";
import useRealtime from "@/shared/realtime/useRealtime";
import FileService from "@/shared/services/FileService";
import AuthService from "@/shared/services/authService";
import Swal from "@/shared/ui/swal";

import moment from "moment";
import { Link } from "react-router-dom";
import API from "@/shared/api/axiosInstance";

import {
  Box,
  Paper,
  Grid,
  Checkbox,
  Chip,
  IconButton,
  InputBase,
  TextField,
  Avatar,
  Tooltip,
  Skeleton,
  Button,
  Pagination,
  Stack,
  Typography,
  Fade,
} from "@mui/material";

import Add from "@mui/icons-material/AddRounded";
import SearchIcon from "@mui/icons-material/SearchRounded";
import FolderOpen from "@mui/icons-material/FolderOpenRounded";
import DownloadIcon from "@mui/icons-material/DownloadRounded";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlinedIcon from "@mui/icons-material/EditRounded";
import CheckIcon from "@mui/icons-material/CheckRounded";
import CloseIcon from "@mui/icons-material/CloseRounded";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdfRounded";
import TableChartIcon from "@mui/icons-material/TableChartRounded";
import ImageIcon from "@mui/icons-material/ImageRounded";
import ArticleIcon from "@mui/icons-material/ArticleRounded";
import ArchiveIcon from "@mui/icons-material/ArchiveRounded";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFileRounded";
import InventoryOutlinedIcon from "@mui/icons-material/InventoryRounded";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import { PageHeader, PRIMARY_BTN_SX, PAGE_SX } from "@/shared/ui/PageKit";
import { FilterArea } from "@/shared/ui/MobileFilterSheet";
import { formatThai } from "@/shared/utils/thaiDate";

// ---- Design tokens -------------------------------------------------------
// ✅ ผู้ใช้สั่ง (3 ต.ค. 2569): "หน้าเอกสารยังไม่เข้าธีม" — เดิมใช้โทนเขียวหม่น/ครีมของตัวเอง ไม่เหมือนหน้าไหนในแอป
//    เปลี่ยนเป็นชุดสีกลางของแอป (PageKit: เทา/ขาว + น้ำเงินเป็นสีเลือก)
const COLOR = {
  bg: C.surface,
  surface: C.white,
  ink: C.ink,
  sub: C.muted,
  line: C.line,
  accent: C.blue,
  accentSoft: C.blueSoft,
  accentDeep: C.blueDark,
  danger: C.red,
  dangerSoft: C.redSoft,
  gold: C.faint,
};

// ✅ ใช้ฟอนต์ชุดเดียวกับทั้งแอป (ตัวแปร --app-font ที่ตั้งไว้ใน src/index.css) — เดิมไฟล์นี้ประกาศ
// ฟอนต์เองแยกต่างหาก และ FONT_UI ยังเป็นคนละตัวกับ FONT_DISPLAY (Noto Sans Thai vs IBM Plex Sans Thai)
// ทำให้หน้า "เอกสาร" ใช้ฟอนต์ไม่ตรงกับหน้าอื่นในแอป และภายในหน้าเดียวกันเองก็ยังปนกัน 2 แบบ
// ⚠️ Noto Sans Thai ไม่ได้ถูกโหลดมาด้วยซ้ำ (index.html โหลดแค่ IBM Plex Sans Thai) — ที่ผ่านมาข้อความ
// ที่ใช้ FONT_UI จึงตกไปใช้ฟอนต์สำรองของระบบมาตลอด
const FONT_DISPLAY = `var(--app-font)`;
const FONT_UI = `var(--app-font)`;

// ---- File-type visual language ------------------------------------------
const fileVisual = (filename = "") => {
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  if (["pdf"].includes(ext))
    return { icon: PictureAsPdfIcon, color: C.red, label: "PDF" };
  if (["xls", "xlsx", "csv"].includes(ext))
    return { icon: TableChartIcon, color: C.green, label: ext.toUpperCase() };
  if (["doc", "docx"].includes(ext))
    return { icon: ArticleIcon, color: C.blue, label: ext.toUpperCase() };
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext))
    return { icon: ImageIcon, color: C.amber, label: ext.toUpperCase() };
  if (["zip", "rar", "7z"].includes(ext))
    return { icon: ArchiveIcon, color: C.muted, label: ext.toUpperCase() };
  return { icon: InsertDriveFileIcon, color: C.muted, label: ext.toUpperCase() || "FILE" };
};

const PAGE_SIZE = 8;

const ShowFiles = () => {
  const [files, setFiles] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [dateSearch, setDateSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [page, setPage] = useState(1);

  const [editingRowId, setEditingRowId] = useState(null);
  const [editedName, setEditedName] = useState("");


  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await FileService.getUserFiles();
      setFiles(res.userFiles || []);
      // ⚠️ อัปเดตแบบเงียบ (เรียลไทม์) ต้องไม่ล้างสิ่งที่ผู้ใช้เลือก/ค้นหาค้างไว้
      if (!silent) {
        setSelectedRows([]);
        setSearch("");
        setDateSearch("");
        setPage(1);
      }
    } catch (error) {
      console.error("Error fetching files:", error);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // ✅ เรียลไทม์: อัปโหลด/ลบไฟล์จากเครื่องอื่น → รายการไฟล์อัปเดตทันที
  useRealtime("files", () => { fetchData(true); });

  // ---- Derived filtering (single pass, replaces the old 3 useEffects) ---
  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    const us = userSearch.toLowerCase();
    return files.filter((file) => {
      const fileName = file.filename?.toLowerCase() || "";
      const updated = moment(file.updatedAt).format("YYYY-MM-DD HH:mm:ss");
      const category = (file.category || "").toLowerCase();
      const username = file.user?.username?.toLowerCase() || "";

      const matchesSearch = s === "" || fileName.includes(s) || updated.includes(s);
      const matchesUser = us === "" || username.includes(us);
      const matchesCategory = categorySearch === "" || category.includes(categorySearch.toLowerCase());
      const matchesDate = dateSearch === "" || updated.includes(dateSearch);

      return matchesSearch && matchesUser && matchesCategory && matchesDate;
    });
  }, [files, search, userSearch, categorySearch, dateSearch]);

  const sortedData = useMemo(
    () => filtered.slice().sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)),
    [filtered]
  );

  const pageCount = Math.max(1, Math.ceil(sortedData.length / PAGE_SIZE));
  const pagedData = sortedData.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > pageCount) setPage(1);
  }, [pageCount, page]);

  const uniqueUser = [...new Set(files.map((f) => f.user?.username).filter(Boolean))];
  const uniqueCategory = [
    ...new Set(
      files
        .map((f) => f.category)
        .filter((cat) => cat && cat !== "uncategorized" && cat.trim() !== "")
    ),
  ];

  const clearFilters = () => {
    setSearch("");
    setUserSearch("");
    setCategorySearch("");
    setDateSearch("");
  };

  const hasActiveFilters = search || userSearch || categorySearch || dateSearch;

  // ---- Selection ----------------------------------------------------------
  const isSelected = (id) => selectedRows.some((r) => r._id === id);

  const toggleSelect = (file) => {
    setSelectedRows((prev) =>
      isSelected(file._id) ? prev.filter((r) => r._id !== file._id) : [...prev, file]
    );
  };

  const toggleSelectAllOnPage = () => {
    const allSelected = pagedData.every((f) => isSelected(f._id));
    if (allSelected) {
      setSelectedRows((prev) => prev.filter((r) => !pagedData.some((f) => f._id === r._id)));
    } else {
      const merged = [...selectedRows];
      pagedData.forEach((f) => {
        if (!isSelected(f._id)) merged.push(f);
      });
      setSelectedRows(merged);
    }
  };

  // ---- Delete ---------------------------------------------------------------
  const swalDelete = () =>
    Swal.fire({
      title: "ยืนยันการลบไฟล์?",
      text: "ไฟล์ที่ถูกลบจะไม่สามารถกู้คืนได้",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบไฟล์",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: COLOR.danger,
    });

  const handleDelete = async () => {
    if (selectedRows.length === 0) return;
    const result = await swalDelete();
    if (!result.isConfirmed) return;

    setLoading(true);
    try {
      await Promise.all(
        selectedRows.map((row) =>
          FileService.deleteFile(row._id).catch((e) => console.error("Error deleting file:", e))
        )
      );
      setSelectedRows([]);
      await fetchData();
      Swal.fire("ลบไฟล์สำเร็จ", "", "success");
    } catch (error) {
      console.error("Error deleting files:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRow = async (rowId) => {
    const result = await swalDelete();
    if (!result.isConfirmed) return;

    setLoading(true);
    try {
      await FileService.deleteFile(rowId);
      await fetchData();
      Swal.fire("ลบไฟล์สำเร็จ", "", "success");
    } catch (error) {
      console.error("Error deleting file:", error);
    } finally {
      setLoading(false);
    }
  };

  // ---- Download ---------------------------------------------------------------
  const downloadFile = async (fileUrl, fileName) => {
    try {
      const userData = await AuthService.getUserData();
      const downloadUrl = fileUrl.startsWith("http")
        ? fileUrl
        : `${API.defaults.baseURL.replace(/\/api$/, "")}${fileUrl}`;

      const response = await fetch(downloadUrl, {
        headers: { Authorization: `Bearer ${userData.token}` },
      });
      if (!response.ok) throw new Error("Failed to download file");

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Error downloading file:", error);
      Swal.fire("ดาวน์โหลดไฟล์ไม่สำเร็จ", "", "error");
    }
  };

  const handleDownload = async () => {
    if (selectedRows.length === 0) {
      Swal.fire("ยังไม่ได้เลือกไฟล์", "กรุณาเลือกไฟล์ที่ต้องการดาวน์โหลด", "warning");
      return;
    }
    const result = await Swal.fire({
      title: "ยืนยันการดาวน์โหลด?",
      text: `คุณต้องการดาวน์โหลด ${selectedRows.length} ไฟล์ใช่หรือไม่`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ดาวน์โหลด",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: COLOR.accent,
    });
    if (!result.isConfirmed) return;

    Swal.fire({
      title: "กำลังดาวน์โหลด...",
      html: `
        <div style="width:100%;background:${COLOR.line};border-radius:6px;overflow:hidden;">
          <div id="progress-bar" style="width:0%;height:10px;background:${COLOR.accent};"></div>
        </div>
        <p id="progress-text" style="margin-top:10px;">0 / ${selectedRows.length} ไฟล์</p>
      `,
      allowOutsideClick: false,
      showConfirmButton: false,
      didOpen: () => {
        let completed = 0;
        selectedRows.forEach((row, index) => {
          setTimeout(async () => {
            try {
              await downloadFile(row.url, row.filename);
            } catch (e) {
              console.error(e);
            }
            completed++;
            const percent = Math.round((completed / selectedRows.length) * 100);
            const bar = Swal.getHtmlContainer()?.querySelector("#progress-bar");
            const text = Swal.getHtmlContainer()?.querySelector("#progress-text");
            if (bar) bar.style.width = percent + "%";
            if (text) text.textContent = `${completed} / ${selectedRows.length} ไฟล์`;
            if (completed === selectedRows.length) {
              Swal.fire("ดาวน์โหลดเสร็จสิ้น!", "", "success");
            }
          }, index * 500);
        });
      },
    });
  };

  // ---- Inline rename ---------------------------------------------------------------
  const startEdit = (file) => {
    setEditingRowId(file._id);
    setEditedName(file.filename);
  };

  const cancelEdit = () => {
    setEditingRowId(null);
    setEditedName("");
  };

  const handleInlineEdit = async (fileId, newName) => {
    if (!newName.trim()) {
      Swal.fire("ชื่อไฟล์ไม่ถูกต้อง", "กรุณาใส่ชื่อไฟล์", "warning");
      return;
    }
    try {
      await FileService.updateFile(fileId, { filename: newName });
      await fetchData();
    } catch (error) {
      Swal.fire("แก้ไขชื่อไฟล์ไม่สำเร็จ", "", "error");
    } finally {
      cancelEdit();
    }
  };

  const allOnPageSelected = pagedData.length > 0 && pagedData.every((f) => isSelected(f._id));

  return (
    <Box sx={{ ...PAGE_SX, fontFamily: FONT_UI, color: COLOR.ink }}>
      {/* 🔁 (21 ต.ค. 2569 ผู้ใช้: "หน้าเอกสารปรับ UX/UI ใหม่ จัดวาง ดูง่าย") — หน้านี้เหลือแค่ "คลังไฟล์" (ไฟล์ทั่วไป)
          เอกสารประจำงานย้ายเป็นแท็บของตัวเองในหน้าเอกสาร (ไม่มีสวิตช์ซ้อนในแท็บอีกชั้น) */}
      <PageHeader
        icon={<FolderOpen />}
        title="คลังไฟล์"
        subtitle="ไฟล์ทั่วไปที่อัปโหลดเก็บไว้ (ไม่ผูกกับงาน) — แบบฟอร์ม · คู่มือ · เอกสารบริษัท"
        actions={
          <Button component={Link} to="/fileupload" variant="contained" startIcon={<Add />}
            sx={{ ...PRIMARY_BTN_SX, height: 40 }}>อัปโหลด</Button>
        }
      />

        <Box>
          {/* ✅ มือถือ: ค้นหา/ตัวกรองอยู่ในแผ่นล่าง (FilterArea) */}
          <FilterArea count={(search ? 1 : 0) + (userSearch ? 1 : 0) + (dateSearch ? 1 : 0) + (categorySearch ? 1 : 0)}
            summary={`${sortedData.length.toLocaleString()} ไฟล์`} resultLabel={`ดูผลลัพธ์ ${sortedData.length.toLocaleString()} ไฟล์`}
            onClear={clearFilters}
            chips={[
              search && { key: "q", label: `ค้นหา: ${search}`, onDelete: () => setSearch("") },
              userSearch && { key: "u", label: "ผู้อัปโหลด", onDelete: () => setUserSearch("") },
              dateSearch && { key: "d", label: "วันที่อัปเดต", onDelete: () => setDateSearch("") },
              categorySearch && { key: "c", label: categorySearch, onDelete: () => setCategorySearch("") },
            ]}>
          {/* Toolbar */}
          <Paper
            variant="outlined"
            sx={{ p: 2, borderRadius: 3, mb: 2.5, borderColor: COLOR.line, bgcolor: COLOR.surface }}
          >
            <Grid container spacing={1.5} alignItems="center">
              <Grid item xs={12} md={4}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    bgcolor: COLOR.bg,
                    borderRadius: 2.5,
                    px: 1.5,
                    py: 0.75,
                    border: `1px solid ${COLOR.line}`,
                  }}
                >
                  <SearchIcon sx={{ fontSize: 20, color: COLOR.sub, mr: 1 }} />
                  <InputBase
                    fullWidth
                    placeholder="ค้นหาชื่อไฟล์หรือวันที่แก้ไข..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    sx={{ fontFamily: FONT_UI, fontSize: 14 }}
                  />
                </Box>
              </Grid>

              <Grid item xs={12} sm={6} md={2.5}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  SelectProps={{ native: true }}
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  sx={{
                    "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: COLOR.bg },
                  }}
                >
                  <option value="">อัปโหลดโดย (ทั้งหมด)</option>
                  {uniqueUser.map((username, idx) => {
                    const userFile = files.find((f) => f.user?.username === username);
                    return (
                      <option key={idx} value={username}>
                        {userFile?.user?.fname} {userFile?.user?.lname}
                      </option>
                    );
                  })}
                </TextField>
              </Grid>

              <Grid item xs={12} sm={6} md={2.5}>
                <ThaiDatePicker
                  label="วันที่อัปเดต"
                  value={dateSearch}
                  onChange={setDateSearch}
                  textFieldProps={{
                    sx: { "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: COLOR.bg } },
                  }}
                />
              </Grid>

              <Grid item xs={12} md={3} sx={{ display: "flex", justifyContent: { xs: "flex-start", md: "flex-end" }, gap: 1 }}>
                {hasActiveFilters && (
                  <Button
                    onClick={clearFilters}
                    size="small"
                    sx={{ color: COLOR.sub, textTransform: "none", fontFamily: FONT_UI }}
                  >
                    ล้างตัวกรอง
                  </Button>
                )}
              </Grid>
            </Grid>

            {uniqueCategory.length > 0 && (
              <Stack direction="row" spacing={1} sx={{ mt: 1.75, flexWrap: "wrap", rowGap: 1 }}>
                <Chip
                  label="ทั้งหมด"
                  onClick={() => setCategorySearch("")}
                  size="small"
                  sx={{
                    fontFamily: FONT_UI,
                    fontWeight: FW.semi,
                    bgcolor: categorySearch === "" ? COLOR.accentSoft : COLOR.bg,
                    color: categorySearch === "" ? COLOR.accentDeep : COLOR.sub,
                    border: categorySearch === "" ? `1px solid ${C.blueLine}` : "1px solid transparent",
                  }}
                />
                {uniqueCategory.slice(0, 10).map((cat) => (
                  <Chip
                    key={cat}
                    label={cat}
                    onClick={() => setCategorySearch(cat)}
                    size="small"
                    sx={{
                      fontFamily: FONT_UI,
                      fontWeight: FW.medium,
                      bgcolor: categorySearch === cat ? COLOR.accentSoft : COLOR.bg,
                      color: categorySearch === cat ? COLOR.accentDeep : COLOR.sub,
                      border: categorySearch === cat ? `1px solid ${COLOR.accent}` : "1px solid transparent",
                    }}
                  />
                ))}
              </Stack>
            )}
          </Paper>
          </FilterArea>

          {/* Bulk action bar */}
          <Fade in={selectedRows.length > 0}>
            <Paper
              variant="outlined"
              sx={{
                p: 1.5,
                mb: 2,
                borderRadius: 3,
                borderColor: COLOR.accent,
                bgcolor: COLOR.accentSoft,
                display: selectedRows.length > 0 ? "flex" : "none",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Typography sx={{ fontFamily: FONT_UI, fontWeight: FW.semi, color: COLOR.accentDeep, pl: 1 }}>
                เลือกแล้ว {selectedRows.length} ไฟล์
              </Typography>
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  startIcon={<DownloadIcon />}
                  onClick={handleDownload}
                  sx={{ textTransform: "none", fontFamily: FONT_UI, color: COLOR.accentDeep, fontWeight: FW.semi }}
                >
                  ดาวน์โหลด
                </Button>
                <Button
                  size="small"
                  startIcon={<DeleteOutlineIcon />}
                  onClick={handleDelete}
                  sx={{ textTransform: "none", fontFamily: FONT_UI, color: COLOR.danger, fontWeight: FW.semi }}
                >
                  ลบ
                </Button>
                <Button
                  size="small"
                  onClick={() => setSelectedRows([])}
                  sx={{ textTransform: "none", fontFamily: FONT_UI, color: COLOR.sub }}
                >
                  ยกเลิก
                </Button>
              </Stack>
            </Paper>
          </Fade>

          {/* Select-all-on-page row */}
          {pagedData.length > 0 && (
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1, pl: 0.5 }}>
              <Checkbox
                size="small"
                checked={allOnPageSelected}
                onChange={toggleSelectAllOnPage}
                sx={{ color: COLOR.sub, "&.Mui-checked": { color: COLOR.accent } }}
              />
              <Typography sx={{ fontFamily: FONT_UI, fontSize: 13, color: COLOR.sub }}>
                เลือกทั้งหมดในหน้านี้ · พบ {sortedData.length} ไฟล์
              </Typography>
            </Stack>
          )}

          {/* File grid */}
          {loading ? (
            <Stack spacing={1}>
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} variant="rounded" height={54} sx={{ borderRadius: 2.5 }} />)}
            </Stack>
          ) : pagedData.length === 0 ? (
            <Paper
              variant="outlined"
              sx={{
                borderRadius: 3,
                borderColor: COLOR.line,
                py: 8,
                textAlign: "center",
                bgcolor: COLOR.surface,
              }}
            >
              <InventoryOutlinedIcon sx={{ fontSize: 44, color: COLOR.line, mb: 1 }} />
              <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: FW.semi, color: COLOR.ink }}>
                ไม่พบไฟล์ที่ตรงกับตัวกรอง
              </Typography>
              <Typography sx={{ fontFamily: FONT_UI, color: COLOR.sub, fontSize: 14, mt: 0.5 }}>
                ลองปรับคำค้นหาหรือล้างตัวกรองดูอีกครั้ง
              </Typography>
            </Paper>
          ) : (
            // 🔁 (21 ต.ค. 2569 ผู้ใช้: "หน้าเอกสารปรับ UX/UI ใหม่ ดูง่าย สวยงาม") การ์ดสูงๆ ตารางละ 4 ใบ → รายการแถวเดียว
            //    แบบเดียวกับแท็บเอกสารประจำงาน: ไอคอนชนิดไฟล์ · ชื่อ · หมวด/ชนิด · ผู้อัปโหลด · วันที่ · ปุ่มทางขวา
            <Paper variant="outlined" sx={{ borderRadius: 3, borderColor: COLOR.line, overflow: "hidden", bgcolor: COLOR.surface }}>
              {pagedData.map((file, i) => {
                const visual = fileVisual(file.filename);
                const VisualIcon = visual.icon;
                const selected = isSelected(file._id);
                const isEditing = editingRowId === file._id;
                const who = [file.user?.fname, file.user?.lname].filter(Boolean).join(" ");
                return (
                  <Stack key={file._id} direction="row" alignItems="center" spacing={{ xs: 0.75, sm: 1.25 }}
                    sx={{
                      px: { xs: 1, sm: 1.5 }, py: 1, borderTop: i ? `1px solid ${COLOR.line}` : "none",
                      bgcolor: selected ? COLOR.accentSoft : "transparent",
                      "&:hover": { bgcolor: selected ? COLOR.accentSoft : COLOR.bg },
                    }}>
                    <Checkbox size="small" checked={selected} onChange={() => toggleSelect(file)}
                      sx={{ p: 0.5, color: COLOR.sub, "&.Mui-checked": { color: COLOR.accent } }} />
                    <Avatar variant="rounded" sx={{ bgcolor: `${visual.color}1A`, color: visual.color, width: 36, height: 36, borderRadius: 2, flexShrink: 0 }}>
                      <VisualIcon sx={{ fontSize: 19 }} />
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      {isEditing ? (
                        <TextField size="small" autoFocus fullWidth value={editedName}
                          onChange={(e) => setEditedName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleInlineEdit(file._id, editedName);
                            if (e.key === "Escape") cancelEdit();
                          }}
                          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, fontFamily: FONT_UI, height: 34 } }} />
                      ) : (
                        <Typography noWrap title={file.filename}
                          sx={{ fontFamily: FONT_UI, fontWeight: FW.semi, fontSize: 14, color: COLOR.ink, lineHeight: 1.35 }}>
                          {file.filename}
                        </Typography>
                      )}
                      <Typography noWrap sx={{ fontFamily: FONT_UI, fontSize: 12, color: COLOR.sub, lineHeight: 1.4, mt: 0.25 }}>
                        <Box component="span" sx={{ color: visual.color, fontWeight: FW.semi }}>{visual.label}</Box>
                        {file.category && file.category !== "uncategorized" ? ` · ${file.category}` : ""}
                        {who ? ` · ${who}` : ""}
                        {` · ${formatThai(moment(file.updatedAt), "D MMM YY")}`}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={0} sx={{ flexShrink: 0 }}>
                      {isEditing ? (
                        <>
                          <Tooltip title="บันทึก">
                            <IconButton size="small" onClick={() => handleInlineEdit(file._id, editedName)}>
                              <CheckIcon sx={{ fontSize: 18, color: COLOR.accent }} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="ยกเลิก">
                            <IconButton size="small" onClick={cancelEdit}>
                              <CloseIcon sx={{ fontSize: 18, color: COLOR.sub }} />
                            </IconButton>
                          </Tooltip>
                        </>
                      ) : (
                        <>
                          <Tooltip title="ดาวน์โหลด">
                            <IconButton size="small" onClick={() => downloadFile(file.url, file.filename)}>
                              <DownloadIcon sx={{ fontSize: 18, color: COLOR.sub }} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="เปลี่ยนชื่อ">
                            <IconButton size="small" onClick={() => startEdit(file)}>
                              <EditOutlinedIcon sx={{ fontSize: 17, color: COLOR.sub }} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="ลบไฟล์">
                            <IconButton size="small" onClick={() => handleDeleteRow(file._id)}>
                              <DeleteOutlineIcon sx={{ fontSize: 17, color: COLOR.danger }} />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                    </Stack>
                  </Stack>
                );
              })}
            </Paper>
          )}

          {/* Pagination */}
          {pageCount > 1 && (
            <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
              <Pagination
                count={pageCount}
                page={page}
                onChange={(_, v) => setPage(v)}
                shape="rounded"
                sx={{
                  "& .MuiPaginationItem-root": { fontFamily: FONT_UI },
                }}
              />
            </Box>
          )}
        </Box>
    </Box>
  );
};

export default ShowFiles;