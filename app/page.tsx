import type { Metadata } from 'next';
import { Funnel_Display, Geist, Geist_Mono } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import BenchDemo from '@/components/landing/BenchDemo';
import Logo from '@/components/landing/Logo';
import { METHOD_COLOR } from '@/lib/ui';
import './landing.css';

export const metadata: Metadata = {
  title: 'Request Lab: an API client in a browser tab',
  description: 'Send requests, check responses and run whole collections from your browser. No install, no account.',
};

const display = Funnel_Display({ subsets: ['latin'], variable: '--display' });
const sans = Geist({ subsets: ['latin'], variable: '--sans' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--mono' });

const WRAP = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8';
const MAT = 'bg-(--mat) text-(--mat-ink) [--logo-cut:var(--mat)] bg-[linear-gradient(var(--mat-ln)_1px,transparent_1px),linear-gradient(90deg,var(--mat-ln)_1px,transparent_1px)] bg-[size:40px_40px]';
const H2 = 'font-(family-name:--display) text-3xl leading-[1.1] font-semibold tracking-[-.02em] text-balance sm:text-[44px]';
const CTA = 'inline-flex h-12 items-center rounded-lg bg-(--tape) px-6 font-semibold text-(--tape-ink) hover:brightness-105 focus-visible:outline-(--mat-ink)';

const CHECKS: [string, string, string][] = [
  ['Status equals', '', '201'],
  ['Response time under', '', '800 ms'],
  ['JSON value equals', '$.status', 'paid'],
  ['JSON value contains', '$.customer.email', '@northwind'],
  ['JSON path exists', '$.id', ''],
];
const RUN: [string, string, string, string, string][] = [
  ['✓', 'POST', 'Create order', '201', 'Saved {{orderId}}'],
  ['✓', 'GET', 'Get order', '200', ''],
  ['✕', 'PATCH', 'Update shipping', '200', 'Echoes the address: expected Berlin, got Bern'],
  ['✓', 'DELETE', 'Void payment', '200', ''],
];
const FACTS: [string, string][] = [
  ['Collections, environments, history', 'Saved in this browser’s local storage. There is no server copy.'],
  ['Auth tab credentials', 'Never saved. They are gone when you reload.'],
  ['Values saved from responses', 'Kept in memory, for this tab only.'],
  ['Your requests', 'Sent straight from the browser, so the API has to allow this origin (CORS).'],
  ['Your Postman collections', 'Import v2.1 files up to 5 MB, and export back to the same format.'],
];

function Tool({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="grid items-start gap-6 border-t border-sb py-12 md:grid-cols-[5fr_7fr] md:gap-12 md:py-16">
      <div><h2 className={H2}>{title}</h2><p className="mt-4 max-w-[42ch] text-lg text-mut">{text}</p></div>
      {children}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div data-landing="" className={`${display.variable} ${sans.variable} ${mono.variable} bg-bg font-sans text-base leading-normal text-ink`}>
      <header className={`${MAT} pb-44 md:pb-56`}>
        <div className={`${WRAP} flex items-center justify-between py-5`}>
          <Logo className="text-lg" />
          <Link href="/app" className="rounded-md px-2 py-2 font-medium underline decoration-(--tape) decoration-2 underline-offset-[6px] focus-visible:outline-(--mat-ink)">Open the workbench</Link>
        </div>
        <div className={`${WRAP} grid items-end gap-6 pt-12 pb-10 md:grid-cols-[7fr_5fr] md:gap-12 md:pt-20 md:pb-14`}>
          <h1 className="font-(family-name:--display) text-[clamp(44px,7.4vw,100px)] leading-[.95] font-bold tracking-[-.03em] [word-spacing:.06em]">Put your API on&nbsp;the bench.</h1>
          <div className="max-w-[44ch]">
            <p className="text-lg text-(--mat-mut)">Request Lab is an API client in a browser tab. Send a request, check the answer, and keep what you need for the next one. Nothing to install, no account.</p>
            <Link href="/app" className={`${CTA} mt-6`}>Open the workbench</Link>
          </div>
        </div>
      </header>

      <main>
        <section aria-label="Try a request" className={`${WRAP} -mt-44 md:-mt-56`}><BenchDemo /></section>

        <div className={`${WRAP} pt-16 md:pt-24`}>
          <Tool title="Check answers, no script needed" text="Pick what to check from a list and type what you expect. When a check fails, you see both values side by side.">
            <ul className="overflow-hidden rounded-xl bg-pn">
              {CHECKS.map(([kind, path, want]) => (
                <li key={kind} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 border-b border-ln px-5 py-3.5 last:border-b-0 sm:grid-cols-[1.2fr_1.2fr_1fr]">
                  <span className="font-medium">{kind}</span>
                  <code className="font-mono text-sm text-syn-key max-sm:order-3 max-sm:col-span-2">{path}</code>
                  <code className="text-right font-mono text-sm">{want}</code>
                </li>
              ))}
            </ul>
          </Tool>

          <Tool title="Keep a value, use it next" text="Pull a token or an id out of one response and it becomes a variable in every request that follows.">
            <div className="grid gap-3 font-mono text-sm sm:text-base">
              <p className="rounded-xl bg-pn px-5 py-4"><span className="text-syn-key">&quot;id&quot;</span>: <mark className="rounded-sm bg-(--tape) px-1 text-(--tape-ink)">&quot;ord_8f3k29&quot;</mark></p>
              <p className="ml-6 border-l-2 border-ink py-1 pl-5 sm:ml-16">$.id saved as {'{{orderId}}'}</p>
              <p className="rounded-xl bg-pn px-5 py-4 [overflow-wrap:anywhere]"><span className={METHOD_COLOR.GET}>GET</span> {'{{baseUrl}}'}/orders/<mark className="rounded-sm bg-(--tape) px-1 text-(--tape-ink)">{'{{orderId}}'}</mark></p>
            </div>
          </Tool>

          <Tool title="Run the whole set in order" text="One click sends every request in a collection. Stop at the first failure or carry on, then re-run only what failed.">
            <ul className="overflow-hidden rounded-xl bg-pn">
              {RUN.map(([mark, method, name, code, note]) => (
                <li key={name} className="border-b border-ln px-5 py-3 last:border-b-0">
                  <div className="flex items-baseline gap-3">
                    <span aria-label={mark === '✓' ? 'passed' : 'failed'} className={mark === '✓' ? 'text-ok' : 'text-err'}>{mark}</span>
                    <span className={`w-14 font-mono text-xs font-medium ${METHOD_COLOR[method]}`}>{method}</span>
                    <span className="flex-1 font-medium">{name}</span><span className="font-mono text-sm">{code}</span>
                  </div>
                  {note && <p className={`ml-7 font-mono text-[13px] ${mark === '✓' ? 'text-mut' : 'text-err'}`}>{note}</p>}
                </li>
              ))}
            </ul>
          </Tool>
        </div>

        <section className="bg-pn py-16 md:py-24">
          <div className={WRAP}>
            <h2 className={`${H2} max-w-[18ch]`}>Know where everything is kept</h2>
            <dl className="mt-10">
              {FACTS.map(([k, v]) => <div key={k} className="grid gap-1 border-t border-ln py-5 md:grid-cols-[5fr_7fr] md:gap-12"><dt className="font-semibold">{k}</dt><dd className="text-mut">{v}</dd></div>)}
            </dl>
          </div>
        </section>
      </main>

      <footer className={MAT}>
        <div className={`${WRAP} flex flex-wrap items-end justify-between gap-8 py-20 md:py-28`}>
          <p className="font-(family-name:--display) text-[clamp(36px,5.6vw,72px)] leading-none font-bold tracking-[-.03em]">Your turn to send&nbsp;one.</p>
          <Link href="/app" className={CTA}>Open the workbench</Link>
        </div>
      </footer>
    </div>
  );
}
