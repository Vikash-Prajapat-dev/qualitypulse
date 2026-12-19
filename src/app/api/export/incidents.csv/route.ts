import { handleApi } from "@/lib/api";
import { todayInIndia } from "@/lib/dates";
import { exportIncidentsCsv } from "@/lib/services/reports";
import { authorize } from "@/lib/session";

export const GET = handleApi(async () => {
  const user = await authorize("incidents.export");
  return new Response(await exportIncidentsCsv(user), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="incidents-${todayInIndia()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
});
