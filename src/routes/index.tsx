import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/brand/SiteHeader";
import { SiteFooter } from "@/components/brand/SiteFooter";
import { PriceTicker } from "@/components/brand/PriceTicker";
import { GradientButton } from "@/components/brand/GradientButton";
import { TrustRow } from "@/components/brand/TrustRow";
import { Reveal } from "@/components/brand/Reveal";
import { Sunburst } from "@/components/brand/Sunburst";
import { getPricing, type PricingPayload } from "@/lib/pricing.functions";

const FALLBACK_TIERS = [
  { size_ft: 3, price: 19.99, per_sqft: 3.63 },
  { size_ft: 10, price: 54.99, per_sqft: 3.0 },
  { size_ft: 30, price: 139.99, per_sqft: 2.55 },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bright Transfers — DTF Gang Sheets, Printed Fast" },
      {
        name: "description",
        content:
          "Vivid, hot-peel DTF gang sheets priced by the square foot. Upload your art or build a sheet — printed bright, pressed easy, shipped fast.",
      },
      { property: "og:title", content: "Bright Transfers — DTF Gang Sheets, Printed Fast" },
      {
        property: "og:description",
        content: "Vivid, hot-peel DTF gang sheets priced by the square foot. Printed bright, shipped fast.",
      },
    ],
  }),
  loader: async (): Promise<PricingPayload | null> => {
    try {
      return await getPricing();
    } catch (e) {
      console.error("[home loader]", e);
      return null;
    }
  },
  errorComponent: ({ reset }) => (
    <div className="mx-auto max-w-2xl px-6 py-20 text-center">
      <h1 className="text-3xl text-ink">Something went sideways.</h1>
      <button onClick={reset} className="mt-6 rounded-pill bg-ink px-5 py-2 text-sm font-bold text-paper">
        Try again
      </button>
    </div>
  ),
  notFoundComponent: () => <div className="p-20 text-center">Not found</div>,
  component: Index,
});


function Index() {
  const data = Route.useLoaderData();
  const tiers = data?.tiers ?? FALLBACK_TIERS;
  return (
    <div className="min-h-screen bg-paper text-ink">
      <SiteHeader />
      <main>
        <Hero />
        <TrustBand />
        <HowItWorks />
        <PricingTeaser tiers={tiers} />
        <ClosingCTA />
        {/* Hidden fidelity QA — compare oklch tokens against pure hex anchors. */}
        <FidelitySwatches />
      </main>
      <SiteFooter />
    </div>
  );
}


function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Sunburst corona (faint, decorative) — replaces the plain gradient orbs,
          echoing the logo's spiky sun. Top-right keeps the gentle float; the
          bottom-left is static, rotated so the ray phase differs. */}
      <Sunburst float className="-top-40 right-[-10%] h-[560px] w-[560px] opacity-[0.16] blur-[1px]" />
      <Sunburst rotate={18} className="-bottom-32 left-[-10%] h-[400px] w-[400px] opacity-[0.10] blur-[2px]" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-20 pt-16 sm:px-6 sm:pt-24 md:grid-cols-[1.05fr_0.95fr] md:gap-12 md:pb-28 md:pt-28">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-ember">
            DTF Gang Sheets
          </p>

          <h1 className="font-display-xl mt-5 text-[clamp(2.75rem,7vw,5.5rem)] text-ink">
            Brighter prints at a{" "}
            <span className="text-gradient-accent">brighter price.</span>
          </h1>

          <p className="mt-6 max-w-2xl text-lg text-ink/70 sm:text-xl">
            Hot-peel DTF gang sheets priced by the square foot — the bigger the
            sheet, the lower the rate. 3 ft minimum, shipped fast.
          </p>


          <div className="mt-9 flex flex-wrap items-center gap-3">
            <GradientButton to="/builder" size="lg">
              Build a gang sheet →
            </GradientButton>
            <GradientButton to="/upload" search={{ mode: "wholesaler" }} size="lg" variant="outline">
              I have a gang sheet file
            </GradientButton>
          </div>
          <p className="mt-4 text-sm text-ink/70">
            Just one design?{" "}
            <Link to="/upload" className="font-medium text-ink underline underline-offset-4 hover:text-ember">
              Upload it and we'll size the sheet →
            </Link>
          </p>

          <div className="mt-8">
            <PriceTicker size="3 ft" price="$19.99" perSqFt="$3.63 / sq ft" />
          </div>
        </div>

        {/* Media slot — aspect ratio reserves the box so swapping media causes no layout shift. */}
        <div className="bt-media-slot relative order-last mx-auto aspect-[4/3] w-full max-h-[280px] overflow-hidden rounded-card border border-line bg-dawn shadow-warm md:order-none md:max-h-none md:aspect-[16/10]">
          {/* CHAI-CONFIRM: HERO MEDIA SWAP POINT — replace <HeroPlaceholder /> with ONE of:
                <img src={heroPhoto} alt="Bright Transfers pressing a DTF transfer" loading="lazy" decoding="async"
                     className="absolute inset-0 h-full w-full object-cover" />
              or
                <video className="absolute inset-0 h-full w-full object-cover"
                       poster={heroPoster} src={heroClip}
                       muted loop playsInline autoPlay preload="none" />
              Keep the wrapper's aspect-ratio classes — they reserve the box and prevent CLS.
              Video is hidden under prefers-reduced-motion (see styles.css), so always supply a poster. */}
          <HeroPlaceholder />
        </div>
      </div>
    </section>
  );
}

