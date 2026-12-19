import { handleApi } from "@/lib/api";
import { getIncidentPhoto } from "@/lib/services/incidents";
import { authorize } from "@/lib/session";

export const GET = handleApi(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await authorize("incidents.read");
  const data = await getIncidentPhoto(user, (await params).id);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
});
