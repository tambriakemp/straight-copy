import { COMMUNITY_URL } from "@/lib/community";

const CommunityStrip = () => {
  return (
    <section className="bg-cream px-7 md:px-16 py-16 md:py-20 border-t border-mist-custom">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-9 lg:gap-16 reveal">
        <div>
          <h2 className="font-serif text-[34px] md:text-[42px] font-light text-ink leading-[1.1] mb-4">
            Not ready to <em className="italic text-accent">hire a CAIO?</em>
          </h2>
          <p className="text-[18px] font-light text-charcoal leading-[1.75] max-w-[640px]">
            Learn to do the work yourself in Run Your Business With AI, our community on Skool. Membership is $47 a month.
          </p>
        </div>
        <a
          href={COMMUNITY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-sans text-[14px] font-medium tracking-[0.22em] uppercase text-ink border border-ink px-10 py-5 no-underline inline-block self-start lg:self-auto text-center hover:bg-ink hover:text-warm-white hover:-translate-y-0.5 transition-all duration-300"
        >
          Join the community
        </a>
      </div>
    </section>
  );
};

export default CommunityStrip;
