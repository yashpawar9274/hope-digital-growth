import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "HOPE Digital Growth | Meta Ads & Digital Marketing",
  description: "Thoughtful Meta advertising, campaign strategy and performance optimisation for growing businesses."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
