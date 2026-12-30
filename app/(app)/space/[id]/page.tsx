import { SpaceView } from "@/components/space-view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  return <SpaceView key={id} id={id} />;
}
