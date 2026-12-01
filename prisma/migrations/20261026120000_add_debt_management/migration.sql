-- AlterTable
ALTER TABLE "poultry_sales" ADD COLUMN     "amount_paid" DOUBLE PRECISION,
ADD COLUMN     "due_date" TEXT;

-- AlterTable
ALTER TABLE "poultry_expenses" ADD COLUMN     "amount_paid" DOUBLE PRECISION,
ADD COLUMN     "due_date" TEXT,
ADD COLUMN     "payment_status" TEXT NOT NULL DEFAULT 'paid',
ADD COLUMN     "supplier" TEXT;

-- AlterTable
ALTER TABLE "goat_sales" ADD COLUMN     "amount_paid" DOUBLE PRECISION,
ADD COLUMN     "due_date" TEXT;

-- AlterTable
ALTER TABLE "goat_expenses" ADD COLUMN     "amount_paid" DOUBLE PRECISION,
ADD COLUMN     "due_date" TEXT,
ADD COLUMN     "payment_status" TEXT NOT NULL DEFAULT 'paid',
ADD COLUMN     "supplier" TEXT;

-- CreateTable
CREATE TABLE "FinanceParty" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceParty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Debt" (
    "id" TEXT NOT NULL,
    "party_id" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "principal" DECIMAL(18,2) NOT NULL,
    "issued_date" TEXT NOT NULL,
    "due_date" TEXT NOT NULL,
    "reference" TEXT,
    "notes" TEXT,
    "source_key" TEXT,
    "source_type" TEXT,
    "source_id" TEXT,
    "voided_at" TIMESTAMP(3),
    "void_reason" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Debt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebtPayment" (
    "id" TEXT NOT NULL,
    "debt_id" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "payment_date" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "reference" TEXT,
    "notes" TEXT,
    "request_key" TEXT NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversed_at" TIMESTAMP(3),
    "reversed_by" TEXT,
    "reversal_reason" TEXT,

    CONSTRAINT "DebtPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebtEvent" (
    "id" TEXT NOT NULL,
    "debt_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "details" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebtEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebtReminderDelivery" (
    "id" TEXT NOT NULL,
    "delivery_key" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebtReminderDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FinanceParty_name_key_key" ON "FinanceParty"("name_key");

-- CreateIndex
CREATE UNIQUE INDEX "Debt_source_key_key" ON "Debt"("source_key");

-- CreateIndex
CREATE INDEX "Debt_party_id_idx" ON "Debt"("party_id");

-- CreateIndex
CREATE INDEX "Debt_module_direction_idx" ON "Debt"("module", "direction");

-- CreateIndex
CREATE INDEX "Debt_due_date_idx" ON "Debt"("due_date");

-- CreateIndex
CREATE UNIQUE INDEX "DebtPayment_request_key_key" ON "DebtPayment"("request_key");

-- CreateIndex
CREATE INDEX "DebtPayment_debt_id_idx" ON "DebtPayment"("debt_id");

-- CreateIndex
CREATE INDEX "DebtEvent_debt_id_idx" ON "DebtEvent"("debt_id");

-- CreateIndex
CREATE UNIQUE INDEX "DebtReminderDelivery_delivery_key_key" ON "DebtReminderDelivery"("delivery_key");

-- AddForeignKey
ALTER TABLE "Debt" ADD CONSTRAINT "Debt_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "FinanceParty"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebtPayment" ADD CONSTRAINT "DebtPayment_debt_id_fkey" FOREIGN KEY ("debt_id") REFERENCES "Debt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebtEvent" ADD CONSTRAINT "DebtEvent_debt_id_fkey" FOREIGN KEY ("debt_id") REFERENCES "Debt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

