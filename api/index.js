import express from "express";
import cookieParser from "cookie-parser";
import healthRouter from "./_routes/health.js";
import authRouter from "./_routes/auth.js";
import activitiesRouter from "./_routes/activities.js";
import activityManagementRouter from "./_routes/activityManagement.js";
import registrationsRouter from "./_routes/registrations.js";
import bookmarksRouter from "./_routes/bookmarks.js";
import organizationsRouter from "./_routes/organizations.js";
import membersRouter from "./_routes/members.js";
import achievementsRouter from "./_routes/achievements.js";
import usersRouter from "./_routes/users.js";
import adminAchievementsRouter from "./_routes/adminAchievements.js";
import adminModerationRouter from "./_routes/adminModeration.js";
import adminUsersRouter from "./_routes/adminUsers.js";

const app = express();

app.use(express.json());
app.use(cookieParser());

// All routes live under /api so they don't clash with frontend routes
app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api", activitiesRouter);
app.use("/api", activityManagementRouter);
// spans /activities/:id/registrations, /registrations/:id and /me/registrations
app.use("/api", registrationsRouter);
app.use("/api", bookmarksRouter);
app.use("/api", organizationsRouter);
app.use("/api", membersRouter);
app.use("/api", achievementsRouter);
app.use("/api", usersRouter);
app.use("/api", adminAchievementsRouter);
app.use("/api", adminModerationRouter);
app.use("/api", adminUsersRouter);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
