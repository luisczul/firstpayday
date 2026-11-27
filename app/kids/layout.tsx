import type { Metadata } from "next";

// No Smart App Banner on the kids' tablet board.
export const metadata: Metadata = { title: "Kids", itunes: null };

export default function KidsLayout({ children }: { children: React.ReactNode }) {
  return <div className="kiosk paper-texture">{children}</div>;
}
