import { TagManager } from "@/components/TagManager";

// Public marketing pages (pricing, guides, legal). The landing page lives at app/page.tsx,
// outside this group, and renders <TagManager /> itself.
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <TagManager />
    </>
  );
}
