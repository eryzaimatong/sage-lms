import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted variable fonts (latin subset from Google Fonts, OFL licensed) so builds don't need network access.
const bricolage = localFont({
  src: "../fonts/bricolage.woff2",
  variable: "--font-bricolage",
  weight: "500 700",
  display: "swap",
});

const manrope = localFont({
  src: "../fonts/manrope.woff2",
  variable: "--font-manrope",
  weight: "400 700",
  display: "swap",
});

const jetbrains = localFont({
  src: "../fonts/jetbrains.woff2",
  variable: "--font-jetbrains",
  weight: "500 600",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Sage", template: "%s · Sage" },
  description: "Sage learning management system: courses, slides and activities in one place.",
};

// Applies the saved theme before paint so there is no light/dark flash.
const themeScript = `try{var t=localStorage.getItem('sage-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${bricolage.variable} ${manrope.variable} ${jetbrains.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
