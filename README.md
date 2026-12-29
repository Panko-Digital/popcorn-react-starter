# Popcorn CMS — React Starter

A ready-to-use React + Vite starter for building websites powered by [Popcorn CMS](https://popcorncms.com).

## What's included

- **TanStack Query** for data fetching with automatic caching and deduplication
- **Typed API client** with content extraction helpers
- **React hooks** for loading pages, collections, media, and forms
- **Fallback defaults** so your site renders even when the API is unreachable
- **Tailwind CSS** for styling
- **TypeScript** throughout

## Quick start

Use Node.js 24 (or Node.js 22.12 or later on the 22.x release line) for
development and tests.

```bash
# Clone this repo
git clone https://github.com/popcorncms/react-starter.git my-site
cd my-site

# Install dependencies
npm install

# Add your API key
cp .env.example .env
# Edit .env and add your Popcorn CMS API key

# Start development
npm run dev
```

## Configuration

Create a `.env` file with:

```env
VITE_API_URL=https://api.popcorncms.com/v1/public
VITE_API_KEY=your-api-key-here
VITE_SITE_ID=your-site-id
```

Get your API key from **Popcorn CMS → Settings → API Keys**.
Use a site-scoped publishable key. These variables are embedded in the browser
bundle; never put management tokens or private credentials here.

## Builder previews and deployment

This source also renders Popcorn builder previews and hosted sites. Builder
previews receive an authorised read-only content snapshot, without API keys or
bearer tokens. Their configured forms are visible but submissions are disabled.
Live sites load published content and submit forms to the public API.

Preview CTAs navigate within the preview, including links to other pages and
sections. When a CTA has no saved URL, its label is matched to existing pages or
sections (for example, booking/contact, work/portfolio, and sign-up/registration).
Quote CTAs prefer an existing quote page or section before a contact destination.
Configured nested routes, query strings and section links are preserved. Explicit external
links are preserved; no destination is invented when there is no matching content.

Builder previews show editable image and logo placeholders when media is missing.
Image controls open the media picker; gallery, carousel and slideshow controls
open the collection picker. A gallery uses `config.display: "carousel"` or
`"slideshow"` to select those renderers, and `config.mediaCollectionId` to link
uploaded images.

Section blueprint entries support `layout`, `backgroundImage`, and
`backgroundImagePlaceholder` (an editor-only picker slot). Two-column sections
with text and media place them side by side. Header styles include horizontal,
centered, hamburger, floating and minimal, with `hasLogo` and `logoUrl` controlling
the brand image. Placeholders and picker controls are not rendered on live sites.

Hero sections (`hero` and `hero-split`) also accept three headline-led values of
`heroVariant`: `statement` (headline across the page, copy and actions beneath),
`poster` (headline across the page, then a large image with the copy beside it) and
`panel` (copy on a solid primary-coloured panel overlapping the image). `poster` and
`panel` fall back to `statement` when there is no image.

Three optional settings vary the sections below the hero. Each is ignored where it
does not fit the content, and leaving it out keeps the standard layout:

- `textLayout: "aside"` sets the heading in a column beside its text.
  Setting `textLayout` at all also groups repeated heading and text pairs, such as
  services or questions, into columns, or into rows when there are more than four.
- `cardLayout: "rows"` sets word-only cards, steps and those pairs as a ruled list.
- `sectionAccent: "primary"` or `"text"` fills a section holding only copy and
  buttons with that colour. An authored `backgroundColour` or image wins.

Background style cycles through `dark`, `light`, `gradient`, and `none`.
Saved styles update in place without reloading or moving the preview's scroll
position. Dark and light tint the whole image; gradient keeps a dark backdrop
behind the content and fades to transparent in the 4rem above and below it.
None leaves the image untreated, so check text contrast before publishing.

### Imported site content

Sites imported from another website use a few extra element types. Every value
is treated as untrusted: URLs are validated at render time and nothing is
injected as HTML.

| Element | `content` | `config` keys |
|---------|-----------|---------------|
| `quote` | The quote (`mediaUrl` is an optional avatar) | `author`, `role`, `rating` (1–5) |
| `pricing` | Plan name | `price`, `period`, `description`, `features[]` (max 12), `ctaLabel`, `href`, `highlighted`, `badge` |
| `embed` | `https` URL of the embedded content | `provider`, `title`, `aspect` (`16:9`, `4:3`, `1:1`, `tall`) |
| `icon-text` | Text (line breaks are kept) | `label`, `icon`, `href` |

`icon-text` icons come from a fixed list: `phone`, `mail`, `map-pin`, `clock`,
`globe`, `calendar`, `facebook`, `instagram`, `twitter`, `youtube`, `linkedin`,
`check`, `star`, `heart`, `users`, `award`, `truck`, `shield`, `utensils`,
`coffee`, `home`, `building`, `wifi`, `car` and `sparkles`. Anything else keeps
the default dot. Links may be relative, `#`, `http(s)`, `mailto:` or `tel:`;
unusable links are not rendered.

`embed` only frames the providers allowlisted in `src/lib/embeds.ts` (YouTube,
Vimeo, Google Maps and Forms, Calendly, Typeform, Tally, JotForm, Spotify,
SoundCloud, Loom, Wistia, OpenTable, Airtable, Genially) in a sandboxed,
lazy-loaded iframe. Any other `https` URL is shown as a link and everything else
is dropped. To support another provider, add it to the `RULES` table there.

Content areas with `role: "logos"` (or the blueprint layout `logos`) show their
`image` elements as a muted, centred logo strip. `quote` and `pricing` elements
flow into the cards grid like other cards; pricing tiers get one column each, up
to four.

The blueprint also accepts `header.cta` (`{ label, href }`, a primary button after
the navigation), `footer.linkGroups` (up to six `{ title?, links: [{ label, href }] }`
columns of up to twelve links) and `footer.contact` (`{ address?, phone?, email?,
hours?: string[] }`). All three are optional.

### Image composition and design tokens

Gallery configuration supports `galleryLayout` (`grid`, `editorial`, `masonry`),
desktop `columns` (2/3/4), `mobileColumns` (1/2), and `galleryGap`
(`compact`, `comfortable`, `spacious`). Editorial opts into a featured first
image; normal grids never select a feature automatically. Single-image galleries
use one centered column. Masonry uses CSS columns and retains DOM reading order.

Images support `imageAspect` (`square`, `portrait`, `landscape`, `wide`, `natural`),
`imageFit` (`cover`, `contain`), and `focalX`/`focalY` (0–100). `showCaptions`
and `tileStyle` (`plain`, `outlined`, `shadowed`) control tile presentation.
Editorial uses composition row heights instead of individual aspect ratios.
Carousel and slideshow also consume crop/focal-point and caption settings.
Carousel cards show one or two slides on mobile and configured columns on desktop.

Blueprint theme tokens control density, corners, shadows and button shape;
typography controls heading size/line height and body line height; layout controls
content and reading widths. Cards and imagery use these tokens instead of fixed
white surfaces/radii. Gallery settings in `theme` provide defaults, with explicit
component settings taking precedence. Structural section layouts and explicit
section padding remain author-controlled.

Visual settings stored in element config apply to both previews and live sites.

After editing this source in the Popcorn monorepo, run `npm run build` here
before using the local API preview. The API Dockerfile builds and includes the
same assets and sources; publish submodule changes and update the monorepo
revision together. The builder must handle `select-background` preview actions
and preserve element config when updating a gallery's collection.

For deployment, run `npm run build` and serve `dist/`. Set the three VITE
variables before building and rebuild when they change. Configure the host's
SPA fallback to serve `index.html` for paths that do not match a file.
Builder ZIP exports include Vercel/Netlify routing configurations and
step-by-step deployment instructions. Exported sites remain connected to
Popcorn for content, collections and forms; they are not offline snapshots.

## Project structure

```
src/
├── lib/
│   ├── api.ts          # API client and content extraction utilities
│   ├── forms.ts        # Form submission helper
│   └── utils.ts        # Utility functions (safeList, etc.)
├── hooks/
│   ├── usePageData.ts      # Full page data with content/list/dynamic helpers
│   ├── usePageContent.ts   # Simple content-only hook
│   ├── useCollection.ts    # Collection/list items hook
│   ├── useMedia.ts         # Media gallery hook
│   └── usePrefetchPage.ts  # Prefetch for instant navigation
├── components/
│   └── ExamplePage.tsx     # Example component showing all patterns
├── pages/
│   └── HomePage.tsx        # Example page with fallback content
├── App.tsx
└── main.tsx
```

## Core concepts

### 1. One API call per page

Each page in Popcorn CMS contains blocks, and each block contains elements. The `usePageData` hook fetches the entire page in a single request, then you extract what you need:

```tsx
import { usePageData } from './hooks/usePageData';

function AboutPage() {
  const { getContent, getList, isLoading } = usePageData('about');

  const content = getContent('hero-block');
  const teamMembers = getList('team-block');

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      <h1>{content?.['heading']?.value}</h1>
      <p>{content?.['description']?.value}</p>

      {teamMembers.map(member => (
        <div key={member.id}>{member.title}</div>
      ))}
    </div>
  );
}
```

### 2. Fallback defaults

Use `safeList` to provide fallback content that renders immediately while CMS data loads (or if the API is down):

```tsx
import { safeList } from './lib/utils';

const features = safeList(
  cmsData,                    // CMS data (may be empty)
  [                           // Fallback defaults
    { title: 'Fast', content: 'Built for speed' },
    { title: 'Secure', content: 'Enterprise-grade security' },
  ],
  (item) => ({               // Optional mapper for CMS data
    title: item.title,
    content: item.content,
  })
);
```

### 3. Form submissions

```tsx
import { submitForm } from './lib/forms';

async function handleSubmit(formData) {
  const result = await submitForm('your-form-id', {
    email: formData.email,
    name: formData.name,
    message: formData.message,
  });

  if (result.success) {
    alert('Thanks for your message!');
  }
}
```

### 4. Prefetching

Prefetch pages on hover or mount for instant navigation:

```tsx
import { usePrefetchPage } from './hooks/usePrefetchPage';

function Navigation() {
  // Prefetch the about page when nav mounts
  usePrefetchPage('about');

  return <a href="/about">About</a>;
}
```

## API reference

### Hooks

| Hook | Purpose |
|------|---------|
| `usePageData(slug)` | Full page with `getContent()`, `getList()`, `getDynamicContent()` |
| `usePageContent(slug, blockRef?)` | Simple content fields from a page |
| `useCollection(id)` | Collection items with pagination |
| `useMedia(options?)` | Media gallery with filters |
| `usePrefetchPage(slug)` | Prefetch page data on mount |

### API utilities

| Function | Purpose |
|----------|---------|
| `fetchFullPage(slug)` | Fetch a complete page with all blocks |
| `fetchPages()` | List all published pages |
| `extractPageContent(page, blockRef?)` | Extract content fields from page data |
| `extractPageListContent(page, blockRef)` | Extract list items from page data |
| `submitForm(formId, fields)` | Submit a form |

## Deployment

This is a standard Vite + React app. Deploy anywhere:

- **Vercel**: `npm run build` → deploy `dist/`
- **Netlify**: Set build command to `npm run build`, publish directory to `dist/`
- **Cloudflare Pages**: Same as above
- **Any static host**: Upload the `dist/` folder

## License

MIT
