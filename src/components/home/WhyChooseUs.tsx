import { Award, Users, Shield, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export function WhyChooseUs() {
  const features = [
    {
      icon: Award,
      title: "Expert Local Guides",
      description: "Certified professionals with deep cultural knowledge guiding your every step.",
      stat: "15+",
      statLabel: "Years Experience"
    },
    {
      icon: Users,
      title: "Personalized Journeys",
      description: "Custom itineraries tailored perfectly to your unique travel preferences.",
      stat: "10K+",
      statLabel: "Happy Travelers"
    },
    {
      icon: Shield,
      title: "Safe & Licensed",
      description: "Fully insured with 24/7 dedicated support throughout your entire trip.",
      stat: "100%",
      statLabel: "Safety Record"
    }
  ];

  return (
    <section className="relative py-32 px-8 bg-transparent">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-20">
          <p className="text-xs uppercase tracking-[0.2em] text-primary/60 mb-4 font-bold">Our Promise</p>
          <h2 className="text-primary leading-tight mb-6 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Why Travel Ready Tours
          </h2>
        </div>

        {/* Minimal Feature Grid without Images */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-20 mb-20">
          {features.map((feature, index) => (
            <div
              key={index}
              className="text-center group"
            >
              <div className="w-20 h-20 mx-auto rounded-3xl bg-white shadow-xl flex items-center justify-center mb-8 border border-primary/5 group-hover:-translate-y-2 transition-transform duration-300">
                <feature.icon className="w-10 h-10 text-primary" strokeWidth={1.5} />
              </div>

              <h3 className="text-primary text-2xl mb-4 font-bold">{feature.title}</h3>
              <p className="text-foreground/80 leading-relaxed mb-8 px-2">{feature.description}</p>

              <div className="pt-8 border-t border-primary/10 mx-12">
                <p className="text-4xl text-primary font-black mb-2">{feature.stat}</p>
                <p className="text-xs text-primary/60 uppercase tracking-[0.15em] font-bold">{feature.statLabel}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="text-center">
          <Link href="/trip-plan" className="inline-flex items-center gap-3 bg-white text-primary px-10 py-4 rounded-full hover:bg-primary hover:text-white transition-colors font-bold shadow-lg hover:shadow-xl group border border-primary/10">
            Start Your Adventure
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>
    </section>
  );
}
