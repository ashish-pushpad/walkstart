ALTER TABLE "Place" ADD COLUMN "state" TEXT;
ALTER TABLE "Place" ADD COLUMN "country" TEXT;
ALTER TABLE "Place" ADD COLUMN "googlePlaceId" TEXT;
CREATE INDEX "Place_latitude_longitude_idx" ON "Place"("latitude", "longitude");
CREATE INDEX "Place_googlePlaceId_idx" ON "Place"("googlePlaceId");