/* CHAI-CONFIRM: BRANDED PLACEHOLDER — staged for real press-room photography/video.
   Pure brand tokens + CSS, no stock or generated imagery. Delete when media lands. */
function HeroPlaceholder() {
  return (
    <div aria-hidden className="absolute inset-0">
      <div
        className="absolute inset-0 opacity-25"
        style={{ backgroundImage: "var(--gradient-sun)" }}
      />
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, var(--ink) 0 1px, transparent 1px 34px), repeating-linear-gradient(90deg, var(--ink) 0 1px, transparent 1px 34px)",
        }}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-ink/60">
          Press room
        </p>
        <p className="font-display text-lg font-extrabold text-ink/80 sm:text-xl">
          Real print-floor photography lands here.
        </p>
        <span className="inline-flex items-center rounded-pill border border-dashed border-stone/50 bg-paper/70 px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide text-stone">
          confirm
        </span>
      </div>
    </div>
  );
}

function TrustBand() {
  return (
    <Reveal>
      <section className="border-y border-line bg-dawn/50">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <TrustRow
            items={[
              { icon: <Dot />, label: "Hot-peel premium film" },
              { icon: <Dot />, label: "Vivid 5-color print" },
              { icon: <Dot />, label: "Free shipping over $75" },
              { icon: <Dot />, label: "Pressed & shipped fast" },
            ]}
          />
        </div>
      </section>
    </Reveal>
  );
}

function Dot() {
  return (
    <span className="inline-block h-1.5 w-1.5 rounded-full bg-sun align-middle" />
  );
}

