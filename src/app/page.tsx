import { AuthSection } from "@/components/landing/auth-section";
import { Hero } from "@/components/landing/hero";
import { FloatingNav } from "@/components/landing/landing-nav";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import {
  AboutSection,
  CoachSection,
  CtaSection,
  FlowSection,
  LandingFooter,
  ModulesSection,
} from "@/components/landing/sections";

export default function LandingPage() {
  return (
    <main className="overflow-x-clip">
      <SmoothScroll />
      <FloatingNav />
      <Hero />
      <AboutSection />
      <ModulesSection />
      <FlowSection />
      <CoachSection />
      <CtaSection />
      <AuthSection />
      <LandingFooter />
    </main>
  );
}
