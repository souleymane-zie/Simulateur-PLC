import Link from "next/link";
import { EXAMPLES } from "@/lib/examples";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-10 px-6 py-16 text-slate-100">
      <header className="flex flex-col gap-4">
        <p className="font-mono text-sm text-teal-400">SIMATIC S7-1200 · simulation 2D</p>
        <h1 className="text-4xl font-bold">Simulateur PLC</h1>
        <p className="max-w-2xl text-slate-300">
          Assemblez un automate S7-1200 avec ses modules d&apos;extension, câblez boutons, capteurs, voyants et moteurs,
          puis observez l&apos;exécution du programme LADDER en temps réel. La vue 3D arrivera dans une prochaine
          version.
        </p>
        <div>
          <Link
            href="/simulator"
            className="inline-block rounded bg-teal-600 px-5 py-2.5 font-semibold text-white hover:bg-teal-500"
          >
            Ouvrir le simulateur
          </Link>
        </div>
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Exemples prêts à l&apos;emploi</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {EXAMPLES.map((ex) => (
            <Link
              key={ex.id}
              href={`/simulator?example=${ex.id}`}
              className="rounded-lg border border-slate-800 bg-slate-900 p-4 transition-colors hover:border-teal-500"
            >
              <h3 className="font-semibold">{ex.name}</h3>
              <p className="mt-1 text-sm text-slate-400">{ex.description}</p>
              <p className="mt-2 font-mono text-[11px] text-slate-500">
                {ex.project.modules.length} module(s) · {ex.project.devices.length} appareil(s) ·{" "}
                {ex.project.program.rungs.length} réseau(x)
              </p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
