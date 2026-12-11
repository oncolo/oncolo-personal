import { Noto_Serif_Ethiopic, Noto_Serif, Noto_Sans } from "next/font/google";
import "./globals.css";

const ethiopic = Noto_Serif_Ethiopic({ subsets: ["ethiopic"], weight: ["400", "700"], variable: "--ethiopic", display: "swap", preload: false });
const serif = Noto_Serif({ subsets: ["latin"], weight: ["400", "700", "800"], variable: "--serif", display: "swap", preload: false });
const sans = Noto_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--sans", display: "swap", preload: false });

export const metadata = {
  title: "Gursha — Ethiopian Restaurant",
  description: "Traditional Ethiopian cuisine, ordered directly from our kitchen.",
  icons: {
    icon: "/images/logo/logo.png",
    apple: "/images/logo/logo.png",
  },
};

export default function Root({ children }) {
  return (
    <html lang="en">
      <body className={`${serif.variable} ${sans.variable} ${ethiopic.variable}`}>{children}</body>
    </html>
  );
}
