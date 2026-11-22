import Link from "next/link";
import { Slideshow, type Slide } from "@/components/Slideshow";
import { CalculatorCards } from "@/components/CalculatorCards";

const SLIDES: Slide[] = [
  { src: "/slides/1-concrete.svg", alt: "Illustration of a concrete mixer pouring a slab", label: "Concrete" },
  { src: "/slides/2-rebar.svg", alt: "Illustration of a rebar mat with tie wires", label: "Rebar" },
  { src: "/slides/3-chb.svg", alt: "Illustration of a hollow block wall going up", label: "CHB walls" },
  { src: "/slides/4-tiles.svg", alt: "Illustration of floor tiles being laid", label: "Tiles" },
  { src: "/slides/5-paint.svg", alt: "Illustration of a wall being painted with a roller", label: "Paint" },
];

const STEPS = [
  { n: "01", title: "Measure", text: "Enter dimensions." },
  { n: "02", title: "Adjust", text: "Wastage, escalation, markup." },
  { n: "03", title: "Finalize", text: "Lock prices, download PDF or CSV." },
];

export default function Landing() {
  return (
    <div className="space-y-12 pb-8">
      <Slideshow slides={SLIDES}>
        <div className="max-w-xl">
          <p className="mb-3 inline-block rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
            Material cost estimator
          </p>
          <h1 className="text-3xl font-extrabold leading-tight text-white sm:text-5xl">
            Measure. Price. <span className="text-amber-400">Build.</span>
          </h1>
          <p className="mt-3 text-base text-slate-200 sm:text-lg">From dimensions to a priced bill of materials, in minutes.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/projects" className="rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400">
              Start estimating
            </Link>
            <Link href="/prices" className="rounded-lg bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur hover:bg-white/20">
              Price list
            </Link>
          </div>
        </div>
      </Slideshow>

      <section aria-label="How it works" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.n} className="flex items-baseline gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <span className="font-mono text-sm font-bold text-amber-600">{s.n}</span>
            <div>
              <p className="font-semibold">{s.title}</p>
              <p className="text-sm text-slate-500">{s.text}</p>
            </div>
          </div>
        ))}
      </section>

      <section aria-labelledby="calc-h" className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <h2 id="calc-h" className="text-xl font-bold">What you can estimate</h2>
          <Link href="/calculators" className="text-sm font-medium text-amber-700 hover:underline">All calculators →</Link>
        </div>
        <CalculatorCards />
      </section>
    </div>
  );
}
