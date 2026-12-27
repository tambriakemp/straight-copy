import { Link } from "react-router-dom";

const offers = [
  {
    num: "Starts at $5,000 · One time",
    title: "The *Setup*",
    desc: "Everything your business needs to run on AI, built on your accounts and owned by you.",
    steps: [
      "Your website, designed and built",
      "Your marketing platforms, set up and connected",
      "AI automations for the work you keep doing by hand",
      "Your processes written down so your team and your AI can follow them",
    ],
  },
  {
    num: "Starts at $3,000 a month · Month to month",
    title: "Your *CAIO*",
    desc: "One partner responsible for everything we built, every month.",
    steps: [
      "We maintain your website, platforms, and automations",
      "We update your AI when your offers or prices change",
      "We tell you which new AI developments matter to your business and which ones you can ignore",
    ],
  },
];

const appTags = ["Web Apps", "Mobile Apps"];

const renderTitle = (title: string) => {
  const parts = title.split(/(\*[^*]+\*)/g);
  return parts.map((part, i) =>
    part.startsWith("*") && part.endsWith("*") ? (
      <em key={i} className="italic text-accent">{part.slice(1, -1)}</em>
    ) : (
      <span key={i}>{part}</span>
    )
  );
};

const ServicesSection = () => {
  return (
    <section id="services" className="py-[120px] md:py-[160px] bg-warm-white">
      <div className="max-w-[1400px] mx-auto px-7 md:px-16">
        {/* Centered section header with double leading lines */}
        <div className="max-w-[960px] mx-auto text-center mb-20 md:mb-24 reveal">
          <p className="inline-flex items-center justify-center gap-3.5 text-[13px] font-medium tracking-[0.35em] uppercase text-accent mb-8 before:content-[''] before:w-9 before:h-px before:bg-accent after:content-[''] after:w-9 after:h-px after:bg-accent">
            The Service
          </p>
          <h2
            className="font-serif font-light leading-[1.05] text-ink mb-8"
            style={{ fontSize: "clamp(50px, 5.2vw, 82px)", letterSpacing: "-0.01em" }}
          >
            Hire us as your fractional<br className="hidden md:block" /> <em className="italic text-accent">Chief AI Officer.</em>
          </h2>
          <p className="text-[21px] font-light leading-[1.75] text-taupe max-w-[680px] mx-auto">
            A Chief AI Officer, or CAIO, decides where AI belongs in your company and makes sure it gets built. We do that job for a monthly fee, whether you run the business by yourself or lead a team, and you never have to add an executive to payroll. We start by setting up your foundation, then we stay on to run it.
          </p>
        </div>

        {/* Setup and monthly cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[2px] bg-mist-custom">
          {offers.map((a, i) => (
            <div
              key={a.num}
              className={`group bg-cream p-12 md:p-[60px] md:py-[72px] relative overflow-hidden transition-colors duration-500 hover:bg-ink reveal ${
                i > 0 ? `reveal-delay-${i}` : ""
              } before:content-[''] before:absolute before:top-0 before:left-0 before:right-0 before:h-[2px] before:bg-accent before:scale-x-0 before:origin-left before:transition-transform before:duration-500 hover:before:scale-x-100`}
            >
              <div className="text-[13px] font-medium tracking-[0.28em] uppercase text-taupe mb-12 transition-colors duration-500 group-hover:text-stone">
                {a.num}
              </div>
              <h3 className="font-serif text-[34px] md:text-[42px] font-light text-ink mb-7 leading-[1.08] transition-colors duration-500 group-hover:text-warm-white">
                {renderTitle(a.title)}
              </h3>
              <p className="text-[19px] font-light leading-[1.75] text-charcoal mb-10 transition-colors duration-500 group-hover:text-stone">
                {a.desc}
              </p>
              <ul className="list-none">
                {a.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="text-[17px] font-light leading-[1.6] text-charcoal py-4 border-t border-mist-custom grid grid-cols-[20px_1fr] gap-3.5 transition-colors duration-500 group-hover:text-stone group-hover:border-warm-white/[0.08]"
                  >
                    <span className="text-accent text-[16px] leading-[1.7]">→</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col sm:flex-row justify-center gap-9 items-center reveal">
          <Link
            to="/contact"
            className="font-sans text-[14px] font-medium tracking-[0.22em] uppercase text-warm-white bg-accent px-11 py-5 no-underline inline-block hover:bg-accent/90 hover:-translate-y-0.5 transition-all duration-300"
          >
            Hire your CAIO
          </Link>
          <Link
            to="/fractional-caio"
            className="font-sans text-[14px] font-medium tracking-[0.22em] uppercase text-charcoal no-underline inline-flex items-center gap-3 hover:gap-[18px] hover:text-accent transition-all duration-300 after:content-['→'] after:text-[16px]"
          >
            What is a fractional CAIO?
          </Link>
        </div>

        {/* App development row */}
        <div className="mt-20 bg-cream p-10 md:p-[64px] md:py-[72px] grid grid-cols-1 md:grid-cols-[1fr_1.4fr] gap-10 md:gap-[72px] items-center border-t-2 border-accent reveal">
          <div>
            <div className="font-serif text-[30px] md:text-[34px] font-light text-ink mb-4 leading-[1.15]">
              Need something more?
            </div>
            <p className="text-[18px] font-light text-charcoal leading-[1.75]">
              We also build web apps and mobile apps. Tell us your idea and we'll quote it as its own project.
            </p>
          </div>
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-8">
            <div className="flex flex-wrap gap-2.5">
              {appTags.map((tag) => (
                <span
                  key={tag}
                  className="text-[14px] font-medium tracking-[0.14em] uppercase text-charcoal bg-warm-white border border-sand px-5 py-3"
                >
                  {tag}
                </span>
              ))}
            </div>
            <Link
              to="/contact"
              className="font-sans text-[14px] font-medium tracking-[0.22em] uppercase text-warm-white bg-ink px-10 py-5 no-underline inline-block self-start xl:self-auto whitespace-nowrap hover:bg-accent hover:-translate-y-0.5 transition-all duration-300"
            >
              Request a quote
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
