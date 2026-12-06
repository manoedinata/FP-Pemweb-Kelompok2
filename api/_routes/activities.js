import { Router } from "express";
import { prisma } from "../_lib/prisma.js";

const router = Router();

const VALID_CATEGORIES = ["EVENT", "SCHOLARSHIP", "SEMINAR", "COMPETITION"];
const ACTIVE_REG_STATUSES = ["PENDING", "ACCEPTED"];

// Shared with activityManagement.js so create/edit answer in the same shape as GET /activities/:id
export const activityDetailInclude = {
  organization: {
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      logoUrl: true,
      contact: true,
    },
  },
  _count: {
    select: {
      registrations: {
        where: { status: { in: ACTIVE_REG_STATUSES } },
      },
    },
  },
};

export function toActivityDetail(activity) {
  return {
    ...activity,
    activeRegistrationsCount: activity._count.registrations,
  };
}

function isRegistrationOpen(activity, now) {
  if (!activity.registrationEnabled || activity.registrationClosed)
    return false;
  if (
    activity.registrationDeadline &&
    new Date(activity.registrationDeadline) < now
  )
    return false;
  return true;
}

function compareDefault(a, b, now) {
  const aOpen = isRegistrationOpen(a, now) ? 0 : 1;
  const bOpen = isRegistrationOpen(b, now) ? 0 : 1;
  if (aOpen !== bOpen) return aOpen - bOpen;

  const aDeadline = a.registrationDeadline
    ? new Date(a.registrationDeadline).getTime()
    : Number.MAX_SAFE_INTEGER;
  const bDeadline = b.registrationDeadline
    ? new Date(b.registrationDeadline).getTime()
    : Number.MAX_SAFE_INTEGER;

  if (aDeadline !== bDeadline) return aDeadline - bDeadline;
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

router.get("/activities", async (req, res, next) => {
  try {
    const rawCategory =
      typeof req.query.category === "string"
        ? req.query.category.trim().toUpperCase()
        : "";
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const status =
      typeof req.query.status === "string"
        ? req.query.status.trim().toLowerCase()
        : "";
    const from =
      typeof req.query.from === "string" ? req.query.from.trim() : "";
    const to = typeof req.query.to === "string" ? req.query.to.trim() : "";
    const org = typeof req.query.org === "string" ? req.query.org.trim() : "";
    // upcoming=true hides activities that are already over (Home rows, Brief §4.1)
    const upcoming = req.query.upcoming === "true";
    const sort =
      typeof req.query.sort === "string"
        ? req.query.sort.trim().toLowerCase()
        : "default";
    const page = Math.max(
      1,
      Number.parseInt(String(req.query.page ?? "1"), 10) || 1,
    );
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(String(req.query.limit ?? "12"), 10) || 12),
    );

    if (
      rawCategory &&
      rawCategory !== "ALL" &&
      !VALID_CATEGORIES.includes(rawCategory)
    ) {
      return res.status(400).json({
        error: "Kategori tidak valid",
        errors: {
          category: `Pilih salah satu: ${VALID_CATEGORIES.join(", ")}`,
        },
      });
    }

    const now = new Date();
    const where = {
      isHidden: false,
      organization: {
        isHidden: false,
        ...(org ? { slug: org } : {}),
      },
    };

    if (rawCategory && rawCategory !== "ALL") {
      where.category = rawCategory;
    }

    if (q) {
      where.title = { contains: q, mode: "insensitive" };
    }

    if (from || to) {
      where.startDate = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }

    if (status === "open") {
      where.registrationEnabled = true;
      where.registrationClosed = false;
      where.AND = [
        {
          OR: [
            { registrationDeadline: null },
            { registrationDeadline: { gte: now } },
          ],
        },
      ];
    } else if (status === "closed") {
      where.OR = [
        { registrationEnabled: false },
        { registrationClosed: true },
        { registrationDeadline: { lt: now } },
      ];
    }

    if (upcoming) {
      where.AND = [
        ...(where.AND ?? []),
        {
          OR: [
            { endDate: { gte: now } },
            { endDate: null, startDate: { gte: now } },
          ],
        },
      ];
    }

    const rows = await prisma.activity.findMany({
      where,
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
          },
        },
        _count: {
          select: {
            registrations: {
              where: { status: { in: ACTIVE_REG_STATUSES } },
            },
          },
        },
      },
    });

    const sorted = [...rows].sort((a, b) => {
      if (sort === "newest") {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      if (sort === "deadline") {
        const aDl = a.registrationDeadline
          ? new Date(a.registrationDeadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        const bDl = b.registrationDeadline
          ? new Date(b.registrationDeadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        return aDl - bDl;
      }
      return compareDefault(a, b, now);
    });

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const startIndex = (safePage - 1) * limit;
    const items = sorted.slice(startIndex, startIndex + limit).map((item) => ({
      ...item,
      activeRegistrationsCount: item._count.registrations,
    }));

    return res.json({
      items,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/activities/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
    }

    const activity = await prisma.activity.findFirst({
      where: {
        id,
        isHidden: false,
        organization: { isHidden: false },
      },
      include: activityDetailInclude,
    });

    if (!activity) {
      return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
    }

    return res.json({ activity: toActivityDetail(activity) });
  } catch (err) {
    return next(err);
  }
});

export default router;
