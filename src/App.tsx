import { CheckoutReturn, PaymentsEnabled } from "./components/Purchase";
/**
 * App
 *
 * Structure-driven shell for a published Popcorn CMS site.
 *
 * Everything is derived from the API: the brand, navigation, design tokens, and
 * the set of routes. Adding a page in the CMS adds a route here without a code
 * change.
 *
 * Deep links work because the published-sites middleware serves this shell for
 * every path on a site's host, so BrowserRouter can own the URL.
 */
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
  MemoryRouter,
  useNavigate,
} from "react-router-dom";
import { useState, type ReactNode, type MouseEvent } from "react";
import { useSite } from "./hooks/useSite";
import { blueprintToCssVariables, useBlueprintFonts, SiteDesignContext } from "./lib/blueprint";
import { CmsPage } from "./pages/CmsPage";
import { SiteHeader } from "./components/SiteHeader";
import { SiteFooter, FooterSlot } from "./components/SiteFooter";
import { ErrorBoundary } from "./components/ErrorBoundary";
import type { SiteMetadata } from "./lib/api";
import { previewSnapshot } from "./lib/api";
import { SplashPage } from "./pages/SplashPage";
import { previewLinkTarget } from "./lib/preview-links";

/**
 * Renders whichever page slug is in the URL.
 *
 * Only used by the catch-all route, so that pages which exist in the CMS but
 * are absent from navigation still resolve.
 */
function RoutedPage({ site }: { site: SiteMetadata }) {
  const { slug } = useParams<{ slug: string }>();
  const resolved = slug || site.homeSlug;
  return (
    <section id={resolved}>
      <CmsPage key={resolved} slug={resolved} siteName={site.name} blueprint={site.blueprint} />
    </section>
  );
}

function SiteRoutes({ site }: { site: SiteMetadata }) {
  const [splashDone, setSplashDone] = useState(false);
  const page = (slug: string) => (
    <>
      {slug === site.homeSlug && site.splash && !splashDone && (
        <SplashPage
          slug={site.splash.slug}
          mode={site.splash.mode}
          enterTo={site.splash.enterTo}
          enterLabel={site.splash.enterLabel}
          onEnter={() => setSplashDone(true)}
        />
      )}
      <section id={slug}>
        <CmsPage isHome={slug === site.homeSlug} slug={slug} siteName={site.name} blueprint={site.blueprint} />
      </section>
      {slug === site.homeSlug && site.sectionSlugs?.map(sectionSlug => (
        <section id={sectionSlug} key={sectionSlug}>
          <CmsPage slug={sectionSlug} siteName={site.name} blueprint={site.blueprint} embedded />
        </section>
      ))}
    </>
  );

  return (
    <Routes>
      <Route path="/" element={page(site.homeSlug)} />
      <Route path={`/${site.homeSlug}`} element={page(site.homeSlug)} />

      {/*
        Navigation paths are literal, so the slug is bound per route rather than
        read from params — these routes have no param to read.
      */}
      {site.navigation.filter(item => item.slug !== site.homeSlug && !item.path.includes("#")).map((item) => (
        <Route key={item.slug} path={item.path} element={page(item.slug)} />
      ))}

      {/*
        Pages that exist in the CMS but are absent from navigation. CmsPage
        reports a missing page in place, so an unknown slug is not a dead end.
      */}
      <Route path="/:slug" element={<RoutedPage site={site} />} />

      {/* Deeper paths have no page equivalent yet. */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function SiteShell() {
  const [footerSlot, setFooterSlot] = useState<HTMLDivElement | null>(null);
  const { site, isLoading, isError } = useSite();

  useBlueprintFonts(site?.blueprint);

  const style = blueprintToCssVariables(site?.blueprint);

  // Site metadata drives the whole shell, so hold the frame until it resolves
  // rather than rendering a placeholder brand that then changes.
  if (isLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        aria-busy="true"
      >
        <span className="sr-only">Loading site</span>
      </div>
    );
  }

  // Without metadata there is no navigation or theme, but the home page can
  // still render from its own request — a degraded site beats a blank document.
  if (isError || !site) {
    return (
      <div className="min-h-screen flex flex-col" style={style}>
        <main className="flex-1">
          <CmsPage slug="home" />
        </main>
      </div>
    );
  }

  return (
    <PaymentsEnabled.Provider value={site.paymentsEnabled}>
    <SiteDesignContext.Provider value={site.blueprint}>
    <div className={site.blueprint?.header?.style === "sidebar" ? "min-h-screen flex flex-col lg:flex-row" : "min-h-screen flex flex-col"} style={style}>
      <ErrorBoundary>
        <SiteHeader site={site} />
      </ErrorBoundary>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1">
          <CheckoutReturn />
          <FooterSlot.Provider value={footerSlot}><SiteRoutes site={site} /></FooterSlot.Provider>
        </main>

        <ErrorBoundary>
          <SiteFooter site={site} signupRef={setFooterSlot} />
        </ErrorBoundary>
      </div>
    </div>
    </SiteDesignContext.Provider>
    </PaymentsEnabled.Provider>
  );
}

function PreviewNavigation({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest("a") : null;
    if (anchor?.hasAttribute("download") || (anchor?.target && anchor.target !== "_self")) return;
    const href = anchor?.getAttribute("href");
    if ((href?.startsWith("/") && !href.startsWith("//")) || href?.startsWith("#")) {
      event.preventDefault();
      navigate(previewSnapshot ? previewLinkTarget(href, previewSnapshot) || href : href);
    }
  };
  return <div onClick={handleClick}>{children}</div>;
}

export default function App() {
  if (previewSnapshot) {
    return (
      <MemoryRouter>
        <PreviewNavigation><SiteShell /></PreviewNavigation>
      </MemoryRouter>
    );
  }
  return (
    <BrowserRouter>
      <SiteShell />
    </BrowserRouter>
  );
}