function HowItWorks() {
  const steps = [
    {
      n: "01",
      title: "Build or upload",
      body: "Add your designs with sizes and quantities and we lay them out on one sheet — or upload a print-ready gang sheet.",
    },
    {
      n: "02",
      title: "We print bright",
      body: "Vivid hot-peel DTF, color-matched and pressed-tested before it leaves the shop.",
    },
    {
      n: "03",
      title: "Printed & shipped fast",
      body: "We print, QC, and hand off to the carrier quickly. Free shipping over $75.",
    },

  ];
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
      <Reveal>
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-ember">How it works</p>
            <h2 className="mt-3 text-3xl text-ink sm:text-4xl">From file to fabric in three steps.</h2>
          </div>
        </div>
      </Reveal>
      <ol className="mt-10 grid gap-5 md:grid-cols-3">
        {steps.map((s, i) => (
          <Reveal key={s.n} delay={i * 90}>
            <li className="bt-hover-lift h-full rounded-card border border-line bg-paper p-6 shadow-warm/40 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-warm motion-reduce:hover:translate-y-0">
              <div className="font-mono text-sm text-stone">{s.n}</div>
              <h3 className="mt-2 text-xl text-ink">
                {i === 0 ? (
                  <Link to="/builder" className="underline decoration-ember decoration-2 underline-offset-4 hover:text-ember">
                    {s.title} →
                  </Link>
                ) : (
                  s.title
                )}
              </h3>
              <p className="mt-2 text-ink/70">{s.body}</p>
            </li>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

function PricingTeaser({ tiers: liveTiers }: { tiers: { size_ft: number; price: number; per_sqft: number }[] }) {
  const FEATURED_SIZES = [3, 10, 30] as const;
  const lookup = new Map(liveTiers.map((t) => [t.size_ft, t]));
  const tiers = FEATURED_SIZES.map((sz) => {
    const row = lookup.get(sz);
    return {
      size: `${sz} ft`,
      price: row ? `$${row.price.toFixed(2)}` : "—",
      perSqFt: row ? `$${row.per_sqft.toFixed(2)} / sq ft` : "—",
      featured: sz === 10,
    };
  });



  return (
    <section className="bg-dawn/40 border-y border-line">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-ember">Pricing</p>
              <h2 className="mt-3 text-3xl text-ink sm:text-4xl">Pay by the square foot.</h2>
              <p className="mt-3 max-w-xl text-ink/70">
                The bigger the sheet, the lower the rate. No hidden setup, no per-color fees.
              </p>
            </div>
            <GradientButton to="/pricing" variant="outline">
              See full pricing
            </GradientButton>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-3 md:gap-5">
          {tiers.map((t, i) => (
            <Reveal key={t.size} delay={i * 90}>
              <div
                className={
                  "bt-hover-lift h-full rounded-card border bg-paper " +
                  "flex items-center justify-between gap-3 px-5 py-4 " +
                  "transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 " +
                  "md:flex-col md:items-stretch md:justify-start md:gap-0 md:p-6 " +
                  (t.featured
                    ? "border-ember/40 shadow-glow ring-1 ring-ember/20"
                    : "border-line shadow-warm/30 hover:shadow-warm")
                }
              >
                <div className="flex items-center gap-2 md:block">
                  <div className="font-display text-2xl font-extrabold text-ink md:text-3xl md:order-2 md:mt-2">
                    {t.size}
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone md:order-1 md:text-xs">
                    {t.featured ? "Best value" : "Length"}
                  </div>
                </div>
                <div className="text-right md:text-left md:mt-4">
                  <div className="font-mono text-xl font-bold text-ink md:text-2xl">{t.price}</div>
                  <div className="font-mono text-xs text-stone md:mt-1 md:text-sm">{t.perSqFt}</div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function ClosingCTA() {
  // Gradient restraint: dawn-tinted band with a single gradient element (the button),
  // plus a whisper-faint sunburst corona behind the headline.
  return (
    <section className="relative overflow-hidden bg-dawn">
      {/* Decorative sunburst glow behind the conversion headline. */}
      <Sunburst className="left-1/2 top-1/2 h-[720px] w-[720px] -translate-x-1/2 -translate-y-1/2 opacity-[0.08] blur-[3px]" />
      <Reveal>
        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 py-20 text-center sm:px-6 md:py-28">
          <h2 className="text-3xl text-ink sm:text-4xl md:text-5xl">
            Ready to see your art on a shirt?
          </h2>
          <p className="mt-4 max-w-xl text-lg text-ink/70">
            Upload your designs, pick sizes and quantities, and we'll get it printed and on its way.
          </p>

          <div className="mt-8">
            <GradientButton to="/builder" size="lg">
              Start your order →
            </GradientButton>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function FidelitySwatches() {
  // Hidden visual check: oklch token vs. hex anchor.
  // Reveal by appending ?qa=1 to the URL.
  const isQA =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qa") === "1";
  if (!isQA) return null;
  const pairs: { name: string; tokenClass: string; hex: string }[] = [
    { name: "paper", tokenClass: "bg-paper", hex: "#FFFFFF" },
    { name: "dawn",  tokenClass: "bg-dawn",  hex: "#FFF7EC" },
    { name: "gold",  tokenClass: "bg-gold",  hex: "#FFC02E" },
    { name: "sun",   tokenClass: "bg-sun",   hex: "#FF7A00" },
    { name: "ember", tokenClass: "bg-ember", hex: "#F5351B" },
    { name: "ink",   tokenClass: "bg-ink",   hex: "#1C1410" },
    { name: "stone", tokenClass: "bg-stone", hex: "#8A7F75" },
    { name: "line",  tokenClass: "bg-line",  hex: "#EFE6DA" },
  ];
  return (
    <section className="border-t border-line bg-paper px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-mono text-sm">QA: oklch token vs. hex anchor</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {pairs.map((p) => (
            <div key={p.name} className="rounded-soft border border-line p-2">
              <div className="font-mono text-xs">{p.name}</div>
              <div className="mt-2 flex gap-1">
                <div className={`h-12 flex-1 rounded ${p.tokenClass}`} title="token" />
                <div className="h-12 flex-1 rounded" style={{ backgroundColor: p.hex }} title={p.hex} />
              </div>
              <div className="mt-1 font-mono text-[10px] text-stone">{p.hex}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
