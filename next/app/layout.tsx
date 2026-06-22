import { ThemeProvider } from "@/components/ThemeProvider";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { SiteScriptInjector } from "@/lib/shared/script-injector";
import fetchContentType from "@/lib/strapi/fetchContentType";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800", "900"],
});

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await fetchContentType("setting", "", true);

  return (
    <html>
      <GoogleAnalytics gaId={settings?.keys?.googleAnalyticsId} />
      <body className={inter.className}>
        <ThemeProvider defaultTheme={settings?.themeSwitcher?.defaultTheme}>
          {children}
          {settings?.themeSwitcher?.enabled && <ThemeSwitcher />}
          <SiteScriptInjector scripts={settings?.scripts || []} />
        </ThemeProvider>
      </body>
    </html>
  );
}

