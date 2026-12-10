import { read } from "@/lib/db";
import Menu from "@/components/Menu";
import HeroBg from "@/components/HeroBg";
import AnchorLink from "@/components/AnchorLink";

export const dynamic = "force-dynamic";

export default async function Home() {
  let menu, settings;
  try {
    const data = await read();
    menu = data.menu;
    settings = data.settings;
    console.log("[page] menu count:", menu.length, "settings:", !!settings);
  } catch (e) {
    console.error("[page] read() error:", e);
    menu = [];
    settings = {};
  }

  return (
    <main>
      <header className="hero">
        <HeroBg variant="hero" />
        <span className="glyph" aria-hidden="true">ጉ</span>

        <nav className="topnav" aria-label="Main navigation">
          <AnchorLink href="#" className="brand" aria-label="Gursha Home">
            <img src="/images/logo/logo-hero.png" alt="Gursha Ethiopian Restaurant" className="brand-logo" />
          </AnchorLink>
          <div className="nav-links">
            <AnchorLink href="#menu">Menu</AnchorLink>
            <AnchorLink href="#info">Hours &amp; Location</AnchorLink>
          </div>
        </nav>

        <div className="hero-t">
          {settings.banner && <p className="hero-banner">{settings.banner}</p>}
          <h1>Gursha</h1>
          <p>
            Eaten by hand, shared with love. Traditional Ethiopian food from our home kitchen straight to your plate.
          </p>
          <div className="hero-actions">
            <AnchorLink className="btn" href="#menu">Browse Menu</AnchorLink>
            <AnchorLink className="btn-ghost" href="#info">Hours &amp; Location</AnchorLink>
          </div>
        </div>

        <div className="hero-bottom">
          <p className="hours">
            {settings.hours}
            <br />
            {settings.address} · {settings.deliveryEnabled ? "Pickup & Delivery" : "Pickup Only"}
            {settings.prepMinutes ? ` · ~${settings.prepMinutes} min prep` : ""}
          </p>
        </div>
      </header>

      <Menu items={menu} settings={settings} />

      <footer id="info" className="foot">
        <div className="foot-in">
          <div className="foot-brand">
            <img src="/images/logo/logo-tight.png" alt="Gursha logo" className="foot-logo" />
            <div>
              <strong>Gursha Ethiopian Restaurant</strong>
              <p>
                {settings.address} · {settings.hours}
                {settings.phone ? ` · ${settings.phone}` : ""}
              </p>
            </div>
          </div>
          <div className="foot-links">
            <AnchorLink href="#menu">Back to Menu</AnchorLink>
          </div>
        </div>
      </footer>
    </main>
  );
}
