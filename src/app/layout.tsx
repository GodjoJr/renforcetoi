import type { Metadata, Viewport } from "next";
import "./globals.css";
import StoreProvider from "@/components/StoreProvider";
import BottomNav from "@/components/BottomNav";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import BandeauHorsLigne from "@/components/BandeauHorsLigne";
import SuiviErreurs from "@/components/SuiviErreurs";
import Tutoriel from "@/components/Tutoriel";
import QuoiDeNeuf from "@/components/QuoiDeNeuf";

export const metadata: Metadata = {
  title: "RenforceToi",
  description: "Suivi de renforcement musculaire pour la préparation à la course à pied",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RenforceToi",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#FF6B4A",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Applique le thème avant l'affichage pour éviter un flash clair en mode sombre. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("renforcetoi-theme")==="sombre")document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-dvh bg-neutral-50 text-neutral-900 antialiased">
        <BandeauHorsLigne />
        <SuiviErreurs />
        <StoreProvider>
          <div className="mx-auto max-w-md pb-24">{children}</div>
          <BottomNav />
          <Tutoriel />
          <QuoiDeNeuf />
        </StoreProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
