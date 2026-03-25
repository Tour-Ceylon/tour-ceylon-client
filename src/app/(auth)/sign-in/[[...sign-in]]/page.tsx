"use client";

import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="text-foreground" style={{ fontSize: "1.875rem", fontWeight: 600, marginBottom: "0.5rem" }}>
            Welcome to Travel Ready Tours
          </h2>
          <p className="text-muted-foreground" style={{ fontSize: "0.875rem" }}>
            Sign in to plan your perfect Sri Lanka adventure
          </p>
        </div>
        
        <div className="bg-card border border-border rounded-lg p-8 shadow-sm">
          <SignIn 
            appearance={{
              elements: {
                rootBox: "mx-auto",
                card: "shadow-none border-0 bg-transparent p-0",
                headerTitle: "text-foreground font-medium text-lg",
                headerSubtitle: "text-muted-foreground text-sm",
                socialButtonsBlockButton: "border border-border rounded-lg hover:bg-muted transition-colors text-foreground bg-background",
                socialButtonsBlockButtonText: "text-foreground font-medium text-sm",
                dividerLine: "bg-border",
                dividerText: "text-muted-foreground text-sm",
                formFieldLabel: "text-foreground font-medium text-sm",
                formFieldInput: "border border-border rounded-lg bg-input-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent",
                footerActionLink: "text-primary hover:text-primary/80 font-medium",
                identityPreviewText: "text-foreground",
                identityPreviewEditButton: "text-primary hover:text-primary/80",
                formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg font-medium h-9 px-4 py-2 transition-colors",
                footerActionText: "text-muted-foreground text-sm",
                alternativeMethodsBlockButton: "border border-border rounded-lg hover:bg-muted transition-colors text-foreground bg-background",
                otpCodeFieldInput: "border border-border rounded-lg bg-input-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-center",
                formFieldAction: "text-primary hover:text-primary/80 text-sm font-medium"
              },
              layout: {
                socialButtonsVariant: "blockButton",
                showOptionalFields: false
              }
            }}
            path="/sign-in"
            routing="path"
            signUpUrl="/sign-up"
            forceRedirectUrl="/"
            fallbackRedirectUrl="/"
          />
        </div>
        
        <div className="text-center">
          <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
            Don't have an account?{" "}
            <a 
              href="/sign-up" 
              className="text-primary hover:text-primary/80 font-medium no-underline"
            >
              Sign up here
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
