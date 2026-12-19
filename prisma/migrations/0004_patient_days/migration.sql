-- CreateTable
CREATE TABLE "DepartmentPatientDays" (
    "department_id" TEXT NOT NULL,
    "month" CHAR(7) NOT NULL,
    "patient_days" INTEGER NOT NULL,
    "entered_by" TEXT NOT NULL,

    CONSTRAINT "DepartmentPatientDays_pkey" PRIMARY KEY ("department_id","month")
);

-- AddForeignKey
ALTER TABLE "DepartmentPatientDays" ADD CONSTRAINT "DepartmentPatientDays_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DepartmentPatientDays" ADD CONSTRAINT "DepartmentPatientDays_entered_by_fkey" FOREIGN KEY ("entered_by") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DepartmentPatientDays" ADD CONSTRAINT "DepartmentPatientDays_not_negative"
  CHECK ("patient_days" >= 0);
