import { ArrowLeft, Home } from "lucide-react";
import Link from "next/link";

export default function NotFoundFallback() {
  return (
    <div className="min-h-screen w-full bg-background">
      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-20 md:py-32">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          {/* Left Column - Content */}
          <div className="space-y-8">
            <div className="space-y-4">
              <div className="inline-block">
                <span className="text-sm font-semibold text-primary uppercase tracking-wider">
                  404 Error
                </span>
              </div>

              <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-foreground leading-tight">
                Page not found
              </h1>

              <p className="text-lg text-muted-foreground leading-relaxed max-w-lg">
                Sorry, we couldn&apos;t find the page you&apos;re looking for.
                Please check the URL or return to the homepage.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-4 pt-4">
              <Link
                href="/"
                className="
                  inline-flex items-center justify-center gap-2 px-6 py-3
                  bg-foreground text-background font-medium
                  rounded-md
                  hover:bg-foreground/90
                  transition-colors duration-200
                "
              >
                <Home className="w-4 h-4" />
                Go to Homepage
              </Link>

              <Link
                href="/"
                className="
                  inline-flex items-center justify-center gap-2 px-6 py-3
                  bg-transparent text-foreground font-medium
                  rounded-md border-2 border-border
                  hover:border-foreground
                  transition-colors duration-200
                "
              >
                <ArrowLeft className="w-4 h-4" />
                Go Back
              </Link>
            </div>
          </div>

          {/* Right Column - Visual Element */}
          <div className="hidden md:flex items-center justify-center">
            <div className="relative w-full max-w-md aspect-square">
              {/* Large 404 */}
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[20rem] font-black text-muted-foreground/5 select-none leading-none">
                  404
                </span>
              </div>

              {/* Decorative Elements */}
              <div className="absolute top-1/4 right-1/4 w-32 h-32 border-4 border-primary/20 rounded-full"></div>
              <div className="absolute bottom-1/3 left-1/4 w-24 h-24 border-4 border-primary/10 rounded-full"></div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
