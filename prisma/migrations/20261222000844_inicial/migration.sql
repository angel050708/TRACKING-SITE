-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'OPERATOR');

-- CreateEnum
CREATE TYPE "VehicleKind" AS ENUM ('MOTORCYCLE', 'CAR', 'PICKUP', 'VAN', 'TRUCK');

-- CreateEnum
CREATE TYPE "DeviceKind" AS ENUM ('PHONE', 'HARDWARE');

-- CreateEnum
CREATE TYPE "Motion" AS ENUM ('MOVING', 'STOPPED');

-- CreateEnum
CREATE TYPE "GeofenceShape" AS ENUM ('CIRCLE', 'POLYGON');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('GEOFENCE_ENTER', 'GEOFENCE_EXIT', 'SPEEDING', 'OFFLINE', 'LOW_BATTERY');

-- CreateTable
CREATE TABLE "app_user" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'OPERATOR',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "token_hash" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "failed_attempt" (
    "id" BIGSERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "failed_attempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "plate" TEXT NOT NULL,
    "kind" "VehicleKind" NOT NULL,
    "speed_limit_kmh" INTEGER NOT NULL DEFAULT 80,
    "driver_id" UUID,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "vehicle_id" UUID NOT NULL,
    "kind" "DeviceKind" NOT NULL,
    "token_hash" TEXT,
    "pairing_code_hash" TEXT,
    "pairing_expires_at" TIMESTAMPTZ,
    "paired_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "position" (
    "id" BIGSERIAL NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "speed_kmh" REAL NOT NULL,
    "heading" SMALLINT,
    "recorded_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "position_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_state" (
    "vehicle_id" UUID NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "speed_kmh" REAL NOT NULL,
    "heading" SMALLINT,
    "battery" SMALLINT,
    "recorded_at" TIMESTAMPTZ NOT NULL,
    "received_at" TIMESTAMPTZ NOT NULL,
    "motion" "Motion" NOT NULL,
    "motion_since" TIMESTAMPTZ NOT NULL,
    "low_battery" BOOLEAN NOT NULL DEFAULT false,
    "current_trip_id" UUID,
    "open_speeding_id" UUID,
    "open_offline_id" UUID,

    CONSTRAINT "vehicle_state_pkey" PRIMARY KEY ("vehicle_id")
);

-- CreateTable
CREATE TABLE "trip" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "vehicle_id" UUID NOT NULL,
    "driver_id" UUID,
    "started_at" TIMESTAMPTZ NOT NULL,
    "ended_at" TIMESTAMPTZ,
    "start_lat" DOUBLE PRECISION NOT NULL,
    "start_lng" DOUBLE PRECISION NOT NULL,
    "end_lat" DOUBLE PRECISION NOT NULL,
    "end_lng" DOUBLE PRECISION NOT NULL,
    "distance_m" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "max_speed_kmh" REAL NOT NULL DEFAULT 0,

    CONSTRAINT "trip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "geofence" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "shape" "GeofenceShape" NOT NULL,
    "points" JSONB NOT NULL,
    "radius_m" DOUBLE PRECISION,
    "on_enter" BOOLEAN NOT NULL DEFAULT true,
    "on_exit" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "geofence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "geofence_vehicle" (
    "geofence_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,

    CONSTRAINT "geofence_vehicle_pkey" PRIMARY KEY ("geofence_id","vehicle_id")
);

-- CreateTable
CREATE TABLE "geofence_presence" (
    "geofence_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "inside" BOOLEAN NOT NULL,
    "since" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "geofence_presence_pkey" PRIMARY KEY ("geofence_id","vehicle_id")
);

-- CreateTable
CREATE TABLE "alert" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "type" "AlertType" NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "geofence_id" UUID,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "value" REAL,
    "occurred_at" TIMESTAMPTZ NOT NULL,
    "ended_at" TIMESTAMPTZ,
    "acknowledged_at" TIMESTAMPTZ,
    "acknowledged_by_id" UUID,

    CONSTRAINT "alert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "app_user_email_key" ON "app_user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_hash_key" ON "session"("token_hash");

-- CreateIndex
CREATE INDEX "session_user_id_idx" ON "session"("user_id");

-- CreateIndex
CREATE INDEX "session_expires_at_idx" ON "session"("expires_at");

-- CreateIndex
CREATE INDEX "failed_attempt_key_at_idx" ON "failed_attempt"("key", "at");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_plate_key" ON "vehicle"("plate");

-- CreateIndex
CREATE INDEX "vehicle_driver_id_idx" ON "vehicle"("driver_id");

-- CreateIndex
CREATE UNIQUE INDEX "device_vehicle_id_key" ON "device"("vehicle_id");

-- CreateIndex
CREATE UNIQUE INDEX "device_token_hash_key" ON "device"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "device_pairing_code_hash_key" ON "device"("pairing_code_hash");

-- CreateIndex
CREATE UNIQUE INDEX "position_vehicle_id_recorded_at_key" ON "position"("vehicle_id", "recorded_at");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_state_current_trip_id_key" ON "vehicle_state"("current_trip_id");

-- CreateIndex
CREATE INDEX "vehicle_state_received_at_idx" ON "vehicle_state"("received_at");

-- CreateIndex
CREATE INDEX "trip_vehicle_id_started_at_idx" ON "trip"("vehicle_id", "started_at");

-- CreateIndex
CREATE INDEX "trip_started_at_idx" ON "trip"("started_at");

-- CreateIndex
CREATE INDEX "trip_driver_id_idx" ON "trip"("driver_id");

-- CreateIndex
CREATE INDEX "geofence_vehicle_vehicle_id_idx" ON "geofence_vehicle"("vehicle_id");

-- CreateIndex
CREATE INDEX "geofence_presence_vehicle_id_idx" ON "geofence_presence"("vehicle_id");

-- CreateIndex
CREATE INDEX "alert_occurred_at_idx" ON "alert"("occurred_at");

-- CreateIndex
CREATE INDEX "alert_vehicle_id_occurred_at_idx" ON "alert"("vehicle_id", "occurred_at");

-- CreateIndex
CREATE INDEX "alert_geofence_id_idx" ON "alert"("geofence_id");

-- CreateIndex
CREATE INDEX "alert_acknowledged_by_id_idx" ON "alert"("acknowledged_by_id");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle" ADD CONSTRAINT "vehicle_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position" ADD CONSTRAINT "position_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_state" ADD CONSTRAINT "vehicle_state_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_state" ADD CONSTRAINT "vehicle_state_current_trip_id_fkey" FOREIGN KEY ("current_trip_id") REFERENCES "trip"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip" ADD CONSTRAINT "trip_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip" ADD CONSTRAINT "trip_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_vehicle" ADD CONSTRAINT "geofence_vehicle_geofence_id_fkey" FOREIGN KEY ("geofence_id") REFERENCES "geofence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_vehicle" ADD CONSTRAINT "geofence_vehicle_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_presence" ADD CONSTRAINT "geofence_presence_geofence_id_fkey" FOREIGN KEY ("geofence_id") REFERENCES "geofence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_presence" ADD CONSTRAINT "geofence_presence_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert" ADD CONSTRAINT "alert_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert" ADD CONSTRAINT "alert_geofence_id_fkey" FOREIGN KEY ("geofence_id") REFERENCES "geofence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert" ADD CONSTRAINT "alert_acknowledged_by_id_fkey" FOREIGN KEY ("acknowledged_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
