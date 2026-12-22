ALTER TABLE "transactions"
  DROP CONSTRAINT "acceptance_transaction_valid",
  ADD CONSTRAINT "acceptance_transaction_valid" CHECK (
    "purpose" <> 'class_acceptance' OR
    ("payerId" IS NOT NULL AND "tutorIncome" = 0
      AND "commission" = "amount" AND "commissionBps" = 10000
      AND ("provider" = 'local' OR
        ("provider" = 'unconfigured' AND "status" IN ('pending', 'cancelled'))))
  );
