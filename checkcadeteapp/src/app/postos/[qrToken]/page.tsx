import { redirect } from "next/navigation";

export default async function WorkstationQrRedirect({
  params,
}: {
  params: Promise<{ qrToken: string }>;
}) {
  const { qrToken } = await params;
  redirect(`/cadet/postos/${qrToken}`);
}
