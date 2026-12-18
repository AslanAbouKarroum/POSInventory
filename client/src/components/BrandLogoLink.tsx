import akLogo from '../assets/ak-logo-light.svg';

const PORTFOLIO_URL = 'https://portfolio-51737a.fly.dev/';

export function BrandLogoLink() {
  return (
    <div className="flex justify-center py-4">
      <a
        href={PORTFOLIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Developer Portfolio"
        title="Developer Portfolio"
        className="group inline-flex items-center justify-center rounded-xl p-1 opacity-85 transition duration-200 hover:-translate-y-0.5 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
      >
        <img
          src={akLogo}
          alt="AK"
          className="h-8 w-8 rounded-lg shadow-xs transition group-hover:shadow-sm"
        />
      </a>
    </div>
  );
}
