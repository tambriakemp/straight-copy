const cards = [
  {
    num: "01",
    title: "Maintain",
    desc: "If a form stops sending or a platform changes its rules, fixing it is our job. You keep running your business.",
  },
  {
    num: "02",
    title: "Improve",
    desc: "Tell us what changed this month, like a new offer or a new service. We update your site, your AI assistant, and your content prompts to match.",
  },
  {
    num: "03",
    title: "Advise",
    desc: "You get a monthly briefing with one AI development that matters in your industry and one thing we recommend you do about it.",
  },
];

const MonthlyValueSection = () => {
  return (
    <section className="py-[120px] md:py-[160px] bg-ink relative overflow-hidden">
      {/* MONTHLY watermark */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-serif font-light text-warm-white/[0.02] whitespace-nowrap pointer-events-none select-none leading-none"
        style={{ fontSize: "clamp(142px, 22vw, 282px)" }}
      >
        MONTHLY
      </div>

      <div className="max-w-[1400px] mx-auto px-7 md:px-16 relative">
        {/* Centered section header */}
        <div className="max-w-[960px] mx-auto text-center mb-20 md:mb-24 reveal">
          <p className="inline-flex items-center justify-center gap-3.5 text-[13px] font-medium tracking-[0.35em] uppercase text-accent mb-8 before:content-[''] before:w-9 before:h-px before:bg-accent after:content-[''] after:w-9 after:h-px after:bg-accent">
            Every Month
          </p>
          <h2
            className="font-serif font-light leading-[1.05] text-warm-white mb-8"
            style={{ fontSize: "clamp(50px, 5.2vw, 82px)", letterSpacing: "-0.01em" }}
          >
            What your CAIO does <em className="italic text-stone">after setup.</em>
          </h2>
          <p className="text-[21px] font-light leading-[1.75] text-stone max-w-[680px] mx-auto">
            Your business will change after we build this, and AI will too. Your monthly fee keeps the whole system current with both.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[2px] bg-warm-white/[0.05]">
          {cards.map((c, i) => (
            <div
              key={c.num}
              className={`group bg-ink p-12 md:p-[48px] md:py-[64px] relative transition-colors duration-400 hover:bg-accent/[0.12] reveal ${
                i > 0 ? `reveal-delay-${i}` : ""
              }`}
            >
              <div className="font-serif text-[74px] font-light text-warm-white/[0.12] leading-none mb-8 transition-colors duration-400 group-hover:text-accent">
                {c.num}
              </div>
              <h3 className="font-serif text-[30px] md:text-[34px] font-light text-warm-white mb-6 leading-[1.1]">
                {c.title}
              </h3>
              <p className="text-[18px] font-light leading-[1.75] text-stone">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default MonthlyValueSection;
