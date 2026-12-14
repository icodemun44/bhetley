import type { ReactNode } from "react";

export interface LegalPageSection {
  id: string;
  heading: string;
  body: ReactNode;
}

export interface LegalPageLayoutProps {
  title: string;
  lastUpdated: string;
  intro?: ReactNode;
  sections: LegalPageSection[];
}

export function LegalPageLayout({ title, lastUpdated, intro, sections }: LegalPageLayoutProps) {
  return (
    <main id="main-content" className="mx-auto w-full max-w-5xl px-4 py-16 sm:py-20">
      <header className="mb-10 flex flex-col gap-2 border-b border-border pb-8">
        <h1 className="font-display text-balance text-4xl font-normal tracking-tight text-foreground">
          {title}
        </h1>
        <p className="text-sm text-muted-foreground">Last updated {lastUpdated}</p>
        {intro && <div className="mt-4 text-pretty text-muted-foreground">{intro}</div>}
      </header>

      <div className="flex flex-col gap-10 md:flex-row md:items-start md:gap-16">
        <nav
          aria-label="Table of contents"
          className="order-2 shrink-0 md:sticky md:top-8 md:order-1 md:w-56"
        >
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            On this page
          </p>
          <ol className="flex flex-col gap-2 text-sm">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-foreground underline-offset-4 hover:underline"
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="order-1 flex min-w-0 flex-1 flex-col gap-10 md:order-2">
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-8">
              <h2 className="mb-3 text-xl font-bold text-foreground">{section.heading}</h2>
              <div className="text-pretty text-muted-foreground">{section.body}</div>
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
