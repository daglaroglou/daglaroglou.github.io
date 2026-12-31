import Headline from "@/components/Headline";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Chassis, Panel, type Tone } from "@/components/Chassis";
import GlyphDisc from "@/components/GlyphDisc";
import { GitHubMark } from "@/components/icons/GitHubMark";
import { PayPalMark, RevolutMark } from "@/components/icons/PaymentMarks";
import { TOYS } from "@/glyph/toys";

const heart = TOYS.find((t) => t.id === "heart")!;

const METHODS = [
  { name: "GitHub Sponsors", text: "Monthly or one-time", href: "https://github.com/sponsors/daglaroglou", Icon: GitHubMark },
  { name: "PayPal", text: "One-time donation", href: "https://paypal.me/daglaroglou", Icon: PayPalMark },
  { name: "Revolut", text: "Send directly", href: "https://revolut.me/daglaroglouc", Icon: RevolutMark },
];

const WALLETS = [
  { name: "Bitcoin (BTC)", address: "bc1qp62x7ehcvddyf6yw4ye5dy9uw8hllxhah3u447" },
  { name: "Ethereum (ETH)", address: "0xcD6782ADccb748ae13a08fd2A237dABE97Df0074" },
];

const Wallet = ({ name, address }: (typeof WALLETS)[number]) => {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setState("copied");
    } catch {
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 2200);
  };
  return (
    <div className="flex items-end justify-between gap-5">
      <div className="min-w-0">
        <h4 className="font-medium">{name}</h4>
        <code className="break-all font-sans text-[0.95rem] text-muted-foreground">{address}</code>
      </div>
      <button type="button" className="btn btn-round flex-none" onClick={copy} aria-label={`Copy ${name} address`}>
        {state === "copied" ? <Check className="size-[1.1rem]" /> : <Copy className="size-[1.1rem]" />}
        <span className="sr-only" role="status">
          {state === "copied" ? "Copied" : state === "failed" ? "Copy failed, select the address instead" : ""}
        </span>
      </button>
    </div>
  );
};

const Support = () => (
  <section id="support" className="pb-24 md:pb-36">
    <div className="shell">
      <Chassis>
        <Panel tone={3} className="grid place-items-center">
          <GlyphDisc draw={heart.draw} className="w-52 md:w-[82%]" />
        </Panel>
        <Panel tone={4} screws={["tr"]} className="flex flex-col justify-center md:col-span-2">
          <Headline className="slab-xl">Support my work</Headline>
          <p className="mt-6 max-w-[52ch] text-lg text-muted-foreground">
            If one of my projects saved you time, you can help fund the next one. Everything I receive goes into more
            open source.
          </p>
        </Panel>
        {METHODS.map(({ name, text, href, Icon }, i) => (
          <Panel
            key={name}
            tone={([2, 1, 5] as Tone[])[i]}
            className="!p-0 transition-colors duration-150 hover:!bg-[hsl(var(--primary))] hover:text-[hsl(var(--primary-foreground))]"
          >
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-5 p-[clamp(1.25rem,2.2vw,2.25rem)] -outline-offset-4"
            >
              <Icon className="size-8 flex-none" />
              <span>
                <span className="block text-xl font-medium">{name}</span>
                <span className="opacity-70">{text}</span>
              </span>
            </a>
          </Panel>
        ))}
        <Panel tone={6} className="md:col-span-3">
          <h3 className="slab slab-md">Crypto</h3>
          <div className="mt-6 grid gap-x-14 gap-y-7 lg:grid-cols-2">
            {WALLETS.map((w) => (
              <Wallet key={w.name} {...w} />
            ))}
          </div>
          <p className="mt-7 text-[0.95rem] text-muted-foreground">
            Check the address before you send. Crypto transfers cannot be reversed.
          </p>
        </Panel>
      </Chassis>
    </div>
  </section>
);

export default Support;
