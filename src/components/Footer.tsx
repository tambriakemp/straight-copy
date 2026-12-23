import { Link } from "react-router-dom";
import { COMMUNITY_URL } from "@/lib/community";

const Footer = () => {
  return (
    <footer className="bg-charcoal px-7 md:px-16 py-12 flex flex-col md:flex-row justify-between items-center gap-5 flex-wrap">
      <div className="font-serif text-[17px] font-light tracking-[0.28em] uppercase text-stone">
        Cre8 Visions
      </div>
      <div className="text-[14px] tracking-[0.1em] text-taupe">
        © 2026 Cre8 Visions. All rights reserved.
      </div>
      <ul className="flex flex-wrap justify-center gap-x-9 gap-y-4 list-none">
        <li>
          <a
            href={COMMUNITY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[13px] tracking-[0.2em] uppercase text-taupe no-underline hover:text-stone transition-colors duration-300"
          >
            Community
          </a>
        </li>
        <li>
          <a
            href="#"
            className="text-[13px] tracking-[0.2em] uppercase text-taupe no-underline hover:text-stone transition-colors duration-300"
          >
            Instagram
          </a>
        </li>
        <li>
          <a
            href="#"
            className="text-[13px] tracking-[0.2em] uppercase text-taupe no-underline hover:text-stone transition-colors duration-300"
          >
            LinkedIn
          </a>
        </li>
        <li>
          <Link
            to="/privacy"
            className="text-[13px] tracking-[0.2em] uppercase text-taupe no-underline hover:text-stone transition-colors duration-300"
          >
            Privacy
          </Link>
        </li>
      </ul>
    </footer>
  );
};

export default Footer;
