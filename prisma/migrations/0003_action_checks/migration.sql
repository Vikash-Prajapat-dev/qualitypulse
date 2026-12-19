-- A finished action has a date; a verified one says how it was checked.
ALTER TABLE "Action" ADD CONSTRAINT "Action_finished_has_date"
  CHECK ("status" = 'OPEN' OR "done_on" IS NOT NULL);

ALTER TABLE "Action" ADD CONSTRAINT "Action_verified_has_note"
  CHECK ("status" <> 'VERIFIED' OR COALESCE(length(btrim("verification_note")), 0) > 0);
