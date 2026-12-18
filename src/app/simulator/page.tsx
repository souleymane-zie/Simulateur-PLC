import type { Metadata } from "next";
import { SimulatorWorkspace } from "@/components/simulator/SimulatorWorkspace";
import type { ViewMode } from "@/store/simulatorStore";

export const metadata: Metadata = { title: "Simulateur — S7-1200" };

export default async function SimulatorPage({
  searchParams,
}: {
  searchParams: Promise<{ example?: string | string[]; view?: string | string[] }>;
}) {
  const { example, view } = await searchParams;
  const initialView: ViewMode | undefined = view === "2d" || view === "3d" ? view : undefined;
  return (
    <SimulatorWorkspace
      exampleId={typeof example === "string" ? example : undefined}
      initialView={initialView}
    />
  );
}
