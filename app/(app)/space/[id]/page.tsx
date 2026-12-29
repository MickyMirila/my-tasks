import { SpaceView } from "@/components/space-view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <SpaceView id={Number((await params).id)} />;
}
