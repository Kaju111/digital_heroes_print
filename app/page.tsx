import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Layers3,
  MoveUpRight,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import PriceCalculator from "@/components/products/PriceCalculator";
import AuthNav from "@/components/AuthNav";

const divisions = [
  {
    number: "01",
    title: "Labels & stickers",
    description: "Product labels, custom stickers and durable finishes.",
    category: "BRANDING",
    icon: "✳",
    tone: "from-orange-200/20 to-transparent",
  },
  {
    number: "02",
    title: "Race & event numbers",
    description: "Personalised race numbers and event-ready prints.",
    category: "EVENTS",
    icon: "↗",
    tone: "from-blue-200/20 to-transparent",
  },
  {
    number: "03",
    title: "MTB boards",
    description: "Custom boards designed for your next adventure.",
    category: "OUTDOORS",
    icon: "⌁",
    tone: "from-lime-200/20 to-transparent",
  },
  {
    number: "04",
    title: "Custom stamps",
    description: "Practical stamp solutions for work and business.",
    category: "WORKSPACE",
    icon: "▦",
    tone: "from-purple-200/20 to-transparent",
  },
  {
    number: "05",
    title: "Trophies",
    description: "Awards and keepsakes for moments worth celebrating.",
    category: "RECOGNITION",
    icon: "◇",
    tone: "from-yellow-100/20 to-transparent",
  },
  {
    number: "06",
    title: "Laser-cut work",
    description: "Precision-cut creations for distinctive projects.",
    category: "PRECISION",
    icon: "⌘",
    tone: "from-rose-200/20 to-transparent",
  },
];

