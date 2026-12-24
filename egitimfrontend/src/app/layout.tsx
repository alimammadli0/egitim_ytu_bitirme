import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const poppins = Poppins({
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NODE_ENV === 'production' ? 'https://airehberim.com' : 'http://localhost:3000'),
  title: "AI Rehberim - Türkiye'nin En Kapsamlı AI Üniversite Rehberlik Platformu",
  description: "YÖK Atlas verilerini kullanarak öğrencilere akıllı rehberlik sunan devrimsel platform. 200+ üniversite, 5000+ bölüm ve güncel yerleştirme verileri ile AI destekli üniversite seçimi.",
  keywords: "üniversite seçimi, YÖK Atlas, AI rehberlik, üniversite puanları, bölüm seçimi, eğitim danışmanlığı, Türkiye üniversiteleri, AI Rehberim",
  authors: [{ name: "AI Rehberim" }],
  creator: "AI Rehberim",
  publisher: "AI Rehberim",
  robots: "index, follow",
  icons: {
    icon: [
      {
        url: "/images/logo2.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: "/images/logo2.png",
        sizes: "16x16",
        type: "image/png",
      }
    ],
    apple: {
      url: "/images/logo2.png",
      sizes: "180x180",
      type: "image/png",
    },
  },
  openGraph: {
    type: "website",
    locale: "tr_TR",
    url: "https://airehberim.com",
    title: "AI Rehberim - AI Destekli Üniversite Rehberlik Platformu",
    description: "100.000+ öğrencinin tercih edeceği, üniversitelerin güveneceği AI destekli rehberlik platformu. Artık pahalı özel rehber öğretmenlere gerek yok!",
    siteName: "AI Rehberim",
    images: [
      {
        url: "/images/logo2.png",
        width: 1200,
        height: 630,
        alt: "AI Rehberim - AI Destekli Üniversite Rehberlik Platformu",
      }
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Rehberim - AI Destekli Üniversite Rehberlik",
    description: "Türkiye'nin en kapsamlı AI üniversite rehberlik platformu",
    images: ["/images/logo2.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={`${inter.variable} ${poppins.variable}`}>
      <body className={`${inter.className} antialiased`}>
        {children}
      </body>
    </html>
  );
}
