-- CreateTable
CREATE TABLE "admin_login_rate_limits" (
    "ip_hash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "reset_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admin_login_rate_limits_pkey" PRIMARY KEY ("ip_hash")
);

-- CreateIndex
CREATE INDEX "admin_login_rate_limits_reset_at_idx" ON "admin_login_rate_limits"("reset_at");
