"use client";

import { useState, useEffect } from "react";
import { X, CheckCircle, Calendar, Users, Mail, Phone, MapPin, CreditCard } from "lucide-react";
import { format } from "date-fns";

import { getNotificationConfirmationPreview } from "@/lib/api/services";
import type { ClientNotification, BookingConfirmationPreview } from "@/lib/api/types";
import { formatCurrency } from "@/lib/mappers/listings";

interface BookingConfirmationPreviewModalProps {
  notification: ClientNotification | null;
  isOpen: boolean;
  onClose: () => void;
}

export function BookingConfirmationPreviewModal({
  notification,
  isOpen,
  onClose,
}: BookingConfirmationPreviewModalProps) {
  const [preview, setPreview] = useState<BookingConfirmationPreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch confirmation preview when notification changes
  useEffect(() => {
    if (!notification || !isOpen) {
      setPreview(null);
      return;
    }

    const fetchPreview = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const previewData = await getNotificationConfirmationPreview(notification.id);
        setPreview(previewData);
      } catch (err) {
        console.error("Failed to fetch confirmation preview:", err);
        setError("Could not load confirmation details");
      } finally {
        setIsLoading(false);
      }
    };

    fetchPreview();
  }, [notification, isOpen]);

  if (!isOpen || !notification) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-start justify-center z-50 p-4 pt-16 pb-8">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-6 h-6 text-green-600" />
            <div>
              <h2 className="text-xl font-bold text-foreground">Booking Confirmation</h2>
              {preview && (
                <p className="text-sm text-muted-foreground font-mono">{preview.reference}</p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(80vh-8rem)]">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading confirmation details...</p>
            </div>
          ) : error ? (
            <div className="p-8 text-center">
              <p className="text-red-600 mb-4">{error}</p>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-muted hover:bg-muted/80 rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          ) : preview ? (
            <div className="p-6 pb-8 space-y-6">
              {/* Status Badge & Booking Date */}
              <div className="text-center space-y-3">
                <span className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                  {preview.status === "confirmed" ? "Confirmed" : preview.status}
                </span>
                {preview.confirmedAt && (
                  <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                    <p className="text-sm text-muted-foreground">Booking Date</p>
                    <p className="font-semibold text-foreground">
                      {format(new Date(preview.confirmedAt), "EEEE, MMMM do, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                )}
              </div>

              {/* Customer Information */}
              <div className="bg-muted/50 rounded-lg p-4">
                <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Traveler Details
                </h3>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Name:</span>
                    <span className="font-medium">{preview.customer.name}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Mail className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <span className="font-medium break-all">{preview.customer.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <span className="font-medium">{preview.customer.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <span className="font-medium">{preview.customer.nationality}</span>
                  </div>
                </div>
              </div>

              {/* Trip Items */}
              <div>
                <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  Your Booking
                </h3>
                <div className="space-y-3">
                  {preview.items.map((item, index) => (
                    <div key={index} className="border border-border rounded-lg p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1">
                          <h4 className="font-medium text-foreground">{item.title}</h4>
                          <span className="inline-block px-2 py-1 bg-primary/10 text-primary text-xs rounded mt-1">
                            {item.type}
                          </span>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-foreground">
                            {formatCurrency(item.price, item.currency)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 bg-muted/30 rounded-lg p-2 border border-border">
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="text-xs text-muted-foreground">Travel Date</p>
                            <p className="font-semibold text-foreground">
                              {item.travelDate ? format(new Date(item.travelDate), "EEEE, MMM do, yyyy") : "Date TBD"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground">Travelers</p>
                            <p className="font-semibold text-foreground">{item.travelers}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Price Summary */}
              <div className="bg-muted/50 rounded-lg p-4">
                <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <CreditCard className="w-4 h-4" />
                  Price Summary
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal:</span>
                    <span>{formatCurrency(preview.subtotal, preview.currency)}</span>
                  </div>
                  <div className="border-t border-border pt-2 flex justify-between font-semibold">
                    <span>Total:</span>
                    <span>{formatCurrency(preview.total, preview.currency)}</span>
                  </div>
                </div>
              </div>

              {/* Special Requests */}
              {preview.specialRequests && (
                <div>
                  <h3 className="font-semibold text-foreground mb-2">Special Requests</h3>
                  <p className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
                    {preview.specialRequests}
                  </p>
                </div>
              )}

              {/* Next Steps */}
              <div>
                <h3 className="font-semibold text-foreground mb-3">What's Next</h3>
                <ul className="space-y-2">
                  {preview.nextSteps.map((step, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                      <span className="text-muted-foreground">{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Important Notes */}
              {preview.importantNotes.length > 0 && (
                <div>
                  <h3 className="font-semibold text-foreground mb-3">Important Notes</h3>
                  <ul className="space-y-2">
                    {preview.importantNotes.map((note, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                        <span className="text-muted-foreground">{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Support Information */}
              <div className="bg-primary/5 rounded-lg p-4 border border-primary/20">
                <h3 className="font-semibold text-foreground mb-2">Need Help?</h3>
                <div className="flex flex-col sm:flex-row gap-2 text-sm">
                  <a
                    href={`mailto:${preview.support.email}`}
                    className="flex items-center gap-2 text-primary hover:underline"
                  >
                    <Mail className="w-4 h-4" />
                    {preview.support.email}
                  </a>
                  {preview.support.phone && (
                    <a
                      href={`tel:${preview.support.phone}`}
                      className="flex items-center gap-2 text-primary hover:underline"
                    >
                      <Phone className="w-4 h-4" />
                      {preview.support.phone}
                    </a>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="border-t border-border pt-6">
                <div className="flex gap-3 justify-end">
                  <button
                    onClick={onClose}
                    className="px-4 py-2 border border-border hover:bg-muted rounded-lg transition-colors"
                  >
                    Close
                  </button>
                  <button
                    disabled
                    className="px-4 py-2 bg-muted text-muted-foreground rounded-lg cursor-not-allowed"
                    title="Coming soon"
                  >
                    Download PDF
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  PDF feature coming soon
                </p>
              </div>
            </div>
          ) : null}
        </div>

      </div>

      {/* Click outside to close */}
      <div
        className="fixed inset-0 -z-10"
        onClick={onClose}
      />
    </div>
  );
}