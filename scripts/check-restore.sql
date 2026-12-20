-- Run against a database the backup was just restored into. Fails (and so
-- fails the workflow) if a core table is missing or the price list is empty.
\set ON_ERROR_STOP on

SELECT 'Customer' AS "table", COUNT(*) AS rows FROM "Customer"
UNION ALL SELECT 'Order', COUNT(*) FROM "Order"
UNION ALL SELECT 'OrderImage', COUNT(*) FROM "OrderImage"
UNION ALL SELECT 'Payment', COUNT(*) FROM "Payment"
UNION ALL SELECT 'Expense', COUNT(*) FROM "Expense"
UNION ALL SELECT 'PriceItem', COUNT(*) FROM "PriceItem"
UNION ALL SELECT 'User', COUNT(*) FROM "User"
UNION ALL SELECT '_prisma_migrations', COUNT(*) FROM "_prisma_migrations";

DO $$
BEGIN
  IF (SELECT COUNT(*) FROM "PriceItem") = 0 THEN
    RAISE EXCEPTION 'Restored backup has an empty price list';
  END IF;
  IF (SELECT COUNT(*) FROM "User") = 0 THEN
    RAISE EXCEPTION 'Restored backup has no user';
  END IF;
END $$;
