-- CreateTable
CREATE TABLE "IncidentPhoto" (
    "incident_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "IncidentPhoto_pkey" PRIMARY KEY ("incident_id")
);

-- AddForeignKey
ALTER TABLE "IncidentPhoto" ADD CONSTRAINT "IncidentPhoto_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "Incident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
