-- Sync any drift from prior db push (safe idempotent)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_url" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "accommodation" TEXT DEFAULT 'Day Scholar';
ALTER TABLE "subjects" ADD COLUMN IF NOT EXISTS "scheme" TEXT NOT NULL DEFAULT 'VTU 2022';

-- Add GPS to VerificationMethod enum
ALTER TYPE "VerificationMethod" ADD VALUE IF NOT EXISTS 'GPS';

-- Create classrooms table
CREATE TABLE IF NOT EXISTS "classrooms" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "building" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "radius_meters" INTEGER NOT NULL DEFAULT 30,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "classrooms_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "classrooms_name_key" ON "classrooms"("name");

-- Extend class_sessions for GPS and Barcode session modes
ALTER TABLE "class_sessions"
    ADD COLUMN IF NOT EXISTS "classroom_id" TEXT,
    ADD COLUMN IF NOT EXISTS "attendance_method" "VerificationMethod" NOT NULL DEFAULT 'DYNAMIC_CODE',
    ADD COLUMN IF NOT EXISTS "gps_latitude" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "gps_longitude" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "gps_radius_meters" INTEGER,
    ADD COLUMN IF NOT EXISTS "max_gps_accuracy_meters" INTEGER;

DO $$ BEGIN
    ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_classroom_id_fkey"
        FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Extend attendance_records to track method and verification metadata
ALTER TABLE "attendance_records"
    ADD COLUMN IF NOT EXISTS "method" "VerificationMethod" NOT NULL DEFAULT 'DYNAMIC_CODE',
    ADD COLUMN IF NOT EXISTS "verification_meta" JSONB;

-- Extend attendance_policies with GPS and Barcode configuration
ALTER TABLE "attendance_policies"
    ADD COLUMN IF NOT EXISTS "gps_enabled" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "barcode_enabled" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "default_gps_radius_meters" INTEGER NOT NULL DEFAULT 30,
    ADD COLUMN IF NOT EXISTS "max_gps_accuracy_meters" INTEGER NOT NULL DEFAULT 30;
