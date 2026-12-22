ALTER TABLE "bookings"
  ADD COLUMN "agreement" JSONB,
  ADD COLUMN "tutorAgreementAcceptedAt" TIMESTAMP(3);

CREATE FUNCTION preserve_booking_agreement() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."agreement" IS DISTINCT FROM OLD."agreement"
    OR (OLD."tutorAgreementAcceptedAt" IS NOT NULL
      AND NEW."tutorAgreementAcceptedAt" IS DISTINCT FROM OLD."tutorAgreementAcceptedAt") THEN
    RAISE EXCEPTION 'Booking agreement acceptance cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER preserve_booking_agreement
BEFORE UPDATE OF "agreement", "tutorAgreementAcceptedAt" ON "bookings"
FOR EACH ROW EXECUTE FUNCTION preserve_booking_agreement();

ALTER TABLE "transactions"
  DROP CONSTRAINT "acceptance_transaction_valid",
  ADD CONSTRAINT "acceptance_transaction_valid" CHECK (
    "purpose" <> 'class_acceptance' OR
    ("payerId" IS NOT NULL AND "tutorIncome" = 0
      AND "commission" = "amount" AND "commissionBps" = 10000
      AND ("provider" = 'local' OR
        ("provider" = 'unconfigured' AND "status" IN ('pending', 'cancelled'))))
  );
