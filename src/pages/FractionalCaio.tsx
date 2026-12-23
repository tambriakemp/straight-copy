import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { COMMUNITY_URL } from "@/lib/community";
import Footer from "@/components/Footer";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useCustomCursor } from "@/hooks/useCustomCursor";

const roleDuties = [
  { num: "01", title: "Picks what's worth doing", desc: "You probably have ten ideas for using AI. Your CAIO ranks them by what they'll save or earn you, starts with the best one, and tells you which ones to drop." },
  { num: "02", title: "Chooses the tools", desc: "Your CAIO looks at what you already pay for, cuts what overlaps, and picks tools that work together." },
  { num: "03", title: "Sets the rules", desc: "You and anyone who works with you should know which AI tools are approved, what customer information stays out of them, and who checks the work before it goes out." },
  { num: "04", title: "Gets it built and used", desc: "A tool nobody opens is a wasted bill. Your CAIO gets the system running and shows you, and your team if you have one, how to use it." },
  { num: "05", title: "Checks the results", desc: "Each project gets a number to hit before it starts, like hours saved or leads answered. If it misses, your CAIO fixes it or shuts it down." },
];

const signs = [
  "Your team uses AI tools you didn't pick, and nobody knows what information is going into them",
  "You've tried a few AI projects and none of them stuck",
  "Several subscriptions on your card do the same job",
  "Customers have started asking how you use AI with their information",
  "AI could help in sales, marketing, and operations, but no one person owns it",
  "You run the business by yourself, and every job still lands on you",
];

const audiences = [
  { title: "Solo founders", desc: "Maybe you like running your business by yourself and don't want to manage a full team. You still need one solid hire you can count on. Your CAIO sets up the systems that answer your leads, publish your content, and keep your follow-ups going, then stays on to run them with you." },
  { title: "Companies with a team", desc: "Your people are already busy, and AI keeps getting pushed to next quarter. Your CAIO takes ownership of it, builds what your team needs, and shows everyone how to use it." },
];

const comparisonOptions = ["Full-time CAIO", "AI consultant", "Cre8 Visions as your CAIO"];

const comparisonRows = [
  { label: "What you pay", values: ["A six-figure salary plus benefits", "A fee for each project", "Setup, then a monthly fee"] },
  { label: "What you get", values: ["An executive on your payroll", "A plan or a single build", "A plan, the full build, and someone to run it"] },
  { label: "Who maintains it", values: ["Your CAIO and the team they hire", "Usually you, once the project ends", "We do, every month"] },
  { label: "Best for", values: ["Companies where AI is the product", "One clearly defined project", "Solo founders and teams that need AI in several areas"] },
];

const offers = [
  {
    label: "Paid once",
    name: "The Setup",
    price: "Starts at $5,000",
    featured: false,
    items: [
      { title: "Your website.", desc: "We design and build a site that explains what you do and gives people a clear way to contact or pay you." },
      { title: "Your marketing platforms.", desc: "We set up your email, customer list, and social scheduling, then connect them so they share the same information." },
      { title: "Your AI automations.", desc: "New leads get a personal reply in your brand voice and a follow-up sequence. Your rough ideas and voice memos become scheduled social posts." },
      { title: "Your processes.", desc: "We write down your voice, your offers, and the steps you repeat every week, so your AI assistant and your next hire can both follow them." },
      { title: "The extras you need.", desc: "Setup can also include a website chatbot, automatic DM replies, appointment booking, invoice reminders, testimonial requests, or a newsletter automation." },
    ],
  },
  {
    label: "Month to month",
    name: "Your CAIO",
    price: "Starts at $3,000 a month",
    featured: true,
    items: [
      { title: "We maintain it.", desc: "We watch your website, platforms, and automations, and we fix what breaks." },
      { title: "We keep it current.", desc: "New offers, prices, and FAQs go into your site and your AI assistant. Your content prompts get refreshed too." },
      { title: "We plan what's next.", desc: "Your monthly briefing covers one AI development in your industry and what we recommend you do about it." },
    ],
  },
];

