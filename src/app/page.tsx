import { AuthSection } from "@/components/landing/auth-section";
import { Hero } from "@/components/landing/hero";
import { FloatingNav } from "@/components/landing/landing-nav";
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
