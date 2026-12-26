import React from 'react';
import Link from 'next/link';

const Footer: React.FC = () => {
  return (
    <footer className="mt-auto border-t border-white/10 bg-[#090e26]/70">
      <div className="container mx-auto py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-blue-200/65">
        <p>&copy; {new Date().getFullYear()} Coach Score &middot; Anonymous college coach reviews</p>
        <div className="flex items-center gap-5">
          <Link href="/schools" prefetch={false} className="hover:text-white transition-colors">
            Schools
          </Link>
          <Link href="/pages/search" prefetch={false} className="hover:text-white transition-colors">
            Search
          </Link>
          <Link href="/pages/rate" prefetch={false} className="hover:text-white transition-colors">
            Rate
          </Link>
          <Link href="/pages/contact" className="hover:text-white transition-colors">
            Contact
          </Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
