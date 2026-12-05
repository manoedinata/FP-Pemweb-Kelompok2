import { Router } from "express";
import { prisma } from "../_lib/prisma.js";
import { requireAdmin } from "../_lib/auth.js";

const router = Router();

const VALID_CATEGORIES = ["EVENT", "SCHOLARSHIP", "SEMINAR", "COMPETITION"];

// GET /api/admin/activities — daftar seluruh kegiatan (termasuk yang isHidden: true) untuk moderasi
router.get("/admin/activities", requireAdmin, async (req, res) => {
  const { q, category, hidden } = req.query;

  const where = {};
  if (category && VALID_CATEGORIES.includes(String(category))) {
    where.category = String(category);
  }
  if (hidden === "true") {
    where.isHidden = true;
  } else if (hidden === "false") {
    where.isHidden = false;
  }
  if (q && String(q).trim()) {
    const keyword = String(q).trim();
    where.OR = [
      { title: { contains: keyword, mode: "insensitive" } },
      { summary: { contains: keyword, mode: "insensitive" } },
      { organization: { name: { contains: keyword, mode: "insensitive" } } },
    ];
  }

  const items = await prisma.activity.findMany({
    where,
    include: {
      organization: {
        select: { id: true, name: true, slug: true, isHidden: true },
      },
      createdBy: {
        select: { id: true, name: true, nrp: true },
      },
      _count: {
        select: { registrations: true },
      },
    },
    orderBy: [{ createdAt: "desc" }],
  });

  res.json({ items });
});

// PATCH /api/admin/activities/:id — sembunyikan (take down) atau tampilkan kembali kegiatan
router.patch("/admin/activities/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
  }

  if (typeof req.body?.isHidden !== "boolean") {
    return res.status(400).json({
      error: "Field isHidden harus bernilai boolean (true/false)",
      errors: { isHidden: "Nilai isHidden tidak valid" },
    });
  }

  const existing = await prisma.activity.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
  }

  const activity = await prisma.activity.update({
    where: { id },
    data: { isHidden: req.body.isHidden },
    include: {
      organization: {
        select: { id: true, name: true, slug: true, isHidden: true },
      },
      createdBy: {
        select: { id: true, name: true, nrp: true },
      },
      _count: {
        select: { registrations: true },
      },
    },
  });

  res.json({ activity });
});

// GET /api/admin/organizations — daftar seluruh Penyelenggara (termasuk yang isHidden: true) untuk moderasi
router.get("/admin/organizations", requireAdmin, async (req, res) => {
  const { q, hidden } = req.query;

  const where = {};
  if (hidden === "true") {
    where.isHidden = true;
  } else if (hidden === "false") {
    where.isHidden = false;
  }
  if (q && String(q).trim()) {
    const keyword = String(q).trim();
    where.OR = [
      { name: { contains: keyword, mode: "insensitive" } },
      { slug: { contains: keyword, mode: "insensitive" } },
      { description: { contains: keyword, mode: "insensitive" } },
    ];
  }

  const items = await prisma.organization.findMany({
    where,
    include: {
      _count: {
        select: { activities: true, members: true },
      },
    },
    orderBy: [{ createdAt: "desc" }],
  });

  res.json({ items });
});

// PATCH /api/admin/organizations/:id — sembunyikan (take down) atau pulihkan Penyelenggara
router.patch("/admin/organizations/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(404).json({ error: "Penyelenggara tidak ditemukan" });
  }

  if (typeof req.body?.isHidden !== "boolean") {
    return res.status(400).json({
      error: "Field isHidden harus bernilai boolean (true/false)",
      errors: { isHidden: "Nilai isHidden tidak valid" },
    });
  }

  const existing = await prisma.organization.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: "Penyelenggara tidak ditemukan" });
  }

  const organization = await prisma.organization.update({
    where: { id },
    data: { isHidden: req.body.isHidden },
    include: {
      _count: {
        select: { activities: true, members: true },
      },
    },
  });

  res.json({ organization });
});

export default router;