const steps = [
  {
    number: "01",
    title: "Configure",
    description: "Choose your product, dimensions, material and quantity.",
  },
  {
    number: "02",
    title: "Create",
    description: "Customise artwork or prepare your own print-ready design.",
  },
  {
    number: "03",
    title: "Approve",
    description: "Review your proof and request changes before approval.",
  },
  {
    number: "04",
    title: "Produce",
    description: "Your approved job moves through the production workflow.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f4f3ed] text-[#191b18]">
      <header className="border-b border-black/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20241f] text-lg text-lime-200">
              <Layers3 size={21} />
            </span>

            <span>
              <span className="block text-base font-bold tracking-tight">
                DH<span className="text-[#72776d]">/</span>PRINT
              </span>
              <span className="block text-[9px] uppercase tracking-[0.22em] text-black/50">
                Custom print studio
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm text-black/65 md:flex">
            <a href="/designer" className="transition hover:text-black">
              Design workflow
            </a>
            <a href="/#divisions" className="transition hover:text-black">
              Divisions
            </a>
            <a href="/#calculator" className="transition hover:text-black">
              Price calculator
            </a>
            <a href="/#process" className="transition hover:text-black">
              How it works
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <AuthNav />
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-16 sm:px-8 sm:pt-24 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-28">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/60 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.17em] text-black/65">
            <span className="h-2 w-2 rounded-full bg-lime-600" />
            Your ideas. Production-ready.
          </div>

          <h1 className="mt-8 max-w-3xl text-5xl font-semibold leading-[0.98] tracking-[-0.065em] sm:text-6xl lg:text-7xl xl:text-[84px]">
            Made to your
            <br />
            <span className="font-serif italic font-normal text-[#717b65]">
              exact specs.
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-7 text-black/60 sm:text-lg sm:leading-8">
            From custom labels to precision laser-cut work, configure your print
            job, create your artwork and approve your proof in one connected
            workspace.
          </p>

          <div className="mt-9 flex flex-wrap gap-3">
            <a
              href="#divisions"
              className="inline-flex items-center gap-3 rounded-full bg-[#20241f] px-6 py-4 text-sm font-medium text-white transition hover:bg-black"
            >
              Explore products <ArrowRight size={17} />
            </a>
            <a
              href="#calculator"
              className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white/50 px-6 py-4 text-sm font-medium transition hover:bg-white"
            >
              Get an estimate <ArrowDownRight size={17} />
            </a>
          </div>

          <div className="mt-12 grid max-w-lg grid-cols-3 border-t border-black/10 pt-6">
            <div>
              <p className="text-2xl font-semibold tracking-tight">06</p>
              <p className="mt-1 text-[11px] text-black/50">
                Product divisions
              </p>
            </div>
            <div>
              <p className="text-2xl font-semibold tracking-tight">01</p>
              <p className="mt-1 text-[11px] text-black/50">
                Connected workflow
              </p>
            </div>
            <div>
              <p className="text-2xl font-semibold tracking-tight">100%</p>
              <p className="mt-1 text-[11px] text-black/50">Customisable</p>
            </div>
          </div>
        </div>

        <div className="relative min-h-[400px] overflow-hidden rounded-[2rem] bg-[#22271f] p-6 text-white sm:min-h-[500px] sm:p-9">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border border-lime-100/10" />
          <div className="absolute -right-8 -top-8 h-48 w-48 rounded-full border border-lime-100/15" />
          <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-lime-100/5 blur-2xl" />

          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-lime-200/80">
                The custom print studio
              </p>
              <p className="mt-2 text-sm text-white/50">
                Explore your next creation
              </p>
            </div>
            <Sparkles className="text-lime-200" size={21} />
          </div>

          <div className="relative mt-10 grid grid-cols-2 gap-3 sm:mt-14">
            <div className="flex aspect-[0.92] flex-col justify-between rounded-2xl bg-[#dce4ca] p-4 text-[#20241f] sm:p-5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em]">
                001 / LABELS
              </span>
              <div className="flex flex-wrap gap-2">
                {["STUDIO", "MADE", "LOCAL"].map((label) => (
                  <span
                    key={label}
                    className="rounded-md border border-black/15 bg-[#f7f7ef] px-2 py-3 text-[10px] font-bold tracking-wider"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-8 flex aspect-[0.92] flex-col justify-between rounded-2xl bg-[#c1a17d] p-4 text-[#27221c] sm:p-5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em]">
                002 / PRECISION
              </span>
              <div className="flex items-center justify-center">
                <div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-dashed border-[#27221c]/50">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#27221c]/40">
                    <span className="text-4xl">✳</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex aspect-[1.65] flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5">
              <span className="text-[10px] uppercase tracking-[0.16em] text-white/50">
                003 / CUSTOM
              </span>
              <div className="flex items-end justify-between">
                <span className="text-2xl font-semibold tracking-tight">
                  YOUR
                  <br />
                  DESIGN.
                </span>
                <MoveUpRight className="text-lime-200" size={25} />
              </div>
            </div>

            <div className="flex aspect-[1.65] flex-col justify-between rounded-2xl bg-lime-200 p-4 text-[#20241f] sm:p-5">
              <span className="text-[10px] uppercase tracking-[0.16em]">
                BUILT AROUND YOU
              </span>
              <div className="flex items-end justify-between">
                <span className="text-sm font-medium">
                  Details matter.
                  <br />
                  Make yours count.
                </span>
                <Zap size={23} />
              </div>
            </div>
          </div>

          <div className="relative mt-6 flex items-center justify-between border-t border-white/10 pt-5">
            <p className="text-xs text-white/50">Configure. Create. Approve.</p>
            <span className="flex items-center gap-2 text-xs text-lime-200">
              Built for makers <ShieldCheck size={15} />
            </span>
          </div>
        </div>
      </section>

      <section id="divisions" className="bg-white px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#777d6d]">
                01 / The catalogue
              </p>
              <h2 className="mt-4 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
                Six ways to make
                <br />
                <span className="font-serif italic font-normal text-[#7c856e]">
                  an impression.
                </span>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-black/55">
              One configurable platform. Six specialist print divisions. Find
              the right starting point for your next project.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {divisions.map((division) => (
              <article
                key={division.number}
                className={`group relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-2xl border border-black/[0.07] bg-gradient-to-br ${division.tone} from-0% p-6 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-xs font-medium text-black/45">
                    {division.number} / {division.category}
                  </span>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-white/60 text-2xl transition group-hover:rotate-12">
                    {division.icon}
                  </span>
                </div>

                <div>
                  <h3 className="text-2xl font-semibold tracking-tight">
                    {division.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-sm leading-6 text-black/55">
                    {division.description}
                  </p>
                  <a
                    href="#calculator"
                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold"
                  >
                    Configure product
                    <ArrowUpRight
                      size={16}
                      className="transition group-hover:translate-x-1 group-hover:-translate-y-1"
                    />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#777d6d]">
                02 / Pricing
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Know your numbers.
              </h2>
            </div>
            <span className="hidden rounded-full border border-black/10 px-3 py-2 text-xs text-black/50 sm:inline-flex">
              Live interactive estimate
            </span>
          </div>
          <PriceCalculator />
        </div>
      </section>

      <section
        id="process"
        className="bg-[#e7e9df] px-5 py-20 sm:px-8 sm:py-24"
      >
        <div className="mx-auto max-w-7xl">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#777d6d]">
            03 / The workflow
          </p>
          <div className="mt-4 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
                From first idea
                <br />
                to final output.
              </h2>
              <p className="mt-5 max-w-md text-sm leading-7 text-black/55">
                A connected journey that keeps specifications, artwork, proofs
                and production information together.
              </p>
            </div>

            <div className="divide-y divide-black/10">
              {steps.map((step) => (
                <div
                  key={step.number}
                  className="grid gap-3 py-5 sm:grid-cols-[70px_1fr] sm:gap-5"
                >
                  <span className="text-xs text-black/45">{step.number}</span>
                  <div>
                    <h3 className="text-xl font-semibold">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-black/55">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#20241f] px-5 py-8 text-white sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <Link href="/" className="text-sm font-bold tracking-tight">
            DH/PRINT
          </Link>
          <p className="text-xs text-white/45">
            Custom print. Thoughtfully engineered.
          </p>
          <p className="text-xs text-white/45">
            Digital Heroes · Selection Assignment
          </p>
        </div>
      </footer>
    </main>
  );
}
