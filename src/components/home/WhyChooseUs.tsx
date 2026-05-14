import { Award, Users, Shield, ArrowRight } from 'lucide-react';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import Link from 'next/link';

export function WhyChooseUs() {
  const features = [
    {
      icon: Award,
      title: "Expert Local Guides",
      description: "Certified professionals with deep cultural knowledge",
      stat: "15+",
      statLabel: "Years Experience"
    },
    {
      icon: Users,
      title: "Personalized Journeys",
      description: "Custom itineraries tailored to your preferences",
      stat: "10K+",
      statLabel: "Happy Travelers"
    },
    {
      icon: Shield,
      title: "Safe & Licensed",
      description: "Fully insured with 24/7 support throughout",
      stat: "100%",
      statLabel: "Safety Record"
    }
  ];

  return (
    <section className="relative py-28 px-8 bg-white">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-20">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-4 font-bold">Our Promise</p>
          <h2 className="text-primary leading-tight mb-6 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 4rem)' }}>
            Why Travel Ready Tours
          </h2>
          <p className="text-foreground max-w-2xl mx-auto">
            Experience Sri Lanka with a team that combines local expertise, personalized service, and unwavering commitment to your safety.
          </p>
        </div>

        {/* Feature Grid with Image */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 mb-16">
          {/* Left: Image */}
          <div className="col-span-1 md:col-span-1 lg:col-span-5 text-left">
            <div
              className="relative h-full rounded-2xl overflow-hidden"
              style={{
                minHeight: '500px',
                boxShadow: '0 20px 40px rgba(10, 25, 47, 0.15)'
              }}
            >
              <ImageWithFallback
                src="https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=600&h=800&fit=crop"
                alt="Sri Lanka travel"
                className="w-full h-full object-cover"
              />
              {/* Overlay badge */}
              <div className="absolute bottom-8 left-8 right-8 bg-white/95 backdrop-blur-sm p-6 rounded-xl">
                <div className="flex items-center gap-3 mb-2">
                  <Shield className="w-6 h-6 text-primary" />
                  <p className="text-primary font-bold">Certified by Sri Lanka Tourism Board</p>
                </div>
                <p className="text-sm text-foreground">Licensed & Insured Tour Operator</p>
              </div>
            </div>
          </div>

          {/* Right: Features */}
          <div className="col-span-1 md:col-span-1 lg:col-span-7 space-y-6 text-left">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-white border-2 border-primary/10 rounded-2xl p-8 hover:border-primary/30 hover:shadow-lg transition-all group"
              >
                <div className="flex flex-col sm:flex-row items-start gap-6">
                  {/* Icon & Stat */}
                  <div className="flex-shrink-0">
                    <div className="w-20 h-20 rounded-xl bg-primary flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <feature.icon className="w-10 h-10 text-white" strokeWidth={1.5} />
                    </div>
                    <div className="text-center">
                      <p className="text-2xl text-primary font-bold">{feature.stat}</p>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide font-bold">{feature.statLabel}</p>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1">
                    <h3 className="text-primary text-2xl mb-3 font-bold">{feature.title}</h3>
                    <p className="text-foreground leading-relaxed mb-4">{feature.description}</p>
                    <Link href="/packages" className="text-primary text-sm font-bold flex items-center gap-2 hover:gap-3 transition-all">
                      Learn More
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="text-center">
          <div className="inline-flex flex-col sm:flex-row items-center gap-8 bg-primary/5 px-12 py-6 rounded-3xl sm:rounded-full">
            <p className="text-primary font-bold">Ready to start your adventure?</p>
            <Link href="/trip-plan" className="bg-primary text-white px-8 py-3 rounded-full hover:bg-primary/90 transition-colors font-bold">
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
