import { Router } from "express";
import { prisma } from "../_lib/prisma.js";
import { requireAdmin } from "../_lib/auth.js";

const router = Router();

const VALID_STATUSES = ["PENDING", "VERIFIED", "REJECTED"];
const VALID_LEVELS = [
  "DEPARTMENT",
  "INSTITUTE",
  "REGIONAL",
  "NATIONAL",
  "INTERNATIONAL",
];

// GET /api/admin/achievements — daftar pengajuan prestasi untuk antrean verifikasi admin
router.get("/admin/achievements", requireAdmin, async (req, res) => {
  const { status, level, q } = req.query;

  const where = {};
  if (status && VALID_STATUSES.includes(String(status))) {
    where.status = String(status);
  }
  if (level && VALID_LEVELS.includes(String(level))) {
    where.level = String(level);
  }
  if (q && String(q).trim()) {
    const keyword = String(q).trim();
    where.OR = [
      { title: { contains: keyword, mode: "insensitive" } },
      { competitionName: { contains: keyword, mode: "insensitive" } },
      { competitionOrganizer: { contains: keyword, mode: "insensitive" } },
      { user: { name: { contains: keyword, mode: "insensitive" } } },
      { user: { nrp: { contains: keyword, mode: "insensitive" } } },
    ];
  }

  const items = await prisma.achievement.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          nrp: true,
          email: true,
          department: true,
        },
      },
      verifiedBy: {
        select: { id: true, name: true },
      },
    },
    orderBy: [{ createdAt: "asc" }],
  });

  res.json({ items });
});

// PATCH /api/admin/achievements/:id — setujui atau tolak prestasi mahasiswa
router.patch("/admin/achievements/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Prestasi tidak ditemukan" });
  }

  const { status, rejectionReason } = req.body ?? {};
  if (status !== "VERIFIED" && status !== "REJECTED") {
    return res.status(400).json({
      error: "Status verifikasi harus VERIFIED atau REJECTED",
      errors: { status: "Pilih status VERIFIED atau REJECTED" },
    });
  }

  const reason =
    typeof rejectionReason === "string" ? rejectionReason.trim() : "";
  if (status === "REJECTED" && !reason) {
    return res.status(400).json({
      error: "Alasan penolakan wajib diisi",
      errors: {
        rejectionReason: "Alasan penolakan wajib diisi jika prestasi ditolak",
      },
    });
  }

  const existing = await prisma.achievement.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: "Prestasi tidak ditemukan" });
  }

  const achievement = await prisma.achievement.update({
    where: { id },
    data: {
      status,
      rejectionReason: status === "REJECTED" ? reason : null,
      reviewedAt: new Date(),
      verifiedById: req.user.id,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          nrp: true,
          email: true,
          department: true,
        },
      },
      verifiedBy: {
        select: { id: true, name: true },
      },
    },
  });

  res.json({ achievement });
});

export default router;
