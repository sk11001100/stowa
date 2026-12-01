import {
  ArrowRight,
  Boxes,
  Check,
  Cpu,
  Download,
  FileSpreadsheet,
  FileText,
  Gauge,
  ImageIcon,
  Layers,
  Move,
  ScanText,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { colorOf, countUnits, vehicles, type Shipment, type Vehicle } from "@/lib/data";
import { faces, polygon, shade } from "@/lib/iso";
import type { Plan } from "@/lib/packer";
import { cn, fmtKg, fmtM, fmtPct } from "@/lib/utils";
import { Logo } from "../logo";
import { IsoLoad } from "../workspace/iso-load";
import { HeroStage } from "./hero-stage";

type Props = { shipment: Shipment; vehicle: Vehicle; plan: Plan };

const DEMO = "/login";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">{children}</div>;
}

function Heading({ eyebrow, title, detail, center }: { eyebrow: string; title: React.ReactNode; detail?: string; center?: boolean }) {
  return (
    <div className={cn("reveal max-w-[760px]", center && "mx-auto text-center")}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-4 text-[clamp(30px,4vw,46px)] font-medium leading-[1.06] tracking-[-0.03em]">{title}</h2>
      {detail && <p className="mt-4 text-[15px] leading-relaxed text-muted">{detail}</p>}
    </div>
  );
}