const ownershipPoints = [
  { num: "01", title: "Built on your tools", desc: "We work inside whatever you already use — or help you set up the right tools at no extra cost. No proprietary platform required." },
  { num: "02", title: "You keep everything if you leave", desc: "The automations stay running. The AI assistant stays live. The brand voice doc is yours. You own it all." },
  { num: "03", title: "Fully documented", desc: "Every system we build comes with documentation so you understand how it works — and so does anyone else who ever works with you." },
  { num: "04", title: "No lock-in contracts", desc: "Month to month. No annual commitment required. Clients stay because the value compounds — not because they're contractually obligated." },
];

const FractionalCaio = () => {
  useScrollReveal();
  const { cursorRef, ringRef } = useCustomCursor();

  return (
    <>
      <div ref={cursorRef} className="custom-cursor hidden md:block" />
      <div ref={ringRef} className="custom-cursor-ring hidden md:block" />
      <div className="md:cursor-none bg-warm-white">
        <Navbar variant="dark" />

        {/* HERO */}
        <section className="relative overflow-hidden bg-ink min-h-[72vh] grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-end px-7 md:px-[52px] pt-[180px] pb-[100px] before:content-[''] before:absolute before:top-0 before:left-0 before:right-0 before:h-[2px] before:bg-gradient-to-r before:from-accent before:to-transparent">
          <div className="absolute -bottom-[60px] -right-5 font-serif font-light text-warm-white/[0.03] pointer-events-none leading-none whitespace-nowrap text-[162px] md:text-[262px]">
            CAIO
          </div>
          <div>
            <p className="text-[12px] tracking-[0.4em] uppercase text-accent mb-6 animate-fade-up">Fractional Chief AI Officer</p>
            <h1 className="font-serif font-light leading-[0.95] text-warm-white animate-fade-up animate-fade-up-delay-1" style={{ fontSize: "clamp(48px, 6vw, 90px)" }}>
              Your business needs someone <em className="italic text-stone">in charge of AI.</em>
            </h1>
          </div>
          <div className="animate-fade-up animate-fade-up-delay-2 relative">
            <p className="text-[17px] font-light leading-[1.9] text-taupe mb-10">
              A fractional Chief AI Officer, or CAIO, is a senior AI leader who works with your company part time for a monthly fee. They decide where AI belongs in your business, get it built, and stay responsible for how well it works. Cre8 Visions fills that role for you.
            </p>
            <div className="flex flex-wrap gap-4 items-center">
              <Link
                to="/contact"
                className="font-sans text-[13px] tracking-[0.2em] uppercase text-warm-white bg-accent border border-accent px-10 py-4 no-underline inline-block hover:bg-accent/90 hover:-translate-y-0.5 transition-all duration-300"
              >
                Hire your CAIO
              </Link>
              <Link
                to="/how-it-works"
                className="font-sans text-[13px] tracking-[0.2em] uppercase text-warm-white border border-warm-white/30 px-10 py-4 no-underline inline-block hover:border-warm-white hover:-translate-y-0.5 transition-all duration-300"
              >
                See how it works
              </Link>
            </div>
          </div>
        </section>

        {/* THE ROLE */}
        <section className="bg-cream px-7 md:px-[52px] py-[100px] md:py-[140px]">
          <div className="mb-16 md:mb-20 reveal">
            <p className="text-[12px] tracking-[0.35em] uppercase text-accent mb-4">The Role</p>
            <h2 className="font-serif font-light text-ink leading-[0.95]" style={{ fontSize: "clamp(42px, 5vw, 74px)" }}>
              What does a CAIO<br /><em className="italic">do all month?</em>
            </h2>
          </div>
          <div className="flex flex-col gap-[2px]">
            {roleDuties.map((d) => (
              <div
                key={d.num}
                className="grid grid-cols-1 md:grid-cols-[80px_1fr_1fr] p-9 md:p-[44px_48px] bg-warm-white border-t border-mist-custom transition-colors duration-300 hover:bg-ink group reveal"
              >
                <div className="font-serif text-[15px] tracking-[0.15em] text-taupe pt-1.5 mb-4 md:mb-0">{d.num}</div>
                <h3 className="font-serif text-[30px] md:text-[36px] font-light text-ink leading-[1.1] transition-colors duration-300 group-hover:text-warm-white">
                  {d.title}
                </h3>
                <p className="md:pl-[60px] mt-5 md:mt-0 text-[17px] font-light leading-[1.9] text-charcoal transition-colors duration-300 group-hover:text-stone">{d.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SIGNS + WHO IT'S FOR */}
        <section className="bg-warm-white px-7 md:px-[52px] py-[100px] md:py-[140px]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-start">
            <div className="reveal">
              <p className="text-[12px] tracking-[0.35em] uppercase text-accent mb-4">Is This You?</p>
              <h2 className="font-serif font-light text-ink leading-[0.95]" style={{ fontSize: "clamp(42px, 5vw, 74px)" }}>
                Signs it's time<br /><em className="italic">for a CAIO</em>
              </h2>
            </div>
            <div className="reveal reveal-delay-1">
              <ul className="list-none">
                {signs.map((s) => (
                  <li key={s} className="text-[17px] font-light leading-[1.7] text-charcoal py-4 border-t border-mist-custom flex gap-3.5">
                    <span className="text-accent text-[14px] flex-shrink-0 mt-1">→</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[16px] font-light italic leading-[1.8] text-charcoal pt-6 border-t border-mist-custom">
                If you only need one small thing built, you may not need a CAIO yet. Tell us what it is and we'll point you in the right direction.
              </p>
            </div>
          </div>

          <h2 className="font-serif font-light text-ink leading-[1] mt-[90px] md:mt-[120px] mb-12 reveal" style={{ fontSize: "clamp(36px, 4vw, 58px)" }}>
            Who we <em className="italic">work with</em>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[2px]">
            {audiences.map((a, i) => (
              <div key={a.title} className={`bg-cream p-10 md:p-[52px_48px] border-t-2 border-t-accent reveal ${i === 1 ? "reveal-delay-1" : ""}`}>
                <h3 className="font-serif text-[34px] font-light text-ink mb-5 leading-[1.1]">{a.title}</h3>
                <p className="text-[17px] font-light leading-[1.9] text-charcoal">{a.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* COMPARISON */}
        <section className="bg-ink px-7 md:px-[52px] py-[100px] md:py-[140px]">
          <div className="mb-16 md:mb-20 reveal">
            <p className="text-[12px] tracking-[0.35em] uppercase text-accent mb-4">Your Options</p>
            <h2 className="font-serif font-light text-warm-white leading-[0.95]" style={{ fontSize: "clamp(42px, 5vw, 74px)" }}>
              Three ways to<br /><em className="italic text-stone">get AI help</em>
            </h2>
          </div>

          {/* Desktop: one table */}
          <table className="hidden md:table w-full table-fixed border-collapse text-left reveal">
            <thead>
              <tr>
                <td className="w-[18%]" />
                {comparisonOptions.map((o, i) => (
                  <th key={o} scope="col" className={`font-serif text-[26px] font-light leading-[1.15] align-bottom p-7 ${i === 2 ? "bg-accent/[0.14] text-warm-white border-t-2 border-t-accent" : "text-stone"}`}>
                    {o}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((r) => (
                <tr key={r.label} className="border-t border-warm-white/[0.1]">
                  <th scope="row" className="text-[12px] font-normal tracking-[0.2em] uppercase text-accent align-top py-7 pr-5 leading-[1.6]">{r.label}</th>
                  {r.values.map((v, i) => (
                    <td key={comparisonOptions[i]} className={`text-[17px] font-light leading-[1.7] align-top p-7 ${i === 2 ? "bg-accent/[0.14] text-warm-white" : "text-stone"}`}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Phone: one card per option */}
          <div className="md:hidden flex flex-col gap-4">
            {comparisonOptions.map((o, i) => (
              <div key={o} className={`p-7 border reveal ${i === 2 ? "bg-accent/[0.14] border-accent" : "border-warm-white/[0.1]"}`}>
                <h3 className="font-serif text-[27px] font-light text-warm-white mb-5 leading-[1.15]">{o}</h3>
                <dl>
                  {comparisonRows.map((r) => (
                    <div key={r.label} className="py-3.5 border-t border-warm-white/[0.1]">
                      <dt className="text-[12px] tracking-[0.2em] uppercase text-accent mb-1.5">{r.label}</dt>
                      <dd className="text-[16px] font-light leading-[1.6] text-stone">{r.values[i]}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        {/* THE OFFER */}
        <section id="pricing" className="bg-cream px-7 md:px-[52px] py-[100px] md:py-[140px]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-end mb-16 md:mb-20">
            <div className="reveal">
              <p className="text-[12px] tracking-[0.35em] uppercase text-accent mb-4">One Service</p>
              <h2 className="font-serif font-light text-ink leading-[0.95]" style={{ fontSize: "clamp(42px, 5vw, 74px)" }}>
                One service.<br />Built right.<br /><em className="italic">Running forever.</em>
              </h2>
            </div>
            <p className="text-[17px] font-light text-charcoal leading-[1.9] reveal self-end">
              Many fractional CAIOs advise you and leave the building to someone else. We do both. Setup gets everything built, and the monthly fee keeps us responsible for it.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-[2px] mb-[2px]">
            {offers.map((o, i) => (
              <div
                key={o.name}
                className={`p-9 md:p-[56px_48px] border-t-2 reveal ${i === 1 ? "reveal-delay-1" : ""} ${o.featured ? "bg-ink border-t-accent" : "bg-warm-white border-t-mist-custom"}`}
              >
                <div className="text-[12px] tracking-[0.3em] uppercase mb-6 text-accent">{o.label}</div>
                <h3 className={`font-serif text-[42px] font-light mb-1 leading-[1.1] ${o.featured ? "text-warm-white" : "text-ink"}`}>{o.name}</h3>
                <div className={`font-serif text-[26px] font-light italic mb-9 ${o.featured ? "text-stone" : "text-charcoal"}`}>{o.price}</div>
                <ul className="list-none">
                  {o.items.map((item) => (
                    <li
                      key={item.title}
                      className={`text-[16px] font-light leading-[1.75] py-4 border-t flex gap-3 ${o.featured ? "text-stone border-t-warm-white/[0.08]" : "text-charcoal border-t-mist-custom"}`}
                    >
                      <span className="text-accent text-[13px] flex-shrink-0 mt-1">→</span>
                      <span>
                        <strong className={`font-medium ${o.featured ? "text-warm-white" : "text-ink"}`}>{item.title}</strong> {item.desc}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="bg-charcoal p-9 md:p-[40px_48px] flex flex-col md:flex-row justify-between items-start md:items-center gap-8 md:gap-[60px] reveal">
            <p className="text-[16px] font-light text-stone leading-[1.8] max-w-[680px]">
              Your final quote depends on what you already have and what needs building. We confirm your price, your timeline, and any extras during the discovery conversation, before work starts.
            </p>
            <Link
              to="/contact"
              className="font-sans text-[13px] tracking-[0.2em] uppercase text-warm-white bg-accent px-10 py-4 no-underline whitespace-nowrap flex-shrink-0 hover:bg-accent/90 hover:-translate-y-0.5 transition-all duration-300"
            >
              Hire your CAIO
            </Link>
          </div>
        </section>

        {/* COMMUNITY */}
        <section className="bg-ink px-7 md:px-[52px] py-[100px] md:py-[120px] grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-center">
          <div className="reveal">
            <p className="text-[12px] tracking-[0.35em] uppercase text-accent mb-4">Not Ready to Hire?</p>
            <h2 className="font-serif font-light text-warm-white leading-[0.95]" style={{ fontSize: "clamp(42px, 5vw, 74px)" }}>
              Learn to be<br /><em className="italic text-stone">your own CAIO.</em>
            </h2>
          </div>
          <div className="reveal reveal-delay-1">
            <p className="text-[17px] font-light text-stone leading-[1.9] mb-9">
              Run Your Business With AI is our community on Skool for owners who want to do this work themselves. You'll set up AI that knows your business, then add one AI employee at a time to take work off your plate. Membership is $47 a month, and if you decide to hand it off later, you can still hire us.
            </p>
            <a
              href={COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-sans text-[13px] tracking-[0.2em] uppercase text-warm-white border border-warm-white/30 px-10 py-4 no-underline inline-block hover:border-warm-white hover:-translate-y-0.5 transition-all duration-300"
            >
              Join the community
            </a>
          </div>
        </section>

        {/* APP DEVELOPMENT */}
        <section className="bg-warm-white px-7 md:px-[52px] py-[100px] md:py-[140px] grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-center">
          <h2 className="font-serif font-light text-ink leading-[0.95] reveal" style={{ fontSize: "clamp(42px, 5vw, 74px)" }}>
            Need something<br /><em className="italic">more?</em>
          </h2>
          <div className="reveal reveal-delay-1">
            <p className="text-[17px] font-light text-charcoal leading-[1.9] mb-9">
              We also build web apps and mobile apps. Each one is quoted as its own project, separate from your setup and monthly fee. Tell us what you want it to do and who will use it, and we'll take it from there.
            </p>
            <Link
              to="/contact"
              className="font-sans text-[13px] tracking-[0.2em] uppercase text-warm-white bg-ink px-10 py-4 no-underline inline-block hover:bg-accent hover:-translate-y-0.5 transition-all duration-300"
            >
              Request a quote
            </Link>
          </div>
        </section>

        {/* OWNERSHIP */}
        <section className="bg-ink px-7 md:px-[52px] py-[140px] grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-[120px] items-center">
          <div className="reveal">
            <p className="text-[12px] tracking-[0.35em] uppercase text-accent mb-6">Built on Your Accounts</p>
            <h2 className="font-serif font-light text-warm-white leading-[1.05] mb-8" style={{ fontSize: "clamp(42px, 5vw, 66px)" }}>
              You own<br />everything<br /><em className="italic text-stone">we build.</em>
            </h2>
            <p className="text-[17px] font-light text-taupe leading-[1.9] mb-5">
              Every automation, every workflow, every AI configuration is built on your own accounts — not ours. You're not renting access to something we control. You own the system from day one.
            </p>
            <p className="text-[17px] font-light text-taupe leading-[1.9]">
              We're not creating dependency on our platform. We're building expertise that compounds inside your business. The more months you work with us, the more your system knows about you — and the more irreplaceable that intelligence becomes.
            </p>
          </div>
          <div className="reveal reveal-delay-1">
            <div className="flex flex-col gap-[2px]">
              {ownershipPoints.map((p) => (
                <div
                  key={p.num}
                  className="bg-warm-white/[0.03] border border-warm-white/[0.06] p-8 md:p-[32px_36px] flex gap-5 items-start transition-colors duration-300 hover:bg-accent/10"
                >
                  <div className="font-serif text-[30px] font-light italic text-accent flex-shrink-0 leading-none">{p.num}</div>
                  <div>
                    <div className="text-[16px] font-medium text-warm-white mb-1.5 tracking-[0.02em]">{p.title}</div>
                    <p className="text-[15px] font-light text-taupe leading-[1.7]">{p.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="relative overflow-hidden bg-cream px-7 md:px-[52px] py-[140px] text-center">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-serif font-light text-ink/[0.03] pointer-events-none whitespace-nowrap text-[142px] md:text-[262px] leading-none">
            START
          </div>
          <p className="text-[12px] tracking-[0.35em] uppercase text-accent mb-7 relative reveal">One Service. One Decision.</p>
          <h2 className="font-serif font-light text-ink leading-[0.95] mb-[52px] relative reveal" style={{ fontSize: "clamp(46px, 5.5vw, 82px)" }}>
            Ready to stop doing<br />manually what a machine<br /><em className="italic">can do for you?</em>
          </h2>
          <div className="flex flex-col md:flex-row justify-center gap-7 items-center relative reveal">
            <Link
              to="/contact"
              className="font-sans text-[13px] tracking-[0.2em] uppercase text-warm-white bg-ink px-10 py-4 no-underline inline-block hover:bg-accent hover:-translate-y-0.5 transition-all duration-300"
            >
              Start the Architecture
            </Link>
            <Link
              to="/how-it-works"
              className="font-sans text-[13px] tracking-[0.2em] uppercase text-charcoal no-underline flex items-center gap-2.5 hover:gap-4 hover:text-accent transition-all duration-300 after:content-['→']"
            >
              See how it works
            </Link>
          </div>
        </section>

        <Footer />
      </div>
    </>
  );
};

export default FractionalCaio;
