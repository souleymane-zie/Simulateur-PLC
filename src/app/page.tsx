import Link from "next/link";
import { EXAMPLES } from "@/lib/examples";

export default function HomePage() {
  const examples3d = EXAMPLES.filter((ex) => Boolean(ex.project.scene3d));
  const examples2d = EXAMPLES.filter((ex) => !ex.project.scene3d);

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-10 px-6 py-16 text-slate-100">
      <header className="flex flex-col gap-4">
        <p className="font-mono text-sm text-teal-400">SIMATIC S7-1200 · simulation 2D &amp; 3D</p>
        <h1 className="text-4xl font-bold">Simulateur PLC</h1>
        <p className="max-w-2xl text-slate-300">
          Assemblez un automate S7-1200 avec ses modules d&apos;extension, câblez boutons, capteurs, voyants et moteurs
          en 2D, puis observez l&apos;exécution du programme LADDER en temps réel sur votre rack et des parties
          opératives industrielles en 3D.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/simulator"
            className="inline-block rounded bg-teal-600 px-5 py-2.5 font-semibold text-white hover:bg-teal-500"
          >
            Ouvrir l&apos;atelier 2D
          </Link>
          <Link
            href="/simulator?example=conveyor-sorting&view=3d"
            className="inline-block rounded border border-teal-500/60 bg-slate-900 px-5 py-2.5 font-semibold text-teal-300 hover:bg-slate-800"
          >
            Explorer la vue 3D
          </Link>
        </div>
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Scènes 3D interactives</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {examples3d.map((ex) => (
            <Link
              key={ex.id}
              href={`/simulator?example=${ex.id}&view=3d`}
              className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-900 p-4 transition-colors hover:border-teal-500"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{ex.name}</h3>
                  <span className="shrink-0 rounded bg-teal-900/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-300">
                    3D
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-400">{ex.description}</p>
              </div>
              <p className="mt-3 font-mono text-[11px] text-slate-500">
                {ex.project.modules.length} module(s) · {ex.project.devices.length} appareil(s) ·{" "}
                {ex.project.program.rungs.length} réseau(x)
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Exemples 2D — câblage &amp; LADDER</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {examples2d.map((ex) => (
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