function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-bg/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-8 px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-b from-accent/25 to-accent/5 ring-1 ring-accent/30">
            <Logo className="size-4 text-accent" />
          </span>
          <span className="text-[15px] font-medium tracking-tight">Stowa</span>
        </Link>
        <nav className="hidden items-center gap-6 text-[13px] text-muted md:flex">
          <a href="#how" className="transition-colors hover:text-fg">
            How it works
          </a>
          <a href="#features" className="transition-colors hover:text-fg">
            Features
          </a>
          <a href="#stack" className="transition-colors hover:text-fg">
            Under the hood
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/login" className="hidden h-9 items-center px-3 text-[13px] text-muted transition-colors hover:text-fg sm:flex">
            Sign in
          </Link>
          <Link
            href={DEMO}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-accent-fg shadow-[0_0_24px_-6px] shadow-accent/70 transition hover:brightness-110"
          >
            Try the demo <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero({ shipment, vehicle, plan }: Props) {
  const toReview = shipment.items.filter((i) => i.reviews?.length).length;

  return (
    <section className="relative overflow-hidden pt-28 sm:pt-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_62%,#1a2130_0%,transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(255_255_255/0.03)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.03)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_65%_55%_at_50%_45%,black,transparent)]" />

      <div className="relative z-10 mx-auto max-w-[1200px] px-6 text-center">
        <div className="inline-flex animate-rise items-center gap-2 rounded-full border border-line-strong bg-white/[0.03] py-1 pl-1.5 pr-3 text-[12px] text-muted">
          <span className="rounded-full bg-accent/15 px-2 py-0.5 font-mono text-[10.5px] text-accent">PDF · XLSX · photo</span>
          3D load planning for mixed freight
        </div>
        <h1 className="mx-auto mt-6 max-w-[1100px] animate-rise text-balance text-[clamp(38px,5.2vw,68px)] font-medium leading-[1.02] tracking-[-0.04em] [animation-delay:60ms]">
          Drop in a packing list.
          <span className="block text-muted">Get a load that unloads in order.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-[600px] animate-rise text-pretty text-[16px] leading-relaxed text-muted [animation-delay:120ms]">
          Stowa reads PDFs, spreadsheets and photos of delivery notes, then packs every box in 3D by drop, weight and handling rules. Move anything by hand and
          the rest re-packs around it.
        </p>
        <div className="mt-8 flex animate-rise flex-wrap items-center justify-center gap-3 [animation-delay:180ms]">
          <Link
            href={DEMO}
            className="flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-[14px] font-medium text-accent-fg shadow-[0_0_40px_-8px] shadow-accent/70 transition hover:brightness-110"
          >
            Open the live demo <ArrowRight className="size-4" />
          </Link>
          <a href="#how" className="flex h-11 items-center rounded-xl border border-line-strong px-5 text-[14px] transition-colors hover:bg-white/5">
            How it works
          </a>
        </div>
        <p className="mt-4 animate-rise text-[12px] text-faint [animation-delay:240ms]">No sign-up. Everything runs in your browser.</p>
      </div>

      {/* The stage tucks under the call to action, so it must never take its clicks. */}
      <div className="pointer-events-none relative mx-auto -mt-6 max-w-[1320px] px-4 sm:-mt-14">
        <div className="relative aspect-[4/3] sm:aspect-[16/8]">
          <HeroStage placed={plan.placed} vehicle={vehicle} stops={shipment.stops} />

          <div className="panel absolute left-[3%] top-[10%] hidden animate-rise items-center gap-3 p-2.5 pr-4 [animation-delay:500ms] md:flex">
            <span className="grid size-9 place-items-center rounded-lg bg-gradient-to-b from-white/10 to-white/[0.02] ring-1 ring-white/10">
              <FileText className="size-4 text-muted" />
            </span>
            <span className="text-left">
              <span className="block font-mono text-[12px]">{shipment.source}</span>
              <span className="block text-[11px] text-muted">
                {shipment.items.length} lines read · <span className="text-accent">{toReview} flagged to check</span>
              </span>
            </span>
          </div>

          <div className="panel absolute right-[3%] top-[8%] hidden animate-rise px-4 py-3 text-left [animation-delay:700ms] sm:block">
            <div className="text-[10px] uppercase tracking-[0.14em] text-faint">Fill</div>
            <div className="font-mono text-[30px] font-light leading-tight tracking-tight tnum">
              {(plan.utilisation * 100).toFixed(1)}
              <span className="text-[14px] text-muted">%</span>
            </div>
            <div className="font-mono text-[11px] text-muted">
              {plan.placed.length} / {countUnits(shipment.items)} units · {vehicle.short}
            </div>
          </div>

          <div className="absolute bottom-[6%] left-1/2 flex -translate-x-1/2 animate-rise flex-wrap justify-center gap-1.5 [animation-delay:900ms]">
            <span className="panel hidden !rounded-full px-3 py-1 text-[11.5px] text-muted sm:block">Unload order</span>
            {shipment.stops.map((s) => (
              <span key={s.id} className="panel flex items-center gap-1.5 !rounded-full px-3 py-1 text-[11.5px]">
                <span className="font-mono text-[10px] text-faint">{s.id}</span>
                <span className="size-1.5 rounded-full" style={{ background: s.color, boxShadow: `0 0 8px ${s.color}` }} />
                {s.city}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function DocumentMock({ shipment }: { shipment: Shipment }) {
  const rows = shipment.items.slice(0, 6);
  return (
    <div className="relative rounded-xl border border-line bg-[#0c0e11] p-4 font-mono text-[10.5px]">
      <div className="flex items-center justify-between border-b border-line pb-2.5 text-faint">
        <span>PACKING LIST · RTM-2041</span>
        <span>dims mm · kg</span>
      </div>
      <table className="mt-2 w-full tnum">
        <tbody>
          {rows.map((i) => {
            const flagged = i.reviews?.some((r) => r.field === "kg");
            return (
              <tr key={i.sku} className="text-muted">
                <td className="whitespace-nowrap py-1 pr-2 text-faint">{i.sku}</td>
                <td className="w-full max-w-0 truncate py-1 pr-2 font-sans text-[11px] text-fg">{i.name}</td>
                <td className="py-1 pr-2 text-right">{i.qty}</td>
                <td className="hidden py-1 pr-2 text-right sm:table-cell">{[i.l, i.w, i.h].map((d) => Math.round(d * 1000)).join("×")}</td>
                <td className="whitespace-nowrap py-1 text-right">
                  {flagged ? <span className="rounded bg-accent/15 px-1 text-accent ring-1 ring-accent/40">≈30–35</span> : i.kg}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="absolute -bottom-4 right-4 flex items-center gap-1.5 rounded-lg border border-accent/30 bg-[#1c1306] px-2 py-1 font-sans text-[11px] text-accent shadow-xl">
        <Sparkles className="size-3" /> 32.5 kg · 71% sure · check it
      </div>
    </div>
  );
}

function SequenceMock({ shipment, plan }: Props) {
  const name = (sku: string) => shipment.items.find((i) => i.sku === sku)?.name ?? sku;
  const city = (stop: number) => shipment.stops.find((s) => s.id === stop)?.city ?? "";
  return (
    <div className="rounded-xl border border-line bg-[#0c0e11] p-4">
      <ol className="space-y-1.5 text-[11.5px]">
        {plan.placed.slice(0, 5).map((b, i) => (
          <li key={b.id} className="flex items-center gap-2.5">
            <span className="w-5 font-mono text-[10px] text-faint tnum">{String(i + 1).padStart(2, "0")}</span>
            <span className="size-1.5 shrink-0 rounded-full" style={{ background: colorOf(shipment.stops, b.stop) }} />
            <span className="min-w-0 flex-1 truncate">
              {name(b.sku)} <span className="font-mono text-[10px] text-faint">#{b.unit + 1}</span>
            </span>
            <span className="text-muted">{city(b.stop)}</span>
          </li>
        ))}
        <li className="pl-[30px] text-faint">and {plan.placed.length - 5} more, in order</li>
      </ol>
      <div className="mt-4 flex h-5 gap-[1px] overflow-hidden rounded">
        {plan.placed.map((b) => (
          <span key={b.id} className="flex-1" style={{ background: colorOf(shipment.stops, b.stop) }} />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-faint">
        <span>nose</span>
        <span>doors</span>
      </div>
    </div>
  );
}

function HowItWorks(props: Props) {
  const { shipment, vehicle, plan } = props;
  const steps = [
    {
      n: "01",
      title: "Read",
      text: "Columns, units and handling notes are found on their own: millimetres or centimetres, kilos or pounds, per unit or per line. Anything uncertain is flagged for a person instead of guessed.",
      visual: <DocumentMock shipment={shipment} />,
    },
    {
      n: "02",
      title: "Pack",
      text: "The last drop goes in first. Heavy goods stay low, nothing rests on fragile cargo, upright items stay upright, and the centre of gravity is kept near the middle.",
      visual: (
        <div className="rounded-xl border border-line bg-[radial-gradient(ellipse_70%_70%_at_55%_50%,#161a22_0%,#0b0d10_100%)] p-3">
          <IsoLoad placed={plan.placed} vehicle={vehicle} stops={shipment.stops} className="aspect-[16/9] w-full" />
        </div>
      ),
    },
    {
      n: "03",
      title: "Load",
      text: "The crew gets a step-by-step sequence, nose to doors, with the drop every box belongs to. At each stop, that drop's cargo is the cargo nearest the doors.",
      visual: <SequenceMock {...props} />,
    },
  ];

  return (
    <section id="how" className="relative mx-auto max-w-[1200px] scroll-mt-20 px-6 py-20 lg:py-24">
      <Heading eyebrow="How it works" title="From a list to a load in three steps" detail="One screen, no spreadsheets to clean up first." />
      <div className="mt-14 grid gap-5 lg:grid-cols-3">
        {steps.map((s) => (
          <div key={s.n} className="reveal flex flex-col rounded-2xl border border-line bg-white/[0.015] p-5">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-[12px] text-accent">{s.n}</span>
              <h3 className="text-[19px] font-medium tracking-tight">{s.title}</h3>
            </div>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">{s.text}</p>
            <div className="mt-auto pt-6">{s.visual}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function RulesMock() {
  const chips = ["Berlin unloads first", "No stacking on Washing machine", "0.50 m free at the doors"];
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5 rounded-xl border border-accent/30 bg-black/40 px-3 py-2.5 shadow-[0_0_30px_-12px] shadow-accent/50">
        <Sparkles className="size-4 shrink-0 text-accent" />
        <span className="flex-1 truncate text-[13px]">
          Nothing on top of the washers<span className="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse-soft bg-fg" />
        </span>
        <span className="grid size-7 place-items-center rounded-full bg-accent text-accent-fg">
          <ArrowRight className="size-3.5 -rotate-90" />
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {chips.map((c) => (
          <span key={c} className="rounded-full border border-line-strong bg-white/[0.03] px-2.5 py-1 text-[11.5px]">
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

function DragMock() {
  const box = (x: number, y: number, z: number, l: number, w: number, h: number, color: string, key: string, ghost?: boolean) => {
    const f = faces({ x, y, z, l, w, h });
    return (
      <g key={key} stroke={ghost ? color : "#08090b"} strokeWidth={0.02} strokeOpacity={ghost ? 1 : 0.6} strokeLinejoin="round">
        <polygon points={polygon(f.side)} fill={ghost ? color : shade(color, 0.62)} fillOpacity={ghost ? 0.18 : 1} />
        <polygon points={polygon(f.end)} fill={ghost ? color : shade(color, 0.45)} fillOpacity={ghost ? 0.12 : 1} />
        <polygon points={polygon(f.top)} fill={ghost ? color : shade(color, 1.08)} fillOpacity={ghost ? 0.3 : 1} />
      </g>
    );
  };
  return (
    <div className="relative">
      <svg viewBox="-1.25 -1.55 4.3 3.4" className="h-[170px] w-full" aria-hidden>
        <polygon points={polygon(faces({ x: 0, y: 0, z: 0, l: 3, w: 1.4, h: 0 }).top)} fill="#ffffff" fillOpacity={0.04} />
        {box(0, 0, 0, 1, 0.8, 0.8, "#a78bfa", "a")}
        {box(1, 0, 0, 0.8, 0.8, 0.6, "#ff7a8a", "b")}
        {box(1.9, 0, 0.1, 0.7, 0.7, 0.7, "#5cc8ff", "c")}
        {box(0.1, 0.8, 0.05, 0.8, 0.7, 0.5, "#4ade80", "ghost", true)}
      </svg>
      <span className="absolute right-0 top-2 rounded-md border border-ok/40 bg-[#0f1115]/90 px-2 py-1 font-mono text-[10.5px] text-ok">Drop · 0.10, 0.05 m · R rotates</span>
      <span className="absolute bottom-0 left-0 rounded-md border border-bad/40 bg-[#0f1115]/90 px-2 py-1 font-mono text-[10.5px] text-bad">Collides with another box</span>
    </div>
  );
}

function BalanceMock({ shipment, vehicle, plan }: Props) {
  const long = plan.cogOffset.long * vehicle.l;
  const lat = plan.cogOffset.lat * vehicle.w;
  return (
    <div>
      <svg viewBox={`-0.1 -0.1 ${vehicle.l + 0.2} ${vehicle.w + 0.2}`} className="w-full" aria-hidden>
        <rect width={vehicle.l} height={vehicle.w} fill="#ffffff" fillOpacity={0.03} stroke="#ffffff" strokeOpacity={0.15} strokeWidth={0.03} />
        {plan.placed.map((b) => (
          <rect key={b.id} x={b.x} y={b.z} width={b.l} height={b.w} fill={colorOf(shipment.stops, b.stop)} fillOpacity={0.22} stroke="#08090b" strokeWidth={0.015} />
        ))}
        <line x1={vehicle.l / 2} y1={0} x2={vehicle.l / 2} y2={vehicle.w} stroke="#ffffff" strokeOpacity={0.3} strokeWidth={0.02} strokeDasharray="0.08 0.08" />
        <line x1={vehicle.l} y1={0} x2={vehicle.l} y2={vehicle.w} stroke="#f5b544" strokeWidth={0.06} />
        <circle cx={plan.cog.x} cy={plan.cog.z} r={0.16} fill="none" stroke="#f5b544" strokeWidth={0.04} />
        <circle cx={plan.cog.x} cy={plan.cog.z} r={0.06} fill="#f5b544" />
      </svg>
      <div className="mt-2 flex justify-between font-mono text-[10.5px] text-faint">
        <span>nose</span>
        <span className="text-ok">
          {fmtM(Math.abs(long))} m {long < 0 ? "toward nose" : "toward doors"} · {fmtM(Math.abs(lat))} m {lat < 0 ? "left" : "right"}
        </span>
        <span className="text-accent">doors</span>
      </div>
    </div>
  );
}

function EquipmentMock() {
  const longest = Math.max(...vehicles.map((v) => v.l));
  return (
    <div className="space-y-2.5">
      {vehicles.map((v) => (
        <div key={v.id} className="flex items-center gap-3">
          <span className="w-12 shrink-0 font-mono text-[11px] text-muted">{v.short}</span>
          <span className="h-3 rounded-sm border border-white/15 bg-white/[0.05]" style={{ width: `${(v.l / longest) * 100}%` }} />
        </div>
      ))}
      <div className="pt-1 font-mono text-[10.5px] text-faint">20′ and 40′ dry, 40′ high cube, 13.6 m curtainsider</div>
    </div>
  );
}

function Cell({ icon: Icon, title, text, className, children }: { icon: typeof Boxes; title: string; text: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("reveal flex flex-col rounded-2xl border border-line bg-white/[0.015] p-6", className)}>
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-lg bg-white/[0.04] ring-1 ring-line">
          <Icon className="size-4 text-accent" />
        </span>
        <h3 className="text-[16px] font-medium tracking-tight">{title}</h3>
      </div>
      <p className="mt-3 max-w-[460px] text-[13.5px] leading-relaxed text-muted">{text}</p>
      {children && <div className="mt-auto pt-7">{children}</div>}
    </div>
  );
}

function Features(props: Props) {
  const checks = [
    "Later drops load first, so nothing blocks an earlier one",
    "At least 75% of every base is supported",
    "Nothing rests on fragile or no-stack cargo",
    "Heavy never rests on much lighter",
    "This-side-up stays up; other boxes may turn",
    "Payload, stack height and door space limits",
  ];
  return (
    <section id="features" className="relative mx-auto max-w-[1200px] scroll-mt-20 px-6 py-20 lg:py-24">
      <Heading eyebrow="Features" title="A planner that knows how freight behaves" detail="Built for the person who has to make the load work, not the person who sells the container." />
      <div className="mt-14 grid gap-5 md:grid-cols-6">
        <Cell
          icon={Sparkles}
          title="Say it in plain words"
          text="Type “Unload Berlin first” or “Leave 50 cm free at the doors”. Common phrasings are understood instantly; anything else can go to an AI model running on your own graphics card."
          className="md:col-span-4"
        >
          <RulesMock />
        </Cell>
        <Cell icon={Move} title="Move it by hand" text="Drag a box: it snaps to walls and neighbours and settles on whatever is below. Dropped boxes lock, and the rest re-packs around them." className="md:col-span-2">
          <DragMock />
        </Cell>
        <Cell icon={Gauge} title="Balanced, not just full" text="Among equally full plans, the best balanced wins. The centre of gravity is shown on every plan." className="md:col-span-3">
          <BalanceMock {...props} />
        </Cell>
        <Cell icon={Check} title="Every rule, every box" text="Each plan is checked against the rules a loader would apply." className="md:col-span-3">
          <ul className="grid gap-2 text-[12.5px]">
            {checks.map((c) => (
              <li key={c} className="flex items-start gap-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-ok" />
                {c}
              </li>
            ))}
          </ul>
        </Cell>
        <Cell icon={ShieldCheck} title="Private by default" text="Files are read in the browser. Nothing is uploaded, so a client's packing list never leaves the machine." className="md:col-span-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              [FileText, "PDF"],
              [FileSpreadsheet, "Excel, CSV"],
              [ImageIcon, "Photos, via OCR"],
            ].map(([Icon, label]) => {
              const I = Icon as typeof FileText;
              return (
                <span key={label as string} className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-muted">
                  <I className="size-3.5" /> {label as string}
                </span>
              );
            })}
          </div>
        </Cell>
        <Cell icon={Truck} title="The equipment you use" text="Switch the container and the load re-packs in a moment." className="md:col-span-2">
          <EquipmentMock />
        </Cell>
        <Cell icon={Layers} title="A workspace for every shipment" text="Every plan saves as you work. Duplicate one for next week's run, or search by ref, city or item." className="md:col-span-2">
          <div className="grid grid-cols-3 gap-1.5 font-mono text-[10.5px]">
            {["SH-2041", "MX-5120", "GD-3318"].map((ref, i) => (
              <span key={ref} className="rounded-lg border border-line bg-black/30 px-2 py-2 text-center text-muted" style={{ opacity: 1 - i * 0.2 }}>
                {ref}
              </span>
            ))}
          </div>
        </Cell>
      </div>
    </section>
  );
}

function Stack({ plan }: Props) {
  const rows = [
    { icon: Boxes, title: "Packing engine", text: `Extreme-point 3D bin packing in TypeScript. ${plan.tried} strategies run in a Web Worker and the fullest, best balanced plan wins. Deterministic, so a plan can be reproduced.` },
    { icon: ScanText, title: "Document reading", text: "pdf.js text positions, SheetJS for spreadsheets and Tesseract.js OCR for photos, then header, unit and quantity detection with confidence scores." },
    { icon: Cpu, title: "On-device AI", text: "Optional. WebLLM runs Qwen2.5 1.5B on WebGPU to read free-text emails and unusual rule phrasings. No API key, no server, no per-request cost." },
    { icon: Move, title: "3D editing", text: "React Three Fiber with custom drag: grid and face snapping, gravity, collision and support checks while you move." },
  ];
  return (
    <section id="stack" className="relative scroll-mt-20 border-y border-line bg-white/[0.012]">
      <div className="mx-auto grid max-w-[1200px] gap-12 px-6 py-20 lg:grid-cols-[1fr_1.4fr] lg:py-24">
        <div>
          <Heading eyebrow="Under the hood" title="Real engineering, not a mock-up" />
          <p className="reveal mt-4 max-w-[440px] text-[15px] leading-relaxed text-muted">
            Every number on this page comes from the same engine the demo runs. The packer, the document reader and the rule parser are covered by unit tests.
          </p>
          <div className="reveal mt-8 flex flex-wrap gap-1.5 font-mono text-[11px] text-muted">
            {["Next.js 15", "React 19", "Three.js", "Tailwind 4", "Zustand", "Web Workers", "WebGPU", "Vitest"].map((t) => (
              <span key={t} className="rounded-md border border-line px-2 py-1">
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.title} className="reveal bg-[#0a0b0e] p-6">
              <r.icon className="size-4 text-accent" />
              <h3 className="mt-4 text-[15px] font-medium tracking-tight">{r.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">{r.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Numbers({ shipment, vehicle, plan }: Props) {
  const weight = shipment.items.reduce((s, i) => s + i.qty * i.kg, 0);
  const stats = [
    [fmtPct(plan.utilisation), `of a ${vehicle.name} filled`],
    [`${plan.placed.length}`, `units from ${shipment.items.length} lines, all placed`],
    [fmtKg(weight), `across ${shipment.stops.length} drops`],
    [`${plan.tried}`, "strategies compared per plan"],
  ];
  return (
    <section className="mx-auto max-w-[1200px] px-6 pb-6 pt-10">
      <p className="reveal text-center text-[13px] text-faint">The sample shipment above, packed by the engine when this page was built</p>
      <div className="mt-8 grid grid-cols-2 gap-8 md:grid-cols-4">
        {stats.map(([value, label]) => (
          <div key={label} className="reveal text-center">
            <div className="font-mono text-[clamp(28px,3.4vw,40px)] font-light tracking-tight tnum">{value}</div>
            <div className="mt-1 text-[12.5px] text-muted">{label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  const samples = [
    ["packing_list_RTM-2041.pdf", "Forwarder packing list, PDF"],
    ["order_PO-7719.xlsx", "Purchase order, Excel"],
    ["delivery_note_DN-58213.jpg", "Delivery note, photo"],
  ];
  return (
    <section className="mx-auto max-w-[1200px] px-6 py-20 lg:py-24">
      <div className="reveal relative overflow-hidden rounded-3xl border border-line-strong bg-[radial-gradient(ellipse_70%_90%_at_50%_0%,#2a2214_0%,#0d0e11_65%)] px-6 py-16 text-center">
        <h2 className="mx-auto max-w-[640px] text-[clamp(30px,4vw,46px)] font-medium leading-[1.06] tracking-[-0.03em]">See it pack a real list</h2>
        <p className="mx-auto mt-4 max-w-[480px] text-[15px] leading-relaxed text-muted">
          The demo workspace opens with four shipments ready. Or download a sample file and upload it yourself.
        </p>
        <Link
          href={DEMO}
          className="mt-8 inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-[14px] font-medium text-accent-fg shadow-[0_0_40px_-8px] shadow-accent/70 transition hover:brightness-110"
        >
          Open the live demo <ArrowRight className="size-4" />
        </Link>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {samples.map(([file, label]) => (
            <a
              key={file}
              href={`/samples/${file}`}
              download
              className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-line-strong hover:text-fg"
            >
              <Download className="size-3.5" /> {label}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-4 px-6 py-8 text-[12px] text-faint">
        <span className="flex items-center gap-2 text-muted">
          <Logo className="size-4 text-accent" /> Stowa
        </span>
        <span>A demo product. Companies, people and shipments in it are fictional.</span>
        <span className="ml-auto flex gap-4">
          <Link href={DEMO} className="transition-colors hover:text-fg">
            Demo
          </Link>
          <Link href="/login" className="transition-colors hover:text-fg">
            Sign in
          </Link>
        </span>
      </div>
    </footer>
  );
}

export function Landing(props: Props) {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <Nav />
      <main>
        <Hero {...props} />
        <Numbers {...props} />
        <HowItWorks {...props} />
        <Features {...props} />
        <Stack {...props} />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
