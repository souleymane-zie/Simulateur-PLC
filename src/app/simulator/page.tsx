import type { Metadata } from "next";
import { SimulatorWorkspace } from "@/components/simulator/SimulatorWorkspace";

export const metadata: Metadata = { title: "Simulateur — S7-1200" };

export default async function SimulatorPage({
  searchParams,
}: {
  searchParams: Promise<{ example?: string | string[] }>;
}) {
  const { example } = await searchParams;
  return <SimulatorWorkspace exampleId={typeof example === "string" ? example : undefined} />;
}
