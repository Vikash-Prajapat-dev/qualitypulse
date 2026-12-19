import type { Prisma } from "@prisma/client";

// Call inside the same transaction as the change it records.
export function writeAudit(
  tx: Prisma.TransactionClient,
  entry: {
    actorUserId: string | null;
    action: string;
    entity: string;
    entityId: string;
    meta?: Prisma.InputJsonValue;
  },
) {
  return tx.auditLog.create({ data: entry });
}
