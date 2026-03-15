'use client'

import { use } from 'react'
import { useRouter } from 'next/navigation'
import { usePackages } from '../../../context/PackageContext'
import { ImageWithFallback } from '../../../components/figma/ImageWithFallback'
import { MapPin, Calendar, Users, ArrowRight, Plus, Check } from 'lucide-react'

export default function PackageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const { id } = use(params)
  const { packages, addOns, getPackageAddOns } = usePackages()
  const pkg = packages.find(p => p.id === id)

  if (!pkg) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Package not found</h1>
          <button
            onClick={() => router.push('/packages')}
            className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-lg"
          >
            Back to Packages
          </button>
        </div>
      </div>
    )
  }

  const packageAddOns = getPackageAddOns(pkg)

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative h-96 overflow-hidden">
        <ImageWithFallback
          src={pkg.image}
          alt={pkg.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-8 left-0 right-0">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 text-white">
            <h1 style={{ fontSize: "2.5rem", fontWeight: 600 }}>{pkg.name}</h1>
            <p style={{ fontSize: "1.125rem" }} className="mt-2 opacity-90">
              {pkg.description}
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Overview */}
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 style={{ fontSize: "1.5rem", fontWeight: 600 }} className="mb-4">Overview</h2>
              <div className="grid sm:grid-cols-3 gap-4 mb-6">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary" />
                  <span>{pkg.duration} days</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary" />
                  <span>{pkg.route.split('→').length} destinations</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  <span>Any group size</span>
                </div>
              </div>
              <div className="mb-6">
                <h3 style={{ fontSize: "1.125rem", fontWeight: 500 }} className="mb-2">Route</h3>
                <p className="text-muted-foreground">{pkg.route}</p>
              </div>
              <div>
                <h3 style={{ fontSize: "1.125rem", fontWeight: 500 }} className="mb-3">What's included</h3>
                <div className="grid sm:grid-cols-2 gap-2">
                  {pkg.includes.map((item) => (
                    <div key={item} className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-primary" />
                      <span style={{ fontSize: "0.875rem" }}>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Itinerary */}
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 style={{ fontSize: "1.5rem", fontWeight: 600 }} className="mb-4">Day-by-day itinerary</h2>
              <div className="space-y-4">
                {pkg.itinerary.map((day) => (
                  <div key={day.day} className="flex gap-4 p-4 bg-secondary/50 rounded-xl">
                    <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0" style={{ fontSize: "0.875rem", fontWeight: 500 }}>
                      {day.day}
                    </div>
                    <div className="flex-1">
                      <h3 style={{ fontSize: "1rem", fontWeight: 500 }}>{day.title}</h3>
                      <p className="text-muted-foreground mt-1" style={{ fontSize: "0.875rem" }}>
                        {day.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Add-ons */}
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 style={{ fontSize: "1.5rem", fontWeight: 600 }} className="mb-4">Available add-ons</h2>
              <div className="grid gap-4">
                {packageAddOns.map((addon) => (
                  <div key={addon.id} className="flex items-center justify-between p-4 border border-border rounded-xl">
                    <div className="flex-1">
                      <h3 style={{ fontSize: "1rem", fontWeight: 500 }}>{addon.name}</h3>
                      <p className="text-muted-foreground mt-1" style={{ fontSize: "0.875rem" }}>
                        {addon.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span style={{ fontSize: "1.125rem", fontWeight: 600 }}>${addon.price}</span>
                      <button className="flex items-center gap-1 px-3 py-1.5 border border-border rounded-lg hover:bg-muted">
                        <Plus className="w-4 h-4" />
                        Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Pricing Card */}
            <div className="bg-white rounded-2xl border border-border p-6 sticky top-8">
              <div className="text-center mb-6">
                <span className="text-muted-foreground" style={{ fontSize: "0.875rem" }}>From</span>
                <p style={{ fontSize: "2rem", fontWeight: 700 }} className="text-primary">
                  ${pkg.basePrice}
                  <span style={{ fontSize: "0.875rem", fontWeight: 400 }} className="text-muted-foreground"> / person</span>
                </p>
              </div>

              <button
                onClick={() => router.push('/checkout')}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
                style={{ fontWeight: 500 }}
              >
                Book this package <ArrowRight className="w-4 h-4" />
              </button>

              <div className="mt-6 pt-6 border-t border-border">
                <h3 style={{ fontSize: "1rem", fontWeight: 500 }} className="mb-3">Need help?</h3>
                <p className="text-muted-foreground mb-4" style={{ fontSize: "0.875rem" }}>
                  Our travel experts are here to help you customize this package.
                </p>
                <button className="w-full py-2.5 border border-border rounded-xl hover:bg-muted">
                  Contact us
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
