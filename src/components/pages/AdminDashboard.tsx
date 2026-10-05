"use client";

import { useState } from "react";
import Link from "next/link";
import { usePackages, type TravelPackage, type AddOn } from "@/context/PackageContext";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  LayoutDashboard, Package, Puzzle, Settings, LogOut, Compass,
  Plus, Trash2, Edit3, Eye, EyeOff, ChevronRight, Search,
  X, Check, Calendar, DollarSign, MapPin,
} from "lucide-react";

type AdminTab = "overview" | "packages" | "addons" | "settings";

function PackageModal({
  pkg,
  onClose,
  onSave,
}: {
  pkg?: TravelPackage;
  onClose: () => void;
  onSave: (data: Omit<TravelPackage, "id">) => void;
}) {
  const [name, setName] = useState(pkg?.name || "");
  const [description, setDescription] = useState(pkg?.description || "");
  const [duration, setDuration] = useState(pkg?.duration || 5);
  const [route, setRoute] = useState(pkg?.route || "");
  const [basePrice, setBasePrice] = useState(pkg?.basePrice || 500);
  const [image, setImage] = useState(pkg?.image || "");
  const [category, setCategory] = useState<TravelPackage["category"]>(pkg?.category || "cultural");
  const [includesText, setIncludesText] = useState(pkg?.includes.join("\n") || "");

  const handleSubmit = () => {
    if (!name || !route || !basePrice) return;
    onSave({
      name, description, duration, route, basePrice,
      image: image || "https://images.unsplash.com/photo-1731210521648-ef2dba3f86ee?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=1080",
      category,
      includes: includesText.split("\n").filter(Boolean),
      itinerary: pkg?.itinerary || Array.from({ length: duration }, (_, i) => ({
        day: i + 1, title: `Day ${i + 1}`, description: "Details to be added.",
      })),
      addOns: pkg?.addOns || [],
      isActive: pkg?.isActive ?? true,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>{pkg ? "Edit Package" : "Add New Package"}</h2>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Package name *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cultural Heritage Explorer" className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
          </div>
          <div>
            <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary resize-none" style={{ fontSize: "0.875rem" }} />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Category *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as TravelPackage["category"])} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }}>
                <option value="cultural">Cultural</option>
                <option value="adventure">Adventure</option>
                <option value="beach">Beach</option>
                <option value="wellness">Wellness</option>
                <option value="wildlife">Wildlife</option>
                <option value="grand-tour">Grand Tour</option>
              </select>
            </div>
            <div>
              <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Duration (days) *</label>
              <input type="number" value={duration} onChange={(e) => setDuration(Number(e.target.value))} min={1} max={30} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
            </div>
            <div>
              <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Base price (USD) *</label>
              <input type="number" value={basePrice} onChange={(e) => setBasePrice(Number(e.target.value))} min={0} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
            </div>
          </div>
          <div>
            <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Route *</label>
            <input value={route} onChange={(e) => setRoute(e.target.value)} placeholder="e.g. Colombo → Kandy → Ella → Galle" className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
          </div>
          <div>
            <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Image URL</label>
            <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
          </div>
          <div>
            <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>What&apos;s included (one per line)</label>
            <textarea value={includesText} onChange={(e) => setIncludesText(e.target.value)} rows={4} placeholder={"Daily breakfast\nPrivate transport\nEntrance fees"} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary resize-none" style={{ fontSize: "0.875rem" }} />
          </div>
        </div>
        <div className="flex gap-3 mt-6 pt-4 border-t border-border">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted" style={{ fontSize: "0.875rem" }}>Cancel</button>
          <button onClick={handleSubmit} className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground" style={{ fontSize: "0.875rem" }}>{pkg ? "Save Changes" : "Create Package"}</button>
        </div>
      </div>
    </div>
  );
}

function AddOnModal({ onClose, onSave }: { onClose: () => void; onSave: (data: Omit<AddOn, "id">) => void; }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState(50);
  const [category, setCategory] = useState<AddOn["category"]>("comfort");

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Add New Add-On</h2>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block mb-1" style={{ fontSize: "0.8125rem" }}>Name *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
          </div>
          <div>
            <label className="block mb-1" style={{ fontSize: "0.8125rem" }}>Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary resize-none" style={{ fontSize: "0.875rem" }} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block mb-1" style={{ fontSize: "0.8125rem" }}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as AddOn["category"])} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }}>
                <option value="comfort">Comfort</option>
                <option value="adventure">Adventure</option>
                <option value="dining">Dining</option>
                <option value="transport">Transport</option>
                <option value="wellness">Wellness</option>
              </select>
            </div>
            <div>
              <label className="block mb-1" style={{ fontSize: "0.8125rem" }}>Price (USD)</label>
              <input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} min={0} className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
            </div>
          </div>
        </div>
        <div className="flex gap-3 mt-6 pt-4 border-t border-border">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted" style={{ fontSize: "0.875rem" }}>Cancel</button>
          <button onClick={() => { if (name) onSave({ name, description, price, category }); }} className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground" style={{ fontSize: "0.875rem" }}>Create Add-On</button>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const { packages, addOns, addPackage, updatePackage, removePackage, togglePackageActive, addAddOn, removeAddOn } = usePackages();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [editingPackage, setEditingPackage] = useState<TravelPackage | undefined>();
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sidebarItems = [
    { key: "overview" as AdminTab, label: "Overview", icon: LayoutDashboard },
    { key: "packages" as AdminTab, label: "Packages", icon: Package },
    { key: "addons" as AdminTab, label: "Add-Ons", icon: Puzzle },
    { key: "settings" as AdminTab, label: "Settings", icon: Settings },
  ];

  const stats = [
    { label: "Total Packages", value: packages.length, icon: Package, color: "bg-blue-50 text-blue-600" },
    { label: "Active Packages", value: packages.filter((p) => p.isActive).length, icon: Eye, color: "bg-green-50 text-green-600" },
    { label: "Total Add-Ons", value: addOns.length, icon: Puzzle, color: "bg-purple-50 text-purple-600" },
    { label: "Avg. Price", value: "$" + Math.round(packages.reduce((s, p) => s + p.basePrice, 0) / (packages.length || 1)), icon: DollarSign, color: "bg-amber-50 text-amber-600" },
  ];

  const filteredPackages = packages.filter(
    (p) => !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-border flex flex-col transition-transform ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="flex items-center gap-2 px-6 h-16 border-b border-border">
          <Compass className="w-6 h-6 text-primary" />
          <span className="text-primary" style={{ fontSize: "1.125rem", fontWeight: 600 }}>Travel Ready Tours</span>
        </div>
        <div className="px-3 pt-2 pb-1">
          <span className="px-3 text-muted-foreground" style={{ fontSize: "0.6875rem", fontWeight: 500, letterSpacing: "0.05em" }}>ADMIN PANEL</span>
        </div>
        <nav className="flex-1 px-3 space-y-0.5">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                onClick={() => { setActiveTab(item.key); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${activeTab === item.key ? "bg-secondary text-primary" : "text-foreground/60 hover:bg-muted"}`}
                style={{ fontSize: "0.875rem" }}
              >
                <Icon className="w-5 h-5" />{item.label}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-border space-y-1">
          <Link href="/" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-foreground/60 hover:bg-muted no-underline" style={{ fontSize: "0.875rem" }}>
            <ChevronRight className="w-5 h-5" /> View Site
          </Link>
          <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-destructive/70 hover:bg-destructive/5" style={{ fontSize: "0.875rem" }}>
            <LogOut className="w-5 h-5" /> Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main content */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-border h-16 flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-2 rounded-lg hover:bg-muted" onClick={() => setSidebarOpen(true)}>
              <LayoutDashboard className="w-5 h-5" />
            </button>
            <h1 style={{ fontSize: "1.125rem", fontWeight: 600 }}>
              {sidebarItems.find((s) => s.key === activeTab)?.label || "Dashboard"}
            </h1>
          </div>
          <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center" style={{ fontSize: "0.75rem", fontWeight: 600 }}>A</div>
        </header>

        <div className="p-4 sm:p-6 lg:p-8">
          {/* Overview Tab */}
          {activeTab === "overview" && (
            <div className="space-y-8">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.label} className="bg-white rounded-xl border border-border p-5">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{stat.label}</span>
                        <div className={`p-2 rounded-lg ${stat.color}`}><Icon className="w-4 h-4" /></div>
                      </div>
                      <p style={{ fontSize: "1.5rem", fontWeight: 600 }}>{stat.value}</p>
                    </div>
                  );
                })}
              </div>

              <div>
                <h3 className="mb-4" style={{ fontSize: "1rem", fontWeight: 500 }}>Quick Actions</h3>
                <div className="grid sm:grid-cols-3 gap-4">
                  <button onClick={() => { setActiveTab("packages"); setShowPackageModal(true); }} className="flex items-center gap-3 p-4 bg-white rounded-xl border border-border hover:shadow-md transition-shadow text-left">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary"><Plus className="w-5 h-5" /></div>
                    <div><p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Add Package</p><p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>Create a new travel package</p></div>
                  </button>
                  <button onClick={() => { setActiveTab("addons"); setShowAddOnModal(true); }} className="flex items-center gap-3 p-4 bg-white rounded-xl border border-border hover:shadow-md transition-shadow text-left">
                    <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600"><Puzzle className="w-5 h-5" /></div>
                    <div><p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Add Add-On</p><p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>Create a new add-on option</p></div>
                  </button>
                  <Link href="/packages" className="flex items-center gap-3 p-4 bg-white rounded-xl border border-border hover:shadow-md transition-shadow no-underline text-foreground">
                    <div className="p-2.5 rounded-xl bg-green-50 text-green-600"><Eye className="w-5 h-5" /></div>
                    <div><p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Preview Site</p><p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>See the public packages page</p></div>
                  </Link>
                </div>
              </div>

              <div>
                <h3 className="mb-4" style={{ fontSize: "1rem", fontWeight: 500 }}>Recent Packages</h3>
                {/* overflow-x-auto so the columns scroll on a phone instead
                    of forcing the page sideways; min-w keeps them readable. */}
                <div className="bg-white rounded-xl border border-border overflow-hidden">
                  <div className="overflow-x-auto">
                  <table className="w-full min-w-[32rem]">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left px-5 py-3 text-muted-foreground" style={{ fontSize: "0.75rem", fontWeight: 500 }}>Package</th>
                        <th className="text-left px-5 py-3 text-muted-foreground hidden sm:table-cell" style={{ fontSize: "0.75rem", fontWeight: 500 }}>Category</th>
                        <th className="text-left px-5 py-3 text-muted-foreground hidden md:table-cell" style={{ fontSize: "0.75rem", fontWeight: 500 }}>Duration</th>
                        <th className="text-left px-5 py-3 text-muted-foreground" style={{ fontSize: "0.75rem", fontWeight: 500 }}>Price</th>
                        <th className="text-left px-5 py-3 text-muted-foreground" style={{ fontSize: "0.75rem", fontWeight: 500 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {packages.slice(0, 5).map((pkg) => (
                        <tr key={pkg.id} className="border-b border-border last:border-0 hover:bg-muted/50">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-muted shrink-0">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={pkg.image} alt="" className="w-full h-full object-cover" />
                              </div>
                              <span className="truncate max-w-[200px]" style={{ fontSize: "0.875rem" }}>{pkg.name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3 hidden sm:table-cell"><span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground" style={{ fontSize: "0.6875rem" }}>{pkg.category}</span></td>
                          <td className="px-5 py-3 text-muted-foreground hidden md:table-cell" style={{ fontSize: "0.8125rem" }}>{pkg.duration} days</td>
                          <td className="px-5 py-3 text-primary" style={{ fontSize: "0.875rem", fontWeight: 500 }}>${pkg.basePrice}</td>
                          <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full ${pkg.isActive ? "bg-green-50 text-green-700" : "bg-muted text-muted-foreground"}`} style={{ fontSize: "0.6875rem" }}>{pkg.isActive ? "Active" : "Inactive"}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Packages Tab */}
          {activeTab === "packages" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search packages..." className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
                </div>
                <button onClick={() => { setEditingPackage(undefined); setShowPackageModal(true); }} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90" style={{ fontSize: "0.875rem" }}>
                  <Plus className="w-4 h-4" /> Add Package
                </button>
              </div>

              <div className="space-y-4">
                {filteredPackages.map((pkg) => (
                  <div key={pkg.id} className="bg-white rounded-xl border border-border p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
                    <div className="w-full sm:w-40 h-28 rounded-xl overflow-hidden bg-muted shrink-0">
                      <ImageWithFallback src={pkg.image} alt={pkg.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <h3 style={{ fontSize: "1rem", fontWeight: 500 }}>{pkg.name}</h3>
                          <p className="text-muted-foreground flex items-center gap-3 mt-1" style={{ fontSize: "0.8125rem" }}>
                            <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {pkg.duration} days</span>
                            <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {pkg.route.split("→").length} stops</span>
                            <span className="flex items-center gap-1"><DollarSign className="w-3.5 h-3.5" /> ${pkg.basePrice}/person</span>
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full shrink-0 ${pkg.isActive ? "bg-green-50 text-green-700" : "bg-muted text-muted-foreground"}`} style={{ fontSize: "0.6875rem", fontWeight: 500 }}>
                          {pkg.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="text-muted-foreground mb-3 line-clamp-1" style={{ fontSize: "0.8125rem" }}>{pkg.route}</p>
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        <span className="px-2 py-0.5 bg-muted rounded-full text-muted-foreground" style={{ fontSize: "0.6875rem" }}>{pkg.category}</span>
                        <span className="px-2 py-0.5 bg-muted rounded-full text-muted-foreground" style={{ fontSize: "0.6875rem" }}>{pkg.addOns.length} add-ons</span>
                        <span className="px-2 py-0.5 bg-muted rounded-full text-muted-foreground" style={{ fontSize: "0.6875rem" }}>{pkg.includes.length} inclusions</span>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => { setEditingPackage(pkg); setShowPackageModal(true); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-muted" style={{ fontSize: "0.8125rem" }}>
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button onClick={() => togglePackageActive(pkg.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-muted" style={{ fontSize: "0.8125rem" }}>
                          {pkg.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {pkg.isActive ? "Deactivate" : "Activate"}
                        </button>
                        {deleteConfirm === pkg.id ? (
                          <div className="flex items-center gap-1">
                            <button onClick={() => { removePackage(pkg.id); setDeleteConfirm(null); }} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-destructive text-destructive-foreground" style={{ fontSize: "0.8125rem" }}>
                              <Check className="w-3.5 h-3.5" /> Confirm
                            </button>
                            <button onClick={() => setDeleteConfirm(null)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border hover:bg-muted" style={{ fontSize: "0.8125rem" }}>Cancel</button>
                          </div>
                        ) : (
                          <button onClick={() => setDeleteConfirm(pkg.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/5" style={{ fontSize: "0.8125rem" }}>
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {filteredPackages.length === 0 && (
                  <div className="text-center py-16">
                    <Package className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="text-muted-foreground" style={{ fontSize: "0.9375rem" }}>No packages found</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Add-Ons Tab */}
          {activeTab === "addons" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <p className="text-muted-foreground" style={{ fontSize: "0.9375rem" }}>{addOns.length} add-ons available</p>
                <button onClick={() => setShowAddOnModal(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90" style={{ fontSize: "0.875rem" }}>
                  <Plus className="w-4 h-4" /> Add Add-On
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {addOns.map((addon) => (
                  <div key={addon.id} className="bg-white rounded-xl border border-border p-5">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <span className={`px-2 py-0.5 rounded-full ${
                        addon.category === "comfort" ? "bg-blue-50 text-blue-700" :
                        addon.category === "adventure" ? "bg-orange-50 text-orange-700" :
                        addon.category === "dining" ? "bg-amber-50 text-amber-700" :
                        addon.category === "transport" ? "bg-purple-50 text-purple-700" :
                        "bg-emerald-50 text-emerald-700"
                      }`} style={{ fontSize: "0.6875rem" }}>{addon.category}</span>
                      <span className="text-primary" style={{ fontSize: "1rem", fontWeight: 600 }}>${addon.price}</span>
                    </div>
                    <h4 className="mt-2" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{addon.name}</h4>
                    <p className="text-muted-foreground mt-1 mb-4" style={{ fontSize: "0.8125rem", lineHeight: 1.5 }}>{addon.description}</p>
                    <div className="flex gap-2 pt-3 border-t border-border">
                      <button onClick={() => removeAddOn(addon.id)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/5" style={{ fontSize: "0.8125rem" }}>
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Settings Tab */}
          {activeTab === "settings" && (
            <div className="max-w-2xl space-y-6">
              <div className="bg-white rounded-xl border border-border p-6">
                <h3 className="mb-4" style={{ fontSize: "1rem", fontWeight: 500 }}>General Settings</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Site name</label>
                    <input defaultValue="Travel Ready Tours" className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
                  </div>
                  <div>
                    <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Contact email</label>
                    <input defaultValue="admin@Travel Ready Tours.com" className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }} />
                  </div>
                  <div>
                    <label className="block mb-1 text-foreground" style={{ fontSize: "0.8125rem" }}>Default currency</label>
                    <select defaultValue="USD" className="w-full px-4 py-2.5 rounded-xl border border-border bg-input-background focus:outline-primary" style={{ fontSize: "0.875rem" }}>
                      <option>USD</option><option>EUR</option><option>GBP</option><option>LKR</option>
                    </select>
                  </div>
                </div>
                <button className="mt-6 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground" style={{ fontSize: "0.875rem" }}>Save Settings</button>
              </div>
              <div className="bg-white rounded-xl border border-border p-6">
                <h3 className="mb-2" style={{ fontSize: "1rem", fontWeight: 500 }}>Danger Zone</h3>
                <p className="text-muted-foreground mb-4" style={{ fontSize: "0.8125rem" }}>These actions are irreversible. Please be careful.</p>
                <button className="px-4 py-2 rounded-xl border border-destructive/30 text-destructive hover:bg-destructive/5" style={{ fontSize: "0.875rem" }}>Reset All Data</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showPackageModal && (
        <PackageModal
          pkg={editingPackage}
          onClose={() => { setShowPackageModal(false); setEditingPackage(undefined); }}
          onSave={(data) => {
            if (editingPackage) updatePackage(editingPackage.id, data);
            else addPackage(data);
            setShowPackageModal(false);
            setEditingPackage(undefined);
          }}
        />
      )}

      {showAddOnModal && (
        <AddOnModal
          onClose={() => setShowAddOnModal(false)}
          onSave={(data) => { addAddOn(data); setShowAddOnModal(false); }}
        />
      )}
    </div>
  );
}
